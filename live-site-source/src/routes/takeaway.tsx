import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { menuQuery, MENU_SECTIONS, type MenuItem } from "@/lib/menu";
import { money, priceCents } from "@/lib/prices";
import { confirmTakeawayOrder, placeTakeawayOrder } from "@/lib/takeaway-fns";

type Confirmation = {
  orderCode: string;
  pickupWaitMinutes: number;
  estimatedReadyAt: number;
  payment: "online" | "pickup";
};

export const Route = createFileRoute("/takeaway")({
  validateSearch: (search: Record<string, unknown>) => ({
    session_id: typeof search["session_id"] === "string" ? search["session_id"] : undefined,
    cancelled: search["cancelled"] === "1",
  }),
  head: () => ({
    meta: [
      { title: "Takeaway — K-Table" },
      { name: "description", content: "Order Korean food for pickup at K-Table, Highland Park." },
    ],
  }),
  component: Takeaway,
});

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

function Takeaway() {
  const { session_id: sessionId, cancelled } = Route.useSearch();
  const { data: menu = [] } = useQuery(menuQuery);
  const categories = MENU_SECTIONS.filter((section) =>
    menu.some((item) => item.category === section.key),
  );
  const [category, setCategory] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<"online" | "pickup">("online");
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [paymentPending, setPaymentPending] = useState(false);
  const [orderVisible, setOrderVisible] = useState(false);
  const orderRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!category && categories.length) setCategory(categories[0]!.key);
  }, [categories, category]);

  useEffect(() => {
    const form = orderRef.current;
    if (!form) return;
    const observer = new IntersectionObserver(([entry]) => setOrderVisible(entry!.isIntersecting));
    observer.observe(form);
    return () => observer.disconnect();
  }, [confirming, confirmation]);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    setConfirming(true);
    confirmTakeawayOrder({ data: { sessionId } })
      .then((result) => {
        if (!active) return;
        if (result.paid) {
          setConfirmation({ ...result, payment: "online" });
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          setPaymentPending(true);
        }
      })
      .catch((error: unknown) => toast.error(errorText(error)))
      .finally(() => {
        if (active) setConfirming(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  const items = menu
    .filter((item) => item.category === category)
    .sort((a, b) => a.position - b.position);
  const cart = useMemo(
    () =>
      Object.entries(quantities)
        .map(([id, qty]) => ({ item: menu.find((entry) => entry.id === id), qty }))
        .filter((entry): entry is { item: MenuItem; qty: number } => !!entry.item && entry.qty > 0),
    [menu, quantities],
  );
  const total = cart.reduce((sum, line) => sum + priceCents(line.item.price) * line.qty, 0);
  const itemCount = cart.reduce((sum, line) => sum + line.qty, 0);

  const setQty = (id: string, qty: number) =>
    setQuantities((current) => {
      const next = { ...current };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(20, qty);
      return next;
    });

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart.length) {
      toast.error("Add at least one item to your order.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await placeTakeawayOrder({
        data: {
          name,
          phone,
          email,
          note,
          payment,
          items: cart.map(({ item, qty }) => ({ id: item.id, qty })),
        },
      });
      if (result.url) {
        window.location.assign(result.url);
        return;
      }
      setConfirmation({
        orderCode: result.orderCode,
        pickupWaitMinutes: result.pickupWaitMinutes,
        estimatedReadyAt: result.estimatedReadyAt,
        payment,
      });
      setQuantities({});
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (confirming) {
    return (
      <section className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="text-muted-foreground">Confirming your payment…</p>
      </section>
    );
  }

  if (confirmation) {
    return <TakeawayConfirmation confirmation={confirmation} />;
  }

  return (
    <section className="mx-auto max-w-5xl px-4 pb-28 pt-8 md:pt-20 lg:pb-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="kicker text-primary">Freshly made for pickup</p>
        <h1 className="mt-2 text-5xl text-primary md:text-8xl">Takeaway</h1>
        <p className="mt-4 text-muted-foreground">
          Estimated pickup is 20 minutes plus 5 minutes for each order already in the kitchen.
          We&apos;ll confirm your estimate when you place your order.
        </p>
      </div>

      {cancelled && (
        <p className="mx-auto mt-6 max-w-2xl rounded-xl bg-amber-300/15 p-4 text-sm">
          Online checkout was cancelled. Your order has not been sent to the kitchen. You can try
          again below.
        </p>
      )}
      {paymentPending && (
        <p className="mx-auto mt-6 max-w-2xl rounded-xl bg-amber-300/15 p-4 text-sm">
          Payment is not confirmed yet, so your order has not been sent to the kitchen. Check your
          payment or contact K-Table before placing it again.
        </p>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="min-w-0">
          <div className="sticky top-20 z-10 -mx-4 bg-background/95 px-4 py-3 backdrop-blur md:top-14">
            <label className="relative block md:hidden">
              <span className="sr-only">Menu category</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="min-h-11 w-full appearance-none rounded-xl border border-input bg-card px-4 py-2 pr-10 text-base font-bold"
              >
                {categories.map((section) => (
                  <option key={section.key} value={section.key}>
                    {section.key}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2"
              />
            </label>
            <div className="hidden gap-2 overflow-x-auto md:flex" aria-label="Menu categories">
              {categories.map((section) => (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => setCategory(section.key)}
                  aria-pressed={category === section.key}
                  className={`min-h-11 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold ${
                    category === section.key
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background"
                  }`}
                >
                  {section.key}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-3">
            {items.map((item) => (
              <TakeawayMenuItem
                key={item.id}
                item={item}
                qty={quantities[item.id] ?? 0}
                onQty={(qty) => setQty(item.id, qty)}
              />
            ))}
          </div>
        </div>

        <form
          id="takeaway-order"
          ref={orderRef}
          onSubmit={submit}
          className="scroll-mt-24 rounded-3xl bg-card p-5 shadow-pop lg:sticky lg:top-28"
        >
          <h2 className="flex items-center gap-2 text-2xl">
            <ShoppingBag className="size-5 text-primary" /> Your order
          </h2>
          {cart.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Add dishes from the menu.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {cart.map(({ item, qty }) => (
                <li key={item.id} className="flex justify-between gap-3 text-sm">
                  <span>
                    {qty}× {item.name}
                  </span>
                  <span className="font-bold">{money(priceCents(item.price) * qty)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex justify-between border-t border-border pt-3 font-bold">
            <span>Total</span>
            <span>{money(total)} NZD</span>
          </div>

          <div className="mt-5 grid gap-3">
            <label className="text-sm font-bold">
              Name
              <Input
                required
                maxLength={80}
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="text-sm font-bold">
              Phone
              <Input
                required
                minLength={5}
                maxLength={30}
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </label>
            <label className="text-sm font-bold">
              Email{" "}
              <span className="font-normal text-muted-foreground">(optional, for receipt)</span>
              <Input
                type="email"
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="text-sm font-bold">
              Note for the kitchen{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
              <Textarea
                maxLength={300}
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          </div>

          <fieldset className="mt-5 space-y-2">
            <legend className="text-sm font-bold">Payment</legend>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-input p-3 text-sm">
              <input
                type="radio"
                name="payment"
                value="online"
                checked={payment === "online"}
                onChange={() => setPayment("online")}
              />
              Pay online now
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-input p-3 text-sm">
              <input
                type="radio"
                name="payment"
                value="pickup"
                checked={payment === "pickup"}
                onChange={() => setPayment("pickup")}
              />
              Pay when I pick up
            </label>
          </fieldset>

          <Button
            type="submit"
            variant="pill"
            className="mt-5 h-12 w-full"
            disabled={submitting || cart.length === 0}
          >
            {submitting
              ? "Sending…"
              : payment === "online"
                ? `Pay ${money(total)} online`
                : "Place order · pay at pickup"}
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Pickup from K-Table, 12 Cairngorm Dr, Highland Park.
          </p>
        </form>
      </div>
      {itemCount > 0 && !orderVisible && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-lg lg:hidden">
          <a
            href="#takeaway-order"
            className="flex min-h-12 items-center justify-between gap-3 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
          >
            <span>
              View order ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
            <span>{money(total)}</span>
          </a>
        </div>
      )}
    </section>
  );
}

function TakeawayMenuItem({
  item,
  qty,
  onQty,
}: {
  item: MenuItem;
  qty: number;
  onQty: (qty: number) => void;
}) {
  return (
    <article
      className={`flex gap-3 rounded-2xl bg-card p-3 shadow-pop ${item.soldOut ? "opacity-55" : ""}`}
    >
      {item.image && (
        <img
          src={item.image}
          alt=""
          loading="lazy"
          className="size-16 shrink-0 rounded-xl object-cover sm:size-24"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="font-bold leading-tight">{item.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <span className="text-sm font-bold">{item.price}</span>
          {item.soldOut ? (
            <span className="text-xs font-bold">Sold out</span>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Remove one ${item.name}`}
                disabled={qty <= 0}
                className="grid size-11 place-items-center rounded-full bg-muted disabled:opacity-50"
                onClick={() => onQty(qty - 1)}
              >
                <Minus className="size-4" />
              </button>
              <span className="w-5 text-center text-sm font-bold">{qty}</span>
              <button
                type="button"
                aria-label={`Add one ${item.name}`}
                disabled={qty >= 20}
                className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
                onClick={() => onQty(qty + 1)}
              >
                <Plus className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function TakeawayConfirmation({ confirmation }: { confirmation: Confirmation }) {
  const readyTime = new Date(confirmation.estimatedReadyAt).toLocaleTimeString("en-NZ", {
    timeZone: "Pacific/Auckland",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <section className="mx-auto max-w-2xl px-4 py-16 text-center md:py-24">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600">
        <Check className="size-7" />
      </span>
      <p className="kicker mt-5 text-primary">Order received</p>
      <h1 className="mt-2 text-5xl text-primary">See you soon!</h1>
      <p className="mt-4 text-lg">
        Please come to K-Table in about <b>{confirmation.pickupWaitMinutes} minutes</b>, around{" "}
        <b>{readyTime}</b>.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        This is an estimate based on current kitchen orders. Please allow extra time if the
        restaurant is busy.
      </p>
      <div className="mx-auto mt-6 max-w-sm rounded-2xl bg-card p-5 shadow-pop">
        <p className="text-sm text-muted-foreground">Pickup order</p>
        <p className="mt-1 font-display text-4xl">{confirmation.orderCode}</p>
        <p className="mt-3 text-sm">
          {confirmation.payment === "online"
            ? "Paid online."
            : "Please pay when you collect your order."}
        </p>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        K-Table · 12 Cairngorm Dr, Highland Park, Auckland
      </p>
    </section>
  );
}
