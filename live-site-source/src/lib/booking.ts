// Booking rules shared by the browser and the server. Change the numbers here.

export const TIMEZONE = "Pacific/Auckland";
export const FIRST_SLOT = 11 * 60; // 11:00
export const LAST_SLOT = 20 * 60 + 30; // 20:30
export const SLOT_STEP = 30; // minutes between start times
export const DINING_MINUTES = 90; // how long a table is held per booking
export const MAX_GUESTS = 6;
export const BOOK_AHEAD_DAYS = 60;
export const DEPOSIT_PER_TABLE_CENTS = 1000; // $10 NZD per booking (one table), whatever the party size
export const CURRENCY = "nzd";
export const REFUND_CUTOFF_HOURS = 24; // full refund if cancelled at least this long before
export const PAYMENT_HOLD_MINUTES = 30; // table is held this long while the guest pays (Stripe minimum)

export const SLOTS: number[] = [];
for (let m = FIRST_SLOT; m <= LAST_SLOT; m += SLOT_STEP) SLOTS.push(m);

export type Table = { id: string; name: string; seats: number; position: number; active: boolean };

// Starting layout until the admin edits tables (stored in Firestore `tables`).
export const DEFAULT_TABLES: Table[] = [
  ...[1, 2, 3, 4, 5, 6].map((n, i) => ({
    id: `t${n}`,
    name: `T${n}`,
    seats: 2,
    position: i,
    active: true,
  })),
  ...[7, 8, 9, 10, 11, 12].map((n, i) => ({
    id: `t${n}`,
    name: `T${n}`,
    seats: 4,
    position: 6 + i,
    active: true,
  })),
  ...[13, 14, 15].map((n, i) => ({
    id: `t${n}`,
    name: `T${n}`,
    seats: 6,
    position: 12 + i,
    active: true,
  })),
];

export type ReservationStatus = "PendingPayment" | "Confirmed" | "Cancelled";

export type Reservation = {
  id: string;
  refCode: string;
  userId: string;
  guestName: string;
  guestEmail: string;
  phone: string;
  notes: string;
  date: string; // YYYY-MM-DD, Auckland time
  startMins: number;
  guests: number;
  tableId: string;
  tableName: string;
  status: ReservationStatus;
  depositCents: number;
  holdExpiresAt: number; // epoch ms, only meaningful while PendingPayment
  stripeSessionId: string;
  paymentIntentId: string;
  refundedCents: number;
  createdAt: number;
  cancelledAt: number;
};

export const depositFor = (_guests?: number) => DEPOSIT_PER_TABLE_CENTS;
export const formatMoney = (cents: number) => `$${(cents / 100).toFixed(2)} NZD`;

// A reservation blocks its table unless it was cancelled or its payment window ran out.
export const isActive = (r: Pick<Reservation, "status" | "holdExpiresAt">, now = Date.now()) =>
  r.status === "Confirmed" || (r.status === "PendingPayment" && r.holdExpiresAt > now);

export const overlaps = (a: number, b: number) => a < b + DINING_MINUTES && b < a + DINING_MINUTES;

/** Today's date in Auckland as YYYY-MM-DD. */
export function aucklandDate(ts = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(ts);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function zoneOffset(ts: number): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIMEZONE,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(ts)
      .map((x) => [x.type, x.value]),
  );
  const local = Date.UTC(+p["year"]!, +p["month"]! - 1, +p["day"]!, +p["hour"]!, +p["minute"]!);
  return local - Math.floor(ts / 60000) * 60000;
}

/** The moment a booking starts (epoch ms), given an Auckland date and minutes after midnight. */
export function startEpoch(date: string, mins: number): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const wall = Date.UTC(y, m - 1, d, Math.floor(mins / 60), mins % 60);
  let t = wall - zoneOffset(wall);
  const again = wall - zoneOffset(t);
  if (again !== t) t = again;
  return t;
}

export const refundable = (r: Pick<Reservation, "date" | "startMins">, now = Date.now()) =>
  startEpoch(r.date, r.startMins) - now >= REFUND_CUTOFF_HOURS * 3600_000;

export function statusLabel(r: Reservation): string {
  if (r.status === "Confirmed") return `Confirmed · deposit ${formatMoney(r.depositCents)} paid`;
  if (r.status === "PendingPayment") return "Waiting for payment";
  return r.refundedCents ? `Cancelled · ${formatMoney(r.refundedCents)} refunded` : "Cancelled";
}
