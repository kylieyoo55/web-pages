import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { Check, ChefHat, CreditCard, Minus, Plus, ShoppingBag, Utensils } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { DishBadges, SpiceMeter } from "@/components/site/DishBadges";
import { ServiceCallIcon } from "@/components/site/ServiceCallIcon";
import { aucklandDate } from "@/lib/booking";
import { db } from "@/lib/firebase";
import { MENU_SECTIONS, menuQuery, type MenuItem } from "@/lib/menu";
import {
  ALMOST_READY_MS,
  SERVICE_CALLS,
  callStaff,
  linesTotalCents,
  money,
  orderProgressLabel,
  placeOrder,
  priceCents,
  tablesQuery,
  type ServiceCallType,
  type TableOrder,
} from "@/lib/table-orders";
import { confirmTableBill, getTableBill, payTableBill } from "@/lib/table-pay-fns";

export const Route = createFileRoute("/t/$tableId")({
  validateSearch: z.object({
    k: z.string().optional().catch(undefined),
    /** Stripe Checkout session id, set when the guest comes back from paying the bill. */
    paid: z.string().optional().catch(undefined),
  }),
  head: () => ({
    meta: [{ title: "Order at your table — K-Table" }, { name: "robots", content: "noindex" }],
  }),
  component: TableOrdering,
});

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const CALL_COOLDOWN_MS = 30_000;

