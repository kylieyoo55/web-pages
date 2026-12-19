import type Stripe from "stripe";
import {
  CURRENCY,
  PAYMENT_HOLD_MINUTES,
  aucklandDate,
  depositFor,
  formatMoney,
  isActive,
  overlaps,
  refundable,
  startEpoch,
  type Reservation,
} from "@/lib/booking";
import { formatTime } from "@/lib/menu";
import { notifyDiscord } from "./discord.server";
import { adminDb, loadTables, stripe, type Caller } from "./services.server";

const col = () => adminDb().collection("reservations");

const reservationFields = (r: Omit<Reservation, "id">, status: string) => [
  { name: "Guest", value: `${r.guestName} (${r.guestEmail})`, inline: true },
  {
    name: "Party",
    value: `${r.guests} guest${r.guests > 1 ? "s" : ""} · ${r.tableName}`,
    inline: true,
  },
  { name: "Ref", value: r.refCode, inline: true },
  { name: "Phone", value: r.phone, inline: true },
  { name: "Status", value: status },
  { name: "Notes", value: r.notes },
];

const toReservation = (d: FirebaseFirestore.DocumentSnapshot) => ({
  ...(d.data() as Omit<Reservation, "id">),
  id: d.id,
});

const refCode = () => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
};

export async function availability(date: string, startMins: number, guests: number) {
  const [tables, snap] = await Promise.all([loadTables(), col().where("date", "==", date).get()]);
  const now = Date.now();
  const taken = new Set(
    snap.docs
      .map(toReservation)
      .filter((r) => isActive(r, now) && overlaps(r.startMins, startMins))
      .map((r) => r.tableId),
  );
  return tables.map((t) => ({ ...t, free: !taken.has(t.id), fits: t.seats >= guests }));
}

export type BookingInput = {
  date: string;
  startMins: number;
  guests: number;
  tableId: string;
  guestName: string;
  phone: string;
  notes: string;
};

/** Holds the table, then opens a Stripe Checkout page for the deposit. Returns its URL. */
export async function startBooking(
  caller: Caller,
  input: BookingInput,
  origin: string,
): Promise<string> {
  const now = Date.now();
  if (startEpoch(input.date, input.startMins) <= now)
    throw new Error("That time has already passed.");
  if (input.date < aucklandDate(now)) throw new Error("That date has already passed.");

  const tables = await loadTables();
  const table = tables.find((t) => t.id === input.tableId);
  if (!table) throw new Error("That table no longer exists.");
  if (table.seats < input.guests) throw new Error(`${table.name} seats only ${table.seats}.`);

  const db = adminDb();
  const ref = col().doc();
  const depositCents = depositFor(input.guests);
  const holdExpiresAt = now + PAYMENT_HOLD_MINUTES * 60_000;

  const reservation: Omit<Reservation, "id"> = {
    refCode: refCode(),
    userId: caller.uid,
    guestName: input.guestName,
    guestEmail: caller.email,
    phone: input.phone,
    notes: input.notes,
    date: input.date,
    startMins: input.startMins,
    guests: input.guests,
    tableId: table.id,
    tableName: table.name,
    status: "PendingPayment",
    depositCents,
    holdExpiresAt,
    stripeSessionId: "",
    paymentIntentId: "",
    refundedCents: 0,
    createdAt: now,
    cancelledAt: 0,
  };

  // The transaction re-checks the table so two people can't grab it at once.
  await db.runTransaction(async (tx) => {
    const same = await tx.get(
      col().where("date", "==", input.date).where("tableId", "==", table.id),
    );
    const clash = same.docs
      .map(toReservation)
      .some((r) => isActive(r, now) && overlaps(r.startMins, input.startMins));
    if (clash)
      throw new Error(`${table.name} was just booked for that time. Please pick another table.`);
    tx.set(ref, reservation);
  });

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      customer_email: caller.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: CURRENCY,
            unit_amount: depositCents,
            product_data: {
              name: "K-Table table booking deposit",
              description: `${input.date} ${formatTime(input.startMins)} · ${table.name} · ref ${reservation.refCode}`,
            },
          },
        },
      ],
      metadata: { reservationId: ref.id },
      payment_intent_data: { metadata: { reservationId: ref.id } },
      expires_at: Math.floor(holdExpiresAt / 1000),
      success_url: `${origin}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/booking?cancelled=${ref.id}`,
    });
    await ref.update({ stripeSessionId: session.id });
    return session.url!;
  } catch (e) {
    await ref.delete();
    throw e;
  }
}

