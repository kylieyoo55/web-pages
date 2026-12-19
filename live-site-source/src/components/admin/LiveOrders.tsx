import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { Bell, BellOff, Check, ChefHat, Minus, Plus, Receipt, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ServiceCallIcon } from "@/components/site/ServiceCallIcon";
import { aucklandDate, type Table } from "@/lib/booking";
import { useAuth } from "@/lib/auth";
import { db, withTimeout } from "@/lib/firebase";
import { menuQuery } from "@/lib/menu";
import type { MenuItem } from "@/lib/menu";
import {
  callInfo,
  linesTotalCents,
  money,
  timeAgo,
  tablesQuery,
  type OrderStatus,
  type ServiceCall,
  type TableOrder,
} from "@/lib/table-orders";
import { createStaffOrder, moveOrders } from "@/lib/table-pay-fns";
import type { User } from "firebase/auth";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const byTime = (a: { createdAt: { toMillis(): number } | null }, b: typeof a) =>
  (a.createdAt?.toMillis() ?? Date.now()) - (b.createdAt?.toMillis() ?? Date.now());

function chime(kind: "order" | "call") {
  try {
    const ctx = new AudioContext();
    const notes = kind === "order" ? [880, 1320] : [659, 784, 988, 784, 1047];
    const step = kind === "order" ? 0.18 : 0.3;
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.25, ctx.currentTime + i * step);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * step + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * step);
      o.stop(ctx.currentTime + i * step + 0.4);
      if (i === notes.length - 1) {
        o.onended = () => {
          void ctx.close().catch((error: unknown) => console.error("Could not close audio", error));
        };
      }
    });
  } catch (error) {
    console.error("Could not play notification sound", error);
    toast.error("Could not play the notification sound. Check your device audio settings.");
  }
}

function announcePayment(
  tableName: string,
  orderType?: TableOrder["orderType"],
  orderCode?: string,
) {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    toast.error("Spoken payment alerts are not supported by this browser.");
    return;
  }
  const spoken =
    orderType === "takeaway"
      ? `Online payment received for takeaway order ${orderCode}.`
      : `Online payment received for table ${tableName}.`;
  const message = new SpeechSynthesisUtterance(spoken);
  message.lang = "en-NZ";
  message.onerror = (event) => {
    console.error("Could not announce online payment", event.error);
    toast.error("Could not play the online payment announcement.");
  };
  try {
    window.speechSynthesis.speak(message);
  } catch (error) {
    console.error("Could not announce online payment", error);
    toast.error("Could not play the online payment announcement.");
  }
}

