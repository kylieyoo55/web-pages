import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { collection, getDocs, query, where } from "firebase/firestore";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { formatTime } from "@/lib/menu";
import {
  BOOK_AHEAD_DAYS,
  DEPOSIT_PER_TABLE_CENTS,
  MAX_GUESTS,
  REFUND_CUTOFF_HOURS,
  SLOTS,
  addDays,
  aucklandDate,
  depositFor,
  formatMoney,
  isActive,
  refundable,
  startEpoch,
  statusLabel,
  type Reservation,
} from "@/lib/booking";
import { cancelBooking, createBooking, getAvailability } from "@/lib/booking-fns";

export const Route = createFileRoute("/booking")({
  validateSearch: z.object({ cancelled: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Book a Table — K-Table" },
      {
        name: "description",
        content: "Pick your table and book online at K-Table, Highland Park.",
      },
      { property: "og:title", content: "Book a Table — K-Table" },
      {
        property: "og:description",
        content: "Pick your table and book online at K-Table, Highland Park.",
      },
    ],
  }),
  component: Booking,
});

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function Booking() {
  const { user, loading } = useAuth();
  const { cancelled } = Route.useSearch();
  const today = aucklandDate();

  const [date, setDate] = useState(today);
  const [guests, setGuests] = useState(2);
  const [startMins, setStartMins] = useState<number | null>(null);
  const [tableId, setTableId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (cancelled) toast("Payment cancelled. Your table hold will be released.");
  }, [cancelled]);
  useEffect(() => {
    if (user && !name) setName(user.displayName ?? "");
  }, [user, name]);
  useEffect(() => setTableId(null), [date, guests, startMins]);

  // Re-check every minute so a slot greys out as soon as its time passes.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const isPast = (m: number) => startEpoch(date, m) <= now;
  const openSlots = SLOTS.filter((m) => !isPast(m));
  useEffect(() => {
    if (startMins !== null && startEpoch(date, startMins) <= now) setStartMins(null);
  }, [date, startMins, now]);

  const tables = useQuery({
    queryKey: ["availability", date, startMins, guests],
    enabled: startMins !== null,
    queryFn: () => getAvailability({ data: { date, startMins: startMins!, guests } }),
  });

  const book = useMutation({
    mutationFn: async () => {
      const idToken = await user!.getIdToken();
      return createBooking({
        data: {
          idToken,
          date,
          startMins: startMins!,
          guests,
          tableId: tableId!,
          guestName: name,
          phone,
          notes,
        },
      });
    },
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: (e) => {
      toast.error(errorText(e));
      tables.refetch();
    },
  });

  return (
    <section className="mx-auto max-w-5xl px-4 py-16">
      <h1 className="text-center text-6xl md:text-8xl text-primary">Book a Table</h1>
      <p className="mx-auto mt-4 max-w-xl text-center text-muted-foreground">
        Choose your time and table. A deposit of {formatMoney(DEPOSIT_PER_TABLE_CENTS)} per table
        secures it. Cancel at least {REFUND_CUTOFF_HOURS} hours ahead for a full refund.
      </p>

      {!loading && !user ? (
        <div className="mx-auto mt-10 max-w-md rounded-3xl bg-card p-8 text-center shadow-pop">
          <p>Please sign in with Google or email to book.</p>
          <Button variant="pill" className="mt-5" asChild>
            <Link to="/auth" search={{ redirect: "/booking" }}>
              Sign in to book
            </Link>
          </Button>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          <div className="space-y-6 rounded-3xl bg-card p-6 shadow-pop">
            <Step n={1} title="Date & guests">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="date"
                  value={date}
                  min={today}
                  max={addDays(today, BOOK_AHEAD_DAYS)}
                  onChange={(e) => {
                    setDate(e.target.value || today);
                    setStartMins(null);
                  }}
                />
                <select
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                >
                  {Array.from({ length: MAX_GUESTS }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "guest" : "guests"}
                    </option>
                  ))}
                </select>
              </div>
            </Step>

            <Step n={2} title="Time">
              <div className="grid grid-cols-4 gap-2">
                {SLOTS.map((m) => {
                  const past = isPast(m);
                  return (
                    <button
                      key={m}
                      disabled={past}
                      aria-disabled={past}
                      title={past ? "This time has passed" : undefined}
                      onClick={() => setStartMins(m)}
                      className={`rounded-full border px-2 py-1.5 text-xs font-bold transition-colors ${
                        past
                          ? "cursor-not-allowed border-transparent bg-foreground/5 text-foreground/20 line-through"
                          : startMins === m
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input hover:border-primary"
                      }`}
                    >
                      {formatTime(m)}
                    </button>
                  );
                })}
              </div>
              {openSlots.length === 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  No more times today. Please pick another date.
                </p>
              )}
            </Step>

            <Step n={4} title="Your details">
              <div className="space-y-3">
                <Input
                  placeholder="Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                />
                <Input
                  placeholder="Phone (optional)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={30}
                />
                <Textarea
                  placeholder="Notes: allergies, high chair, occasion… (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={500}
                />
              </div>
            </Step>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl bg-card p-6 shadow-pop">
              <Step n={3} title="Pick a table">
                {startMins === null ? (
                  <p className="text-sm text-muted-foreground">
                    Pick a time to see which tables are free.
                  </p>
                ) : tables.isLoading ? (
                  <p className="text-sm text-muted-foreground">Checking tables…</p>
                ) : tables.isError ? (
                  <p className="text-sm text-destructive">{errorText(tables.error)}</p>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                      {tables.data!.map((t) => {
                        const ok = t.free && t.fits;
                        const picked = tableId === t.id;
                        return (
                          <button
                            key={t.id}
                            disabled={!ok}
                            onClick={() => setTableId(t.id)}
                            title={
                              !t.free ? "Booked" : !t.fits ? `Seats ${t.seats}` : `Seats ${t.seats}`
                            }
                            className={`flex flex-col items-center justify-center rounded-2xl border-2 py-3 text-sm font-bold transition-colors ${
                              picked
                                ? "border-primary bg-primary text-primary-foreground"
                                : ok
                                  ? "border-input hover:border-primary"
                                  : "cursor-not-allowed border-dashed border-input opacity-40"
                            } ${t.seats >= 6 ? "sm:col-span-2" : ""}`}
                          >
                            {t.name}
                            <span className="text-[11px] font-normal">
                              {!t.free ? "Booked" : `${t.seats} seats`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {tables.data!.every((t) => !(t.free && t.fits)) && (
                      <p className="mt-3 text-sm text-destructive">
                        No table for {guests} at this time. Try another time.
                      </p>
                    )}
                  </>
                )}
              </Step>
            </div>

            <div className="rounded-3xl bg-ink p-6 text-cream">
              <p className="kicker text-primary">Deposit</p>
              <p className="mt-1 text-3xl font-display">{formatMoney(depositFor(guests))}</p>
              <p className="text-sm text-cream/70">
                One table, any party size. Paid securely with Stripe.
              </p>
              <Button
                variant="pill"
                className="mt-5 h-11 w-full"
                disabled={!user || startMins === null || !tableId || !name.trim() || book.isPending}
                onClick={() => book.mutate()}
              >
                {book.isPending ? "Opening payment…" : "Pay deposit & book"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {user && <MyReservations />}
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-xl">
        <span className="kicker mr-2 text-primary">0{n}</span>
        {title}
      </h2>
      {children}
    </div>
  );
}

function MyReservations() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const mine = useQuery({
    queryKey: ["reservations", "mine", user?.uid],
    enabled: !!user,
    queryFn: async () => {
      const snap = await getDocs(
        query(collection(db(), "reservations"), where("userId", "==", user!.uid)),
      );
      return snap.docs
        .map((d) => ({ ...(d.data() as Omit<Reservation, "id">), id: d.id }))
        .filter((r) => r.status !== "PendingPayment" || isActive(r))
        .sort((a, b) => startEpoch(b.date, b.startMins) - startEpoch(a.date, a.startMins));
    },
  });

  const cancel = useMutation({
    mutationFn: async (r: Reservation) =>
      cancelBooking({ data: { idToken: await user!.getIdToken(), id: r.id, refund: false } }),
    onSuccess: ({ refunded }) => {
      toast.success(
        refunded
          ? `Cancelled. ${formatMoney(refunded)} will be refunded to your card.`
          : "Reservation cancelled.",
      );
      qc.invalidateQueries({ queryKey: ["reservations"] });
      qc.invalidateQueries({ queryKey: ["availability"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const ask = (r: Reservation) => {
    const msg =
      r.status === "PendingPayment"
        ? "Cancel this unpaid booking?"
        : refundable(r)
          ? `Cancel this booking? Your ${formatMoney(r.depositCents)} deposit will be refunded in full.`
          : `Cancel this booking? It is less than ${REFUND_CUTOFF_HOURS} hours away, so the ${formatMoney(r.depositCents)} deposit is not refundable.`;
    if (window.confirm(msg)) cancel.mutate(r);
  };

  if (!mine.data?.length) return null;
  const upcoming = (r: Reservation) => startEpoch(r.date, r.startMins) > Date.now();

  return (
    <div className="mt-16">
      <h2 className="text-4xl">My reservations</h2>
      <div className="mt-6 space-y-3">
        {mine.data.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card p-4 shadow-pop"
          >
            <div>
              <p className="font-bold">
                {r.date} · {formatTime(r.startMins)} · {r.tableName} · {r.guests}{" "}
                {r.guests === 1 ? "guest" : "guests"}
              </p>
              <p className="text-sm text-muted-foreground">
                Ref {r.refCode} · {statusLabel(r)}
              </p>
            </div>
            {r.status !== "Cancelled" && upcoming(r) && (
              <Button
                variant="pillOutline"
                size="sm"
                disabled={cancel.isPending}
                onClick={() => ask(r)}
              >
                Cancel
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