/** Marks a reservation paid once Stripe says so. Safe to call more than once. */
export async function applyPaidSession(session: Stripe.Checkout.Session) {
  const id = session.metadata?.["reservationId"];
  if (!id || session.payment_status !== "paid") return null;
  const ref = col().doc(id);
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? "");
  const { lateRefund, justConfirmed } = await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { lateRefund: 0, justConfirmed: false };
    const r = toReservation(snap);
    if (r.status === "PendingPayment") {
      tx.update(ref, { status: "Confirmed", paymentIntentId });
      return { lateRefund: 0, justConfirmed: true };
    }
    // Paid after the booking was already cancelled (rare): give the money back.
    if (r.status === "Cancelled" && !r.paymentIntentId) {
      tx.update(ref, { paymentIntentId, refundedCents: r.depositCents });
      return { lateRefund: r.depositCents, justConfirmed: false };
    }
    return { lateRefund: 0, justConfirmed: false };
  });
  // Stripe is called after the transaction, which may retry; the idempotency key stops double refunds.
  if (lateRefund) {
    await stripe().refunds.create(
      { payment_intent: paymentIntentId },
      { idempotencyKey: `late-${id}` },
    );
  }
  const confirmed = toReservation(await ref.get());
  // Only the call that flipped it to Confirmed notifies, so the webhook and success page don't both ping.
  if (justConfirmed) {
    await notifyDiscord(
      `📅 New booking — ${confirmed.date} ${formatTime(confirmed.startMins)}`,
      reservationFields(confirmed, `Deposit ${formatMoney(confirmed.depositCents)} paid`),
      0x2ecc71,
    );
  }
  return confirmed;
}

export async function releaseExpiredSession(session: Stripe.Checkout.Session) {
  const id = session.metadata?.["reservationId"];
  if (!id) return;
  const ref = col().doc(id);
  const snap = await ref.get();
  if (snap.exists && snap.get("status") === "PendingPayment") {
    await ref.update({ status: "Cancelled", cancelledAt: Date.now() });
  }
}

export async function confirmFromSession(sessionId: string) {
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  const r = await applyPaidSession(session);
  if (!r) throw new Error("We couldn't confirm the payment yet. Please refresh in a moment.");
  return {
    refCode: r.refCode,
    date: r.date,
    startMins: r.startMins,
    guests: r.guests,
    tableName: r.tableName,
    deposit: formatMoney(r.depositCents),
  };
}

/**
 * Guests: full refund if cancelled at least 24h before, otherwise the deposit is kept.
 * Admin: chooses whether to refund.
 */
export async function cancelReservation(caller: Caller, id: string, adminRefund: boolean) {
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Reservation not found.");
  const r = toReservation(snap);
  if (r.userId !== caller.uid && !caller.isAdmin) throw new Error("This isn't your reservation.");
  if (r.status === "Cancelled") return { refunded: 0 };

  if (r.status === "PendingPayment") {
    if (r.stripeSessionId) {
      await stripe()
        .checkout.sessions.expire(r.stripeSessionId)
        .catch(() => undefined);
    }
    await ref.update({ status: "Cancelled", cancelledAt: Date.now() });
    return { refunded: 0 };
  }

  const refund =
    caller.isAdmin && r.userId !== caller.uid
      ? adminRefund
      : refundable(r) || (caller.isAdmin && adminRefund);
  let refunded = 0;
  if (refund && r.paymentIntentId && r.refundedCents === 0) {
    await stripe().refunds.create(
      { payment_intent: r.paymentIntentId },
      { idempotencyKey: `cancel-${id}` },
    );
    refunded = r.depositCents;
  }
  await ref.update({
    status: "Cancelled",
    cancelledAt: Date.now(),
    refundedCents: r.refundedCents + refunded,
  });
  await notifyDiscord(
    `❌ Booking cancelled — ${r.date} ${formatTime(r.startMins)}`,
    reservationFields(
      r,
      `Cancelled by ${r.userId === caller.uid ? "guest" : "admin"} · ${refunded ? `${formatMoney(refunded)} refunded` : "deposit kept"}`,
    ),
    0x95a5a6,
  );
  return { refunded };
}
