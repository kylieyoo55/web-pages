// QR table ordering: guests scan the QR on their table, order from the menu and call staff.
// Guests pay at the counter or online (see table-pay-fns.ts). Each table's QR carries a secret key (Firestore `table_keys`,
// readable only by admins); firestore.rules only accept orders/calls that carry the right key,
// so nobody outside the restaurant can send fake orders.
import { queryOptions } from "@tanstack/react-query";
import { addDoc, collection, getDocs, serverTimestamp, type Timestamp } from "firebase/firestore";
import { DEFAULT_TABLES, aucklandDate, type Table } from "@/lib/booking";
import { db, isFirebaseConfigured, withTimeout } from "@/lib/firebase";
import type { MenuItem } from "@/lib/menu";
import type { OrderLine } from "@/lib/prices";

export { linesTotalCents, money, priceCents, type OrderLine } from "@/lib/prices";

export type OrderStatus =
  "pendingPayment" | "new" | "preparing" | "ready" | "served" | "paid" | "cancelled";

export type TableOrder = {
  id: string;
  orderType?: "takeaway";
  tableId: string;
  tableName: string;
  items: OrderLine[];
  note: string;
  status: OrderStatus;
  day: string;
  createdAt: Timestamp | null;
  preparingStartedAt?: Timestamp | null;
  staffEntered?: boolean;
  pickupName?: string;
  pickupPhone?: string;
  pickupEmail?: string;
  estimatedReadyAt?: number;
  pickupWaitMinutes?: number;
  paidAtCounter?: boolean;
  /** Set by the server when the guest paid the bill online (Stripe). */
  paidOnline?: boolean;
};

export const SERVICE_CALLS = [
  { type: "staff", label: "Call staff", emoji: "🙋" },
  { type: "water", label: "Water", emoji: "💧" },
  { type: "utensils", label: "Chopsticks & spoons", emoji: "🥢" },
  { type: "napkins", label: "Napkins", emoji: "" },
  { type: "bill", label: "Bill, please", emoji: "🧾" },
] as const;
export type ServiceCallType = (typeof SERVICE_CALLS)[number]["type"];

export type ServiceCall = {
  id: string;
  tableId: string;
  tableName: string;
  type: ServiceCallType;
  status: "open" | "done";
  day: string;
  createdAt: Timestamp | null;
};

export const callInfo = (type: string) =>
  SERVICE_CALLS.find((c) => c.type === type) ?? SERVICE_CALLS[0];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pendingPayment: "Waiting for payment",
  new: "Sent to kitchen",
  preparing: "Being prepared",
  ready: "Ready for pickup",
  served: "Served",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const ALMOST_READY_MS = 15 * 60_000;

export function orderProgressLabel(
  order: Pick<TableOrder, "status" | "preparingStartedAt">,
  now = Date.now(),
) {
  const started = order.preparingStartedAt?.toMillis();
  if (order.status === "preparing" && started !== undefined && now - started >= ALMOST_READY_MS) {
    return "Almost ready (estimated)";
  }
  return ORDER_STATUS_LABEL[order.status];
}

/** Saved table layout, or the starting tables. */
export const tablesQuery = queryOptions({
  queryKey: ["tables"],
  queryFn: async (): Promise<{ tables: Table[]; isDefault: boolean }> => {
    if (!isFirebaseConfigured) return { tables: DEFAULT_TABLES, isDefault: true };
    const snap = await getDocs(collection(db(), "tables"));
    if (snap.empty) return { tables: DEFAULT_TABLES, isDefault: true };
    return {
      tables: snap.docs
        .map((d) => ({ ...(d.data() as Omit<Table, "id">), id: d.id }))
        .sort((a, b) => a.position - b.position),
      isDefault: false,
    };
  },
});

const REFUSED =
  "This QR code isn't valid any more. Please ask a staff member, or scan the QR code on your table again.";
const refusedText = (e: unknown) =>
  e instanceof Error && /insufficient permissions|permission-denied/i.test(e.message)
    ? new Error(REFUSED)
    : e;

export async function placeOrder(input: {
  tableId: string;
  tableName: string;
  tableKey: string;
  lines: { item: MenuItem; qty: number }[];
  note: string;
}): Promise<string> {
  try {
    const ref = await withTimeout(
      addDoc(collection(db(), "orders"), {
        tableId: input.tableId,
        tableName: input.tableName,
        key: input.tableKey,
        items: input.lines.map(({ item, qty }) => ({
          id: item.id,
          name: item.name,
          price: item.price,
          qty,
        })),
        note: input.note.trim().slice(0, 300),
        status: "new",
        day: aucklandDate(),
        createdAt: serverTimestamp(),
      }),
    );
    return ref.id;
  } catch (e) {
    throw refusedText(e);
  }
}

export async function callStaff(input: {
  tableId: string;
  tableName: string;
  tableKey: string;
  type: ServiceCallType;
}) {
  try {
    await withTimeout(
      addDoc(collection(db(), "service_calls"), {
        tableId: input.tableId,
        tableName: input.tableName,
        key: input.tableKey,
        type: input.type,
        status: "open",
        day: aucklandDate(),
        createdAt: serverTimestamp(),
      }),
    );
  } catch (e) {
    throw refusedText(e);
  }
}

/** Random key for a table's QR code. */
export function newTableKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 20);
}

export const tableOrderUrl = (origin: string, tableId: string, key: string) =>
  `${origin}/t/${encodeURIComponent(tableId)}?k=${encodeURIComponent(key)}`;

export function timeAgo(ts: Timestamp | null, now = Date.now()): string {
  if (!ts) return "just now";
  const mins = Math.floor((now - ts.toMillis()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  return `${Math.floor(mins / 60)} h ${mins % 60} min ago`;
}
