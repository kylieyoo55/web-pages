import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { FieldValue } from "firebase-admin/firestore";
import { CURRENCY, aucklandDate } from "@/lib/booking";
import { MENU_SEED, type MenuItem } from "@/lib/menu-seed";
import { priceCents, type OrderLine } from "@/lib/prices";
import { adminDb, stripe } from "@/lib/server/services.server";

const BASE_PICKUP_MINUTES = 20;
const MINUTES_PER_ACTIVE_ORDER = 5;

export type TakeawayInput = {
  name: string;
  phone: string;
  email: string;
  note: string;
  payment: "online" | "pickup";
  items: { id: string; qty: number }[];
};

function isInKitchenQueue(status: unknown) {
  return status === "new" || status === "preparing" || status === "pendingPayment";
}

async function loadTakeawayItems(input: TakeawayInput["items"]): Promise<OrderLine[]> {
  const menuSnapshot = await adminDb().collection("menu_items").get();
  const menu: MenuItem[] = menuSnapshot.empty
    ? MENU_SEED
    : menuSnapshot.docs.map((doc) => ({
        ...(doc.data() as Omit<MenuItem, "id">),
        id: doc.id,
      }));

  return input.map(({ id, qty }) => {
    const item = menu.find((entry) => entry.id === id);
    if (!item) throw new Error("A selected menu item is no longer available.");
    if (item.soldOut) throw new Error(`${item.name} is sold out.`);
    if (priceCents(item.price) <= 0) throw new Error(`${item.name} is unavailable for ordering.`);
    return { id: item.id, name: item.name, price: item.price, qty };
  });
}

/** Creates a takeaway order with a server-priced menu and a queue-based pickup estimate. */
export async function createTakeawayOrder(input: TakeawayInput, origin: string) {
  if (new Set(input.items.map((item) => item.id)).size !== input.items.length)
    throw new Error("Each menu item can only be added once.");

  const lines = await loadTakeawayItems(input.items);
  const totalCents = lines.reduce((total, item) => total + priceCents(item.price) * item.qty, 0);
  const db = adminDb();
  const ref = db.collection("orders").doc();
  const day = aucklandDate();
  const paymentId = randomUUID();

  const { pickupWaitMinutes, estimatedReadyAt } = await db.runTransaction(async (tx) => {
    const currentOrders = await tx.get(db.collection("orders").where("day", "==", day));
    const queuedOrders = currentOrders.docs.filter((order) =>
      isInKitchenQueue(order.get("status")),
    );
    const waitMinutes = BASE_PICKUP_MINUTES + queuedOrders.length * MINUTES_PER_ACTIVE_ORDER;
    const now = Date.now();

    tx.create(ref, {
      orderType: "takeaway",
      tableId: `takeaway_${ref.id}`,
      tableName: "Takeaway",
      pickupName: input.name.trim(),
      pickupPhone: input.phone.trim(),
      ...(input.email.trim() ? { pickupEmail: input.email.trim() } : {}),
      items: lines,
      note: input.note.trim().slice(0, 300),
      status: input.payment === "online" ? "pendingPayment" : "new",
      paymentId,
      paidOnline: false,
      paidAtCounter: false,
      day,
      createdAt: FieldValue.serverTimestamp(),
      estimatedReadyAt: now + waitMinutes * 60_000,
      pickupWaitMinutes: waitMinutes,
    });
    return { pickupWaitMinutes: waitMinutes, estimatedReadyAt: now + waitMinutes * 60_000 };
  });

  const orderCode = ref.id.slice(-6).toUpperCase();
  if (input.payment === "pickup") return { orderCode, pickupWaitMinutes, estimatedReadyAt };

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      ...(input.email.trim() ? { customer_email: input.email.trim() } : {}),
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      line_items: lines.map((item) => ({
        quantity: item.qty,
        price_data: {
          currency: CURRENCY,
          unit_amount: priceCents(item.price),
          product_data: { name: item.name },
        },
      })),
      metadata: { kind: "takeaway", orderId: ref.id, paymentId },
      payment_intent_data: {
        metadata: { kind: "takeaway", orderId: ref.id, paymentId },
      },
      success_url: `${origin}/takeaway?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/takeaway?cancelled=1`,
    });
    if (!session.url) throw new Error("Could not open online payment. Please try again.");
    return { orderCode, pickupWaitMinutes, estimatedReadyAt, url: session.url };
  } catch (error) {
    await ref.update({ status: "cancelled", cancelledAt: FieldValue.serverTimestamp() });
    throw error;
  }
}

/** Marks a card-paid takeaway order as accepted; safe for the webhook and return page to share. */
export async function applyTakeawayPayment(session: Stripe.Checkout.Session) {
  const metadata = session.metadata;
  const id = metadata?.["orderId"];
  const paymentId = metadata?.["paymentId"];
  if (metadata?.["kind"] !== "takeaway" || !id || !paymentId || session.payment_status !== "paid")
    return null;

  const db = adminDb();
  const ref = db.collection("orders").doc(id);
  const snapshot = await db.runTransaction(async (tx) => {
    const order = await tx.get(ref);
    if (!order.exists || order.get("paymentId") !== paymentId) return null;
    if (order.get("status") === "pendingPayment") {
      tx.update(ref, {
        status: "new",
        paidOnline: true,
        paymentSessionId: session.id,
        paidAt: FieldValue.serverTimestamp(),
      });
    }
    return order;
  });
  if (!snapshot) return null;
  return {
    orderCode: ref.id.slice(-6).toUpperCase(),
    pickupWaitMinutes: snapshot.get("pickupWaitMinutes") as number,
    estimatedReadyAt: snapshot.get("estimatedReadyAt") as number,
  };
}

export async function releaseExpiredTakeawayPayment(session: Stripe.Checkout.Session) {
  const id = session.metadata?.["orderId"];
  const paymentId = session.metadata?.["paymentId"];
  if (!id || !paymentId) return;
  const ref = adminDb().collection("orders").doc(id);
  await adminDb().runTransaction(async (tx) => {
    const order = await tx.get(ref);
    if (
      order.exists &&
      order.get("paymentId") === paymentId &&
      order.get("status") === "pendingPayment"
    ) {
      tx.update(ref, { status: "cancelled", cancelledAt: FieldValue.serverTimestamp() });
    }
  });
}

export async function confirmTakeawayPayment(sessionId: string) {
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  if (session.metadata?.["kind"] !== "takeaway") throw new Error("Takeaway order not found.");
  const order = await applyTakeawayPayment(session);
  if (!order) {
    if (session.payment_status !== "paid")
      return { paid: false as const, orderCode: "", pickupWaitMinutes: 0, estimatedReadyAt: 0 };
    throw new Error("We couldn't confirm your order. Please contact K-Table before visiting.");
  }
  return { paid: true as const, ...order };
}