function TableOrdering() {
  const { tableId } = Route.useParams();
  const { k: tableKey, paid } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: menu = [] } = useQuery(menuQuery);
  const { data: tableData } = useQuery(tablesQuery);
  const table = tableData?.tables.find((t) => t.id === tableId);
  const tableName = table?.name ?? tableId.toUpperCase();

  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [cat, setCat] = useState<string>("");
  const [lastCall, setLastCall] = useState<Record<string, number>>({});
  const myOrders = useMyOrders(tableId);
  const [billOpen, setBillOpen] = useState(false);

  // Back from Stripe: confirm the payment, then tidy the address bar.
  useEffect(() => {
    if (!paid?.startsWith("cs_")) return;
    confirmTableBill({ data: { sessionId: paid } })
      .then((r) =>
        r.paid
          ? toast.success(`Payment of ${money(r.amountCents)} received. Thank you!`)
          : toast("Payment not completed."),
      )
      .catch((e) => toast.error(errorText(e)))
      .finally(() => navigate({ search: { k: tableKey }, replace: true }));
  }, [paid, tableKey, navigate]);

  const sections = useMemo(
    () => MENU_SECTIONS.filter((s) => menu.some((m) => m.category === s.key)),
    [menu],
  );
  const lines = Object.entries(cart)
    .map(([id, qty]) => ({ item: menu.find((m) => m.id === id)!, qty }))
    .filter((l) => l.item && l.qty > 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + priceCents(l.item.price) * l.qty, 0);

  const setQty = (id: string, qty: number) =>
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(20, qty);
      return next;
    });

  if (!tableKey) {
    return (
      <section className="mx-auto max-w-md px-6 py-32 text-center">
        <Utensils className="mx-auto size-10 text-primary" />
        <h1 className="mt-4 text-4xl text-primary">Scan to order</h1>
        <p className="mt-3 text-muted-foreground">
          Please scan the QR code on your table to see the menu and order.
        </p>
      </section>
    );
  }

  async function send() {
    if (!lines.length) return;
    setSending(true);
    try {
      const id = await placeOrder({ tableId, tableName, tableKey: tableKey!, lines, note });
      myOrders.add(id);
      setCart({});
      setNote("");
      setCartOpen(false);
      toast.success("Order sent to the kitchen!");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSending(false);
    }
  }

  async function call(type: ServiceCallType, label: string) {
    const wait = (lastCall[type] ?? 0) + CALL_COOLDOWN_MS - Date.now();
    if (wait > 0) {
      toast(`We've already let staff know. They'll be with you shortly.`);
      return;
    }
    setLastCall((l) => ({ ...l, [type]: Date.now() }));
    try {
      await callStaff({ tableId, tableName, tableKey: tableKey!, type });
      toast.success(`${label}: staff have been notified.`);
    } catch (e) {
      setLastCall((l) => ({ ...l, [type]: 0 }));
      toast.error(errorText(e));
    }
  }

  return (
    <div className="mx-auto max-w-2xl pb-32">
      {/* Header */}
      <div className="bg-primary px-5 pb-6 pt-8 text-primary-foreground">
        <p className="kicker opacity-80">K-Table · Highland Park</p>
        <h1 className="mt-1 text-5xl">Table {tableName}</h1>
        <p className="mt-2 text-sm opacity-90">
          Order here. When you're done, pay online or at the counter.
        </p>
        <Button size="sm" variant="pillInk" className="mt-4" onClick={() => setBillOpen(true)}>
          <CreditCard className="size-4" /> Pay bill online
        </Button>
      </div>

      {/* Service calls */}
      <div className="px-4 pt-5">
        <p className="kicker text-muted-foreground">Need something?</p>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {SERVICE_CALLS.map((c) => (
            <button
              key={c.type}
              onClick={() => call(c.type, c.label)}
              className="flex flex-col items-center gap-1 rounded-2xl bg-card px-2 py-3 text-center text-xs font-bold shadow-pop transition-transform active:scale-95"
            >
              <span className="text-2xl" aria-hidden>
                <ServiceCallIcon type={c.type} emoji={c.emoji} />
              </span>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* My orders */}
      {myOrders.orders.length > 0 && (
        <div className="px-4 pt-6">
          <div className="flex items-center justify-between gap-2">
            <p className="kicker text-muted-foreground">Your orders</p>
            <Button size="sm" variant="pill" onClick={() => setBillOpen(true)}>
              <CreditCard className="size-4" /> Pay bill online
            </Button>
          </div>
          <div className="mt-2 space-y-2">
            {myOrders.orders.map((o) => (
              <div key={o.id} className="rounded-2xl bg-card p-4 shadow-pop">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex flex-wrap gap-1.5">
                    <StatusPill order={o} />
                    {o.paidOnline && (
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                        Paid online
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-bold">{money(linesTotalCents(o.items))}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}
                </p>
                <p className="mt-2 text-sm font-bold">Table {o.tableName}</p>
                {o.tableId !== tableId && (
                  <p className="mt-1 rounded-lg bg-primary/10 p-2 text-sm">
                    Your order has been moved to Table {o.tableName}. Please scan the QR code at
                    your new table to place more orders.
                  </p>
                )}
                {o.status === "preparing" && o.preparingStartedAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Timing is an estimate; preparation may take longer.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category tabs */}
      <div className="sticky top-0 z-20 mt-6 overflow-x-auto bg-background/95 px-4 py-3 backdrop-blur">
        <div className="flex gap-2">
          {sections.map((s) => (
            <a
              key={s.key}
              href={`#cat-${s.num}`}
              onClick={() => setCat(s.key)}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold ${
                cat === s.key ? "border-primary bg-primary text-primary-foreground" : "border-input"
              }`}
            >
              {s.key}
            </a>
          ))}
        </div>
      </div>

      {/* Menu */}
      <div className="px-4">
        {sections.map((s) => (
          <div key={s.key} id={`cat-${s.num}`} className="scroll-mt-16 pt-6">
            <h2 className="text-3xl">{s.title}</h2>
            {"note" in s && <p className="text-xs text-muted-foreground">{s.note}</p>}
            <div className="mt-3 space-y-3">
              {menu
                .filter((m) => m.category === s.key)
                .map((m) => (
                  <DishRow
                    key={m.id}
                    dish={m}
                    qty={cart[m.id] ?? 0}
                    onQty={(q) => setQty(m.id, q)}
                  />
                ))}
            </div>
          </div>
        ))}
      </div>

      {/* Cart bar */}
      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-4">
          <Button
            variant="pill"
            className="mx-auto flex h-14 w-full max-w-2xl justify-between px-6 text-base shadow-pop"
            onClick={() => setCartOpen(true)}
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="size-5" /> View order · {count}
            </span>
            <span>{money(total)}</span>
          </Button>
        </div>
      )}

      <PayBillSheet
        open={billOpen}
        onOpenChange={setBillOpen}
        tableId={tableId}
        tableKey={tableKey}
      />

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-3xl">
          <SheetHeader>
            <SheetTitle>Your order · Table {tableName}</SheetTitle>
            <SheetDescription>Check your order, then send it to the kitchen.</SheetDescription>
          </SheetHeader>
          <div className="mx-auto mt-4 max-w-2xl space-y-3">
            {lines.map(({ item, qty }) => (
              <div key={item.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{item.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {money(priceCents(item.price) * qty)}
                  </p>
                </div>
                <Stepper qty={qty} onQty={(q) => setQty(item.id, q)} />
              </div>
            ))}
            <Textarea
              placeholder="Notes for the kitchen (allergies, less spicy…)"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="flex items-center justify-between pt-2 text-lg font-bold">
              <span>Total</span>
              <span>{money(total)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Pay after your meal: online with “Pay bill online”, or at the counter.
            </p>
            <Button
              variant="pill"
              className="h-12 w-full text-base"
              disabled={sending || !count}
              onClick={send}
            >
              <ChefHat className="size-5" /> {sending ? "Sending…" : "Send order to kitchen"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** Shows what the table owes (worked out by the server) and opens Stripe to pay it. */
function PayBillSheet({
  open,
  onOpenChange,
  tableId,
  tableKey,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tableId: string;
  tableKey: string;
}) {
  const bill = useQuery({
    queryKey: ["table-bill", tableId],
    enabled: open,
    staleTime: 0,
    queryFn: () => getTableBill({ data: { tableId, key: tableKey } }),
  });
  const [paying, setPaying] = useState(false);

  async function pay() {
    setPaying(true);
    try {
      const { url } = await payTableBill({ data: { tableId, key: tableKey } });
      window.location.href = url;
    } catch (e) {
      toast.error(errorText(e));
      setPaying(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-3xl">
        <SheetHeader>
          <SheetTitle>Pay the bill</SheetTitle>
          <SheetDescription>
            Everything your table has ordered today that isn't paid yet.
          </SheetDescription>
        </SheetHeader>
        <div className="mx-auto mt-4 max-w-2xl">
          {bill.isLoading ? (
            <p className="text-muted-foreground">Working out your bill…</p>
          ) : bill.isError ? (
            <p className="text-sm text-destructive">{errorText(bill.error)}</p>
          ) : !bill.data?.lines.length ? (
            <p className="text-muted-foreground">Nothing to pay right now.</p>
          ) : (
            <>
              <ul className="space-y-1.5">
                {bill.data.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-3 text-sm">
                    <span>
                      {l.qty}× {l.name}
                    </span>
                    <span>{money(l.qty * l.unitCents)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-lg font-bold">
                <span>Total</span>
                <span>{money(bill.data.totalCents)} NZD</span>
              </div>
              <Button
                variant="pill"
                className="mt-4 h-12 w-full text-base"
                disabled={paying}
                onClick={pay}
              >
                <CreditCard className="size-5" />{" "}
                {paying ? "Opening payment…" : `Pay ${money(bill.data.totalCents)} by card`}
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Secure payment by Stripe. Apple Pay and Google Pay work too. Or pay at the counter.
              </p>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DishRow({
  dish,
  qty,
  onQty,
}: {
  dish: MenuItem;
  qty: number;
  onQty: (q: number) => void;
}) {
  return (
    <div
      className={`flex gap-3 rounded-2xl bg-card p-3 shadow-pop ${dish.soldOut ? "opacity-50" : ""}`}
    >
      {dish.image ? (
        <img
          src={dish.image}
          alt=""
          loading="lazy"
          className="size-24 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <div className="size-24 shrink-0 rounded-xl bg-muted" />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-bold leading-tight">{dish.name}</p>
        <DishBadges dish={dish} size="xs" className="mt-1" />
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{dish.description}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="text-sm font-bold">
            {dish.price.replace(" NZD", "")}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              <SpiceMeter spice={dish.spice} showLabel={false} />
            </span>
          </span>
          {dish.soldOut ? (
            <span className="text-xs font-bold text-muted-foreground">Sold out</span>
          ) : (
            <Stepper qty={qty} onQty={onQty} />
          )}
        </div>
      </div>
    </div>
  );
}

function Stepper({ qty, onQty }: { qty: number; onQty: (q: number) => void }) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-input p-1">
      <button
        aria-label="Less"
        disabled={qty <= 0}
        onClick={() => onQty(qty - 1)}
        className="grid size-7 place-items-center rounded-full bg-muted disabled:opacity-50"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-5 text-center text-sm font-bold">{qty}</span>
      <button
        aria-label="More"
        onClick={() => onQty(qty + 1)}
        className="grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function StatusPill({ order }: { order: TableOrder }) {
  const { status, preparingStartedAt } = order;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const current = Date.now();
    setNow(current);
    if (status !== "preparing" || !preparingStartedAt) return;
    const remaining = preparingStartedAt.toMillis() + ALMOST_READY_MS - current;
    if (remaining <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(remaining + 1, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [status, preparingStartedAt]);
  const done = status === "served" || status === "paid";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
        status === "cancelled"
          ? "bg-muted text-muted-foreground"
          : done
            ? "bg-emerald-500/20 text-emerald-300"
            : "bg-amber-300 text-ink"
      }`}
    >
      {done && <Check className="size-3" />}
      {orderProgressLabel(order, now)}
    </span>
  );
}

/** Orders placed from this phone today, with live status from the kitchen. */
function useMyOrders(tableId: string) {
  const storageKey = `ktable-orders-${tableId}-${aucklandDate()}`;
  const [ids, setIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<Record<string, TableOrder>>({});
  const loaded = useRef(false);

  useEffect(() => {
    try {
      setIds(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
    } catch {
      /* ignore */
    }
    loaded.current = true;
  }, [storageKey]);

  useEffect(() => {
    if (loaded.current) localStorage.setItem(storageKey, JSON.stringify(ids));
    const unsubs = ids.map((id) =>
      onSnapshot(
        doc(db(), "orders", id),
        (snap) => {
          if (snap.exists())
            setOrders((o) => ({ ...o, [id]: { ...(snap.data() as TableOrder), id } }));
        },
        () => {},
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [ids, storageKey]);

  return {
    orders: ids
      .map((id) => orders[id])
      .filter((o): o is TableOrder => !!o)
      .reverse(),
    add: (id: string) => setIds((list) => [...list, id]),
  };
}