/** Real-time board for the kitchen / floor: service calls, new orders and table bills. */
export function LiveOrders() {
  const { user } = useAuth();
  const day = aucklandDate();
  const [orders, setOrders] = useState<TableOrder[]>([]);
  const [calls, setCalls] = useState<ServiceCall[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const [moving, setMoving] = useState<string | null>(null);
  const [destinations, setDestinations] = useState<Record<string, string>>({});
  const [, tick] = useState(0);
  const seenOrders = useRef<Set<string> | null>(null);
  const seenCalls = useRef<Set<string> | null>(null);
  const seenOnlinePayments = useRef<Set<string> | null>(null);
  const soundEnabled = useRef(false);

  // Live data: today's orders and all open calls.
  useEffect(() => {
    const onErr = (e: Error) => setError(errorText(e));
    seenOrders.current = null;
    seenCalls.current = null;
    seenOnlinePayments.current = null;
    const u1 = onSnapshot(
      query(collection(db(), "orders"), where("day", "==", day)),
      (s) => {
        const next = s.docs.map((d) => ({ ...(d.data() as TableOrder), id: d.id })).sort(byTime);
        const ids = new Set(next.filter((o) => o.status === "new").map((o) => o.id));
        if (
          soundEnabled.current &&
          seenOrders.current &&
          [...ids].some((id) => !seenOrders.current!.has(id))
        )
          chime("order");
        const paid = next.filter((o) => o.paidOnline);
        if (soundEnabled.current && seenOnlinePayments.current) {
          const newlyPaid = paid.filter((o) => !seenOnlinePayments.current!.has(o.id));
          const takeawayPayments = newlyPaid.filter((o) => o.orderType === "takeaway");
          for (const order of takeawayPayments)
            announcePayment(order.tableName, order.orderType, order.id.slice(-6).toUpperCase());
          const tablePayments = new Map(
            newlyPaid
              .filter((o) => o.orderType !== "takeaway")
              .map((o) => [o.tableId, o.tableName]),
          );
          for (const [tableId, tableName] of tablePayments) announcePayment(tableName);
        }
        seenOrders.current = ids;
        seenOnlinePayments.current = new Set(paid.map((o) => o.id));
        setOrders(next);
      },
      onErr,
    );
    const u2 = onSnapshot(
      query(collection(db(), "service_calls"), where("status", "==", "open")),
      (s) => {
        const next = s.docs.map((d) => ({ ...(d.data() as ServiceCall), id: d.id })).sort(byTime);
        const ids = new Set(next.map((c) => c.id));
        if (
          soundEnabled.current &&
          seenCalls.current &&
          [...ids].some((id) => !seenCalls.current!.has(id))
        )
          chime("call");
        seenCalls.current = ids;
        setCalls(next);
      },
      onErr,
    );
    const t = setInterval(() => tick((n) => n + 1), 30_000); // refresh "x min ago"
    return () => {
      u1();
      u2();
      clearInterval(t);
    };
  }, [day]);

  // Show the number of pending requests in the browser tab.
  const waiting = orders.filter((o) => o.status === "new");
  useEffect(() => {
    const n = waiting.length + calls.length;
    document.title = n ? `(${n}) New — K-Table Admin` : "Admin — K-Table";
  }, [waiting, calls]);
  useEffect(() => () => void (document.title = "Admin — K-Table"), []);

  const setStatus = async (o: TableOrder, status: OrderStatus) => {
    try {
      const startCooking = status === "preparing" && (o.status === "new" || !o.preparingStartedAt);
      await withTimeout(
        updateDoc(doc(db(), "orders", o.id), {
          status,
          ...(startCooking ? { preparingStartedAt: serverTimestamp() } : {}),
        }),
      );
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const doneCall = async (c: ServiceCall) => {
    try {
      await withTimeout(updateDoc(doc(db(), "service_calls", c.id), { status: "done" }));
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const markPaid = async (tableName: string, list: TableOrder[]) => {
    if (!window.confirm(`Mark table ${tableName} as paid (${money(sum(list))})?`)) return;
    try {
      const batch = writeBatch(db());
      list.forEach((o) => batch.update(doc(db(), "orders", o.id), { status: "paid" }));
      await withTimeout(batch.commit());
      toast.success(`Table ${tableName} paid.`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const markTakeawayPaid = async (order: TableOrder) => {
    if (
      !window.confirm(`Mark takeaway order ${order.id.slice(-6).toUpperCase()} as paid at pickup?`)
    )
      return;
    try {
      await withTimeout(
        updateDoc(doc(db(), "orders", order.id), {
          paidAtCounter: true,
          paidAt: serverTimestamp(),
        }),
      );
      toast.success(`Takeaway order ${order.id.slice(-6).toUpperCase()} marked as paid.`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const moveBill = async (fromId: string, tableName: string) => {
    const toId = destinations[fromId];
    if (!user || !toId) return;
    const destination = tableData?.tables.find((table) => table.id === toId);
    if (
      !destination ||
      !window.confirm(
        `Move all non-cancelled orders from ${tableName} to ${destination.name}? Unpaid orders will join the destination table's bill; already-paid orders stay paid. Ask the guest to scan the new table's QR code.`,
      )
    )
      return;
    setMoving(fromId);
    try {
      const result = await moveOrders({ data: { idToken: await user.getIdToken(), fromId, toId } });
      toast.success(
        `Moved ${result.count} order(s) to ${result.tableName}. Unpaid items are on the destination table's bill.`,
      );
      setDestinations((current) => ({ ...current, [fromId]: "" }));
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setMoving(null);
    }
  };

  const active = orders.filter(
    (o) => o.status === "new" || o.status === "preparing" || o.status === "ready",
  );
  // Price bills from the menu, not from what the phone sent.
  const { data: menu = [] } = useQuery(menuQuery);
  const { data: tableData, isError: tablesError } = useQuery(tablesQuery);
  const priced = orders.map((o) => ({
    ...o,
    items: o.items.map((l) => ({ ...l, price: menu.find((m) => m.id === l.id)?.price ?? l.price })),
  }));
  // Orders paid online (Stripe) are already settled, so they don't count towards open bills.
  const unpaid = priced.filter(
    (o) =>
      o.orderType !== "takeaway" &&
      o.status !== "paid" &&
      o.status !== "cancelled" &&
      !o.paidOnline,
  );
  const paidOnlineTotal = priced
    .filter((o) => o.paidOnline && o.status !== "cancelled")
    .reduce((s, o) => s + linesTotalCents(o.items), 0);
  const bills = Object.values(
    unpaid.reduce<Record<string, { tableId: string; tableName: string; list: TableOrder[] }>>(
      (acc, o) => {
        (acc[o.tableId] ??= { tableId: o.tableId, tableName: o.tableName, list: [] }).list.push(o);
        return acc;
      },
      {},
    ),
  ).sort((a, b) => a.tableName.localeCompare(b.tableName, undefined, { numeric: true }));
  const firstActiveOrderIds = new Set(
    Object.values(
      active
        .filter((order) => order.orderType !== "takeaway")
        .reduce<Record<string, string>>((firstByTable, order) => {
          firstByTable[order.tableId] ??= order.id;
          return firstByTable;
        }, {}),
    ),
  );
  const served = orders
    .filter((o) => o.status === "served")
    .reverse()
    .slice(0, 10);

  if (error) {
    return (
      <p className="mt-6 rounded-xl bg-destructive/20 p-4 text-sm">
        {/insufficient permissions|permission-denied/i.test(error)
          ? "The database refused to show orders. Publish the latest firestore.rules in Firebase console → Firestore → Rules."
          : error}
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Updates live. Keep this open on the counter tablet. {active.length} cooking ·{" "}
          {calls.length} calls
        </p>
        <Button
          variant={sound ? "pill" : "pillOutline"}
          size="sm"
          onClick={() => {
            if (!sound) chime("order");
            soundEnabled.current = !sound;
            setSound(!sound);
          }}
        >
          {sound ? <Bell className="size-4" /> : <BellOff className="size-4" />}
          {sound ? "Sound on" : "Turn sound on"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Orders have a short chime; service calls have a longer melody. Online payments are announced
        by table.
      </p>

      <ManualOrderForm
        menu={menu}
        tables={tableData?.tables ?? []}
        tablesError={tablesError}
        user={user}
      />

      {/* Service calls */}
      <section>
        <h3 className="text-xl">Calls</h3>
        {calls.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No one is waiting.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {calls.map((c) => {
              const info = callInfo(c.type);
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-300/10 p-3"
                >
                  <span className="text-3xl" aria-hidden>
                    <ServiceCallIcon type={info.type} emoji={info.emoji} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-2xl leading-none">{c.tableName}</p>
                    <p className="text-sm font-bold">{info.label}</p>
                    <p className="text-xs text-muted-foreground">{timeAgo(c.createdAt)}</p>
                  </div>
                  <Button size="sm" variant="pill" onClick={() => doneCall(c)}>
                    <Check className="size-4" /> Done
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Kitchen */}
      <section>
        <h3 className="text-xl">Kitchen</h3>
        {active.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No orders waiting.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {active.map((o) => (
              <div
                key={o.id}
                className={`rounded-2xl p-4 shadow-pop ${o.status === "new" ? "border-2 border-primary bg-card" : "bg-card"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-2xl leading-none">
                    {o.orderType === "takeaway"
                      ? `Takeaway · ${o.pickupName} · #${o.id.slice(-6).toUpperCase()}`
                      : o.tableName}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      o.status === "new"
                        ? "bg-primary text-primary-foreground"
                        : o.status === "ready"
                          ? "bg-emerald-500/20 text-emerald-700"
                          : "bg-amber-300 text-ink"
                    }`}
                  >
                    {o.status === "new" ? "New" : o.status === "ready" ? "Ready" : "Cooking"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {timeAgo(o.createdAt)}
                  {o.paidOnline && o.orderType !== "takeaway" && <PaidOnline />}
                  {o.orderType === "takeaway" &&
                    (o.paidOnline ? (
                      <span className="ml-2">Paid online</span>
                    ) : o.paidAtCounter ? (
                      <span className="ml-2">Paid at pickup</span>
                    ) : (
                      <span className="ml-2 font-bold text-amber-600">Pay at pickup</span>
                    ))}
                  {o.staffEntered && (
                    <span className="ml-2 rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold uppercase">
                      Staff order
                    </span>
                  )}
                </p>
                {o.orderType === "takeaway" && (
                  <div className="mt-2 text-xs text-muted-foreground">
                    <p>{o.pickupPhone}</p>
                    <p>
                      Pickup estimate: {o.pickupWaitMinutes} min ·{" "}
                      {o.estimatedReadyAt
                        ? new Date(o.estimatedReadyAt).toLocaleTimeString("en-NZ", {
                            timeZone: "Pacific/Auckland",
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : ""}
                    </p>
                    {!o.paidOnline && !o.paidAtCounter && (
                      <Button
                        size="sm"
                        variant="pillOutline"
                        className="mt-2 h-8"
                        onClick={() => markTakeawayPaid(o)}
                      >
                        Mark paid at pickup
                      </Button>
                    )}
                  </div>
                )}
                <ul className="mt-3 space-y-1">
                  {o.items.map((l, i) => (
                    <li key={i} className="flex gap-2 text-sm">
                      <b className="w-7 shrink-0 text-primary">{l.qty}×</b>
                      <span>{l.name}</span>
                    </li>
                  ))}
                </ul>
                {o.note && <p className="mt-2 rounded-lg bg-muted p-2 text-sm">“{o.note}”</p>}
                <div className="mt-4 flex gap-2">
                  {o.status === "new" ? (
                    <Button
                      size="sm"
                      variant="pill"
                      className="flex-1"
                      onClick={() => setStatus(o, "preparing")}
                    >
                      <ChefHat className="size-4" /> Start cooking
                    </Button>
                  ) : o.orderType === "takeaway" && o.status === "preparing" ? (
                    <Button
                      size="sm"
                      variant="pill"
                      className="flex-1"
                      onClick={() => setStatus(o, "ready")}
                    >
                      <Check className="size-4" /> Ready for pickup
                    </Button>
                  ) : o.orderType === "takeaway" && o.status === "ready" ? (
                    <Button
                      size="sm"
                      variant="pill"
                      className="flex-1"
                      onClick={() => setStatus(o, "served")}
                    >
                      <Check className="size-4" /> Collected
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="pill"
                      className="flex-1"
                      onClick={() => setStatus(o, "served")}
                    >
                      <Check className="size-4" /> Served
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Cancel order"
                    onClick={() =>
                      window.confirm(`Cancel this order from ${o.tableName}?`) &&
                      setStatus(o, "cancelled")
                    }
                  >
                    <X className="size-4" />
                  </Button>
                </div>
                {o.orderType !== "takeaway" && firstActiveOrderIds.has(o.id) && (
                  <MoveOrdersControl
                    tableId={o.tableId}
                    tables={tableData?.tables}
                    tablesError={tablesError}
                    destination={destinations[o.tableId] ?? ""}
                    moving={moving}
                    onDestination={(id) =>
                      setDestinations((current) => ({ ...current, [o.tableId]: id }))
                    }
                    onMove={() => moveBill(o.tableId, o.tableName)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bills */}
      <section>
        <h3 className="text-xl">Open bills</h3>
        <p className="text-xs text-muted-foreground">
          Totals use the current menu prices. Paid online today: {money(paidOnlineTotal)}.
        </p>
        {bills.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No open bills.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bills.map(({ tableId, tableName, list }) => (
              <div key={tableId} className="rounded-2xl bg-card p-4 shadow-pop">
                <div className="flex items-center justify-between">
                  <p className="font-display text-2xl">{tableName}</p>
                  <p className="text-xl font-bold">{money(sum(list))}</p>
                </div>
                <ul className="mt-2 space-y-0.5 text-sm text-muted-foreground">
                  {mergeLines(list).map((l) => (
                    <li key={l.name} className="flex justify-between gap-2">
                      <span>
                        {l.qty}× {l.name}
                      </span>
                      <span>{money(linesTotalCents([l]))}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  variant="pillOutline"
                  className="mt-3 w-full"
                  onClick={() => markPaid(tableName, list)}
                >
                  <Receipt className="size-4" /> Mark paid
                </Button>
                <MoveOrdersControl
                  tableId={tableId}
                  tables={tableData?.tables}
                  tablesError={tablesError}
                  destination={destinations[tableId] ?? ""}
                  moving={moving}
                  onDestination={(id) =>
                    setDestinations((current) => ({ ...current, [tableId]: id }))
                  }
                  onMove={() => moveBill(tableId, tableName)}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {served.length > 0 && (
        <section>
          <h3 className="text-xl">Recently served</h3>
          <div className="mt-2 space-y-1 text-sm text-muted-foreground">
            {served.map((o) => (
              <p key={o.id}>
                <b className="text-foreground">{o.tableName}</b> ·{" "}
                {o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")} · {timeAgo(o.createdAt)}
                {o.paidOnline && <PaidOnline />}
                <button className="ml-2 underline" onClick={() => setStatus(o, "preparing")}>
                  undo
                </button>
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ManualOrderForm({
  menu,
  tables,
  tablesError,
  user,
}: {
  menu: MenuItem[];
  tables: Table[];
  tablesError: boolean;
  user: User | null;
}) {
  const [tableId, setTableId] = useState("");
  const [menuItemId, setMenuItemId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const availableMenu = menu.filter((item) => !item.soldOut);
  const cart = Object.entries(quantities)
    .map(([id, qty]) => ({ item: menu.find((item) => item.id === id), qty }))
    .filter((entry): entry is { item: MenuItem; qty: number } => !!entry.item && entry.qty > 0);

  const addItem = () => {
    if (!availableMenu.some((item) => item.id === menuItemId)) return;
    setQuantities((current) => ({
      ...current,
      [menuItemId]: Math.min(20, (current[menuItemId] ?? 0) + 1),
    }));
    setMenuItemId("");
  };

  const submit = async () => {
    if (!user || !tableId || !cart.length) return;
    setSubmitting(true);
    try {
      const result = await createStaffOrder({
        data: {
          idToken: await user.getIdToken(),
          tableId,
          items: cart.map(({ item, qty }) => ({ id: item.id, qty })),
          note,
        },
      });
      toast.success(
        `Order sent to the kitchen for ${result.tableName}. It was added to the open bill.`,
      );
      setQuantities({});
      setNote("");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-primary/30 bg-card p-4 shadow-pop sm:p-5">
      <div className="flex items-center gap-2">
        <ShoppingBag className="size-5 text-primary" />
        <h3 className="text-xl">Take a table order</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Enter a guest&apos;s order on this tablet. It goes to the kitchen and the table&apos;s open
        bill.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-bold">
          Table
          <select
            className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 font-normal"
            value={tableId}
            disabled={tablesError || !tables.length}
            onChange={(event) => setTableId(event.target.value)}
          >
            <option value="">Choose a table</option>
            {tables.map((table) => (
              <option key={table.id} value={table.id}>
                {table.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-bold">
          Menu item
          <div className="mt-1 flex gap-2">
            <select
              className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 font-normal"
              value={menuItemId}
              disabled={!availableMenu.length}
              onChange={(event) => setMenuItemId(event.target.value)}
            >
              <option value="">Choose an item</option>
              {Array.from(new Set(availableMenu.map((item) => item.category))).map((category) => (
                <optgroup key={category} label={category}>
                  {availableMenu
                    .filter((item) => item.category === category)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {item.price}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <Button
              type="button"
              variant="pillOutline"
              className="h-11"
              disabled={!menuItemId}
              onClick={addItem}
            >
              <Plus className="size-4" /> Add
            </Button>
          </div>
        </label>
      </div>
      {tablesError && <p className="mt-2 text-sm text-destructive">Could not load tables.</p>}
      {cart.length > 0 && (
        <ul className="mt-4 divide-y divide-border rounded-xl bg-background px-3">
          {cart.map(({ item, qty }) => (
            <li key={item.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 text-sm font-medium">{item.name}</span>
              <span className="text-xs text-muted-foreground">{item.price}</span>
              <button
                type="button"
                aria-label={`Remove one ${item.name}`}
                className="grid size-9 place-items-center rounded-full bg-muted"
                onClick={() =>
                  setQuantities((current) => {
                    const next = { ...current };
                    if (qty <= 1) delete next[item.id];
                    else next[item.id] = qty - 1;
                    return next;
                  })
                }
              >
                <Minus className="size-4" />
              </button>
              <span className="w-6 text-center font-bold">{qty}</span>
              <button
                type="button"
                aria-label={`Add one ${item.name}`}
                className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground"
                disabled={qty >= 20}
                onClick={() => setQuantities((current) => ({ ...current, [item.id]: qty + 1 }))}
              >
                <Plus className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="mt-3 block text-sm font-bold">
        Note for the kitchen (optional)
        <textarea
          className="mt-1 min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 font-normal"
          maxLength={300}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <Button
        type="button"
        variant="pill"
        className="mt-3 h-11 w-full sm:w-auto"
        disabled={submitting || !tableId || cart.length === 0 || !user}
        onClick={submit}
      >
        <ShoppingBag className="size-4" />
        {submitting ? "Sending order…" : "Send order to kitchen"}
      </Button>
    </section>
  );
}

function MoveOrdersControl({
  tableId,
  tables,
  tablesError,
  destination,
  moving,
  onDestination,
  onMove,
}: {
  tableId: string;
  tables: Table[] | undefined;
  tablesError: boolean;
  destination: string;
  moving: string | null;
  onDestination: (id: string) => void;
  onMove: () => void;
}) {
  return (
    <>
      <label className="mt-3 block text-sm" htmlFor={`move-${tableId}`}>
        Move table to
      </label>
      <select
        id={`move-${tableId}`}
        className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
        value={destination}
        disabled={moving !== null || tablesError || !tables}
        onChange={(event) => onDestination(event.target.value)}
      >
        <option value="">Choose a table</option>
        {tables
          ?.filter((table) => table.active && table.id !== tableId)
          .map((table) => (
            <option key={table.id} value={table.id}>
              {table.name}
            </option>
          ))}
      </select>
      {tablesError && <p className="mt-1 text-xs text-destructive">Could not load tables.</p>}
      <Button
        size="sm"
        variant="pillOutline"
        className="mt-2 w-full"
        disabled={moving !== null || !destination}
        onClick={onMove}
      >
        {moving === tableId ? "Moving…" : "Change table"}
      </Button>
    </>
  );
}

const sum = (list: TableOrder[]) => list.reduce((s, o) => s + linesTotalCents(o.items), 0);

function mergeLines(list: TableOrder[]) {
  const m = new Map<string, { name: string; price: string; qty: number }>();
  for (const o of list)
    for (const l of o.items) {
      const cur = m.get(l.name);
      if (cur) cur.qty += l.qty;
      else m.set(l.name, { name: l.name, price: l.price, qty: l.qty });
    }
  return [...m.values()];
}

function PaidOnline() {
  return (
    <span className="ml-2 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
      Paid online
    </span>
  );
}
