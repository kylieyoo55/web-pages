// Online payment of a table's bill (QR ordering). The server works out what is owed from the
// table's unpaid orders today and the menu prices in the database, never from what the phone sends.
import type Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { CURRENCY, aucklandDate } from "@/lib/booking";
import { notifyDiscord } from "@/lib/server/discord.server";
import { adminDb, loadTables, stripe, type Caller } from "@/lib/server/services.server";
import { money, priceCents, type OrderLine } from "@/lib/prices";

export type TableBill = {
  tableName: string;
  orderIds: string[];
  lines: { name: string; qty: number; unitCents: number }[];
  totalCents: number;
};

const NOT_AVAILABLE = "Online payment isn't available right now. Please pay at the counter.";
const paymentLock = (tableId: string) => adminDb().collection("table_payment_locks").doc(tableId);

function isUnpaid(data: FirebaseFirestore.DocumentData) {
  return data["status"] !== "paid" && data["status"] !== "cancelled" && !data["paidOnline"];
}

function canTransfer(data: FirebaseFirestore.DocumentData) {
  return data["status"] !== "cancelled";
}

/** Move every non-cancelled order; unpaid items join the destination table's bill. */
export async function moveTableOrders(caller: Caller, fromId: string, toId: string) {
  if (!caller.isAdmin) throw new Error("Only an administrator can move orders.");
  if (fromId === toId) throw new Error("Choose a different table.");
  const destination = (await loadTables()).find((table) => table.id === toId);
  if (!destination) throw new Error("The destination table is unavailable.");

  await Promise.all([reconcilePaymentLock(fromId), reconcilePaymentLock(toId)]);
  // Sessions created before payment locks were introduced may still be open.
  for await (const session of stripe().checkout.sessions.list({
    limit: 100,
  })) {
    if (session.metadata?.["kind"] !== "table" || session.metadata["lockId"]) continue;
    if (session.metadata["tableId"] !== fromId && session.metadata["tableId"] !== toId) continue;
    if (
      session.status === "open" ||
      (session.status === "complete" && session.payment_status === "unpaid")
    )
      throw new Error(
        "Online payment is in progress for one of these tables. Wait until it finishes or expires.",
      );
    if (session.payment_status === "paid") await applyTablePayment(session);
  }

  const db = adminDb();
  const orders = db.collection("orders");
  const day = aucklandDate();
  return db.runTransaction(async (tx) => {
    const [sourceLock, destinationLock, source] = await Promise.all([
      tx.get(paymentLock(fromId)),
      tx.get(paymentLock(toId)),
      tx.get(orders.where("tableId", "==", fromId).where("day", "==", day)),
    ]);
    if (sourceLock.exists || destinationLock.exists)
      throw new Error(
        "Online payment is in progress for one of these tables. Wait until it finishes or expires.",
      );
    const moving = source.docs.filter((order) => canTransfer(order.data()));
    if (!moving.length) throw new Error("There are no eligible orders to move.");
    for (const order of moving) {
      tx.update(order.ref, { tableId: destination.id, tableName: destination.name });
    }
    return { count: moving.length, tableName: destination.name };
  });
}

async function checkTableKey(tableId: string, key: string) {
  let ok = false;
  try {
    const snap = await adminDb().collection("table_keys").doc(tableId).get();
    ok = snap.exists && snap.get("key") === key;
  } catch (e) {
    console.error("table key check failed", e);
    throw new Error(NOT_AVAILABLE);
  }
  if (!ok) throw new Error("This QR code isn't valid any more. Please ask a staff member.");
}

/** Everything this table has ordered today that isn't paid or cancelled, priced from the menu. */
export async function tableBill(tableId: string, key: string): Promise<TableBill> {
  await checkTableKey(tableId, key);
  const db = adminDb();
  const [orders, menu] = await Promise.all([
    db
      .collection("orders")
      .where("tableId", "==", tableId)
      .where("day", "==", aucklandDate())
      .get(),
    db.collection("menu_items").get(),
  ]);
  const prices = new Map(menu.docs.map((d) => [d.id, priceCents(String(d.get("price") ?? ""))]));
  const open = orders.docs.filter((d) => isUnpaid(d.data()));

  const merged = new Map<string, { name: string; qty: number; unitCents: number }>();
  for (const o of open) {
    for (const l of (o.get("items") ?? []) as OrderLine[]) {
      const unitCents = prices.get(l.id) ?? priceCents(l.price);
      const k = `${l.id}|${unitCents}`;
      const cur = merged.get(k);
      if (cur) cur.qty += l.qty;
      else merged.set(k, { name: l.name, qty: l.qty, unitCents });
    }
  }
  const lines = [...merged.values()].filter((l) => l.qty > 0 && l.unitCents > 0);
  return {
    tableName: (open[0]?.get("tableName") as string) ?? tableId,
    orderIds: open.map((d) => d.id),
    lines,
    totalCents: lines.reduce((s, l) => s + l.qty * l.unitCents, 0),
  };
}

/** Opens a Stripe Checkout page for the table's bill. Returns its URL. */
export async function startTablePayment(
  tableId: string,
  key: string,
  origin: string,
): Promise<string> {
  await checkTableKey(tableId, key);
  const db = adminDb();
  const stripeClient = stripe();
  const lock = paymentLock(tableId);
  const lockId = randomUUID();
  await reconcilePaymentLock(tableId);
  await db.runTransaction(async (tx) => {
    if ((await tx.get(lock)).exists)
      throw new Error(
        "Online payment is already in progress for this table. Please ask staff for help.",
      );
    tx.create(lock, { lockId });
  });
  let creating = false;
  try {
    const bill = await tableBill(tableId, key);
    if (!bill.lines.length) throw new Error("There's nothing to pay yet.");
    const orderIds = bill.orderIds.join(",");
    if (orderIds.length > 500)
      throw new Error("Too many orders for online payment. Please pay at the counter.");
    const back = `${origin}/t/${encodeURIComponent(tableId)}?k=${encodeURIComponent(key)}`;
    creating = true;
    const session = await stripeClient.checkout.sessions.create({
      mode: "payment",
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      line_items: bill.lines.map((l) => ({
        quantity: l.qty,
        price_data: {
          currency: CURRENCY,
          unit_amount: l.unitCents,
          product_data: { name: l.name },
        },
      })),
      metadata: { kind: "table", tableId, lockId, orderIds },
      payment_intent_data: { description: `K-Table · table ${bill.tableName}` },
      success_url: `${back}&paid={CHECKOUT_SESSION_ID}`,
      cancel_url: back,
    });
    await lock.update({ sessionId: session.id });
    if (!session.url) throw new Error("Could not open online payment. Please ask staff for help.");
    return session.url;
  } catch (error) {
    if (!creating) await releaseTablePaymentLock(tableId, lockId);
    throw error;
  }
}

async function reconcilePaymentLock(tableId: string) {
  const lock = await paymentLock(tableId).get();
  if (!lock.exists) return;
  const sessionId = lock.get("sessionId");
  if (typeof sessionId !== "string") {
    throw new Error("Online payment could not be verified. Please contact the site administrator.");
  }
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  if (session.payment_status === "paid") await applyTablePayment(session);
  else if (session.status === "expired") await releaseExpiredTablePayment(session);
}

async function releaseTablePaymentLock(tableId: string, lockId: string) {
  const ref = paymentLock(tableId);
  await adminDb().runTransaction(async (tx) => {
    const lock = await tx.get(ref);
    if (lock.exists && lock.get("lockId") === lockId) tx.delete(ref);
  });
}

export async function releaseExpiredTablePayment(session: Stripe.Checkout.Session) {
  const { tableId, lockId } = session.metadata ?? {};
  if (tableId && lockId) await releaseTablePaymentLock(tableId, lockId);
}

/** Marks the orders in a paid table-bill session as paid online. Safe to call more than once. */
export async function applyTablePayment(session: Stripe.Checkout.Session) {
  if (session.metadata?.["kind"] !== "table" || session.payment_status !== "paid") return false;
  const ids = (session.metadata["orderIds"] ?? "").split(",").filter(Boolean);
  if (!ids.length) return false;
  const db = adminDb();
  const refs = ids.map((id) => db.collection("orders").doc(id));
  const newlyPaid = await db.runTransaction(async (tx) => {
    const snaps = await tx.getAll(...refs);
    const tableId = session.metadata?.["tableId"];
    const lockId = session.metadata?.["lockId"];
    const lockRef = tableId && lockId ? paymentLock(tableId) : null;
    const lock = lockRef ? await tx.get(lockRef) : null;
    const todo = snaps.filter((s) => s.exists && !s.get("paidOnline"));
    for (const s of todo) {
      tx.update(s.ref, {
        paidOnline: true,
        paymentSessionId: session.id,
        paidAt: FieldValue.serverTimestamp(),
      });
    }
    if (lockRef && lock?.exists && lock.get("lockId") === lockId) tx.delete(lockRef);
    return todo.length;
  });
  if (newlyPaid) {
    const tableName = (await refs[0]!.get()).get("tableName") ?? session.metadata["tableId"];
    await notifyDiscord(
      `💳 Table ${tableName} paid online — ${money(session.amount_total ?? 0)}`,
      [],
      0x2ecc71,
    );
  }
  return true;
}

/** Called when the guest comes back from Stripe, in case the webhook is slow or not set up. */
export async function confirmTablePayment(sessionId: string) {
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  await applyTablePayment(session);
  return { paid: session.payment_status === "paid", amountCents: session.amount_total ?? 0 };
}
