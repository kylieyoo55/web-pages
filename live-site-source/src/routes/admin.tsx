import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Stars } from "@/components/site/Reviews";
import { HomepageManager } from "@/components/admin/HomepageManager";
import { MenuManager } from "@/components/admin/MenuManager";
import { LiveOrders } from "@/components/admin/LiveOrders";
import { QrCodes } from "@/components/admin/QrCodes";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { formatTime, menuQuery } from "@/lib/menu";
import {
  DEFAULT_TABLES,
  aucklandDate,
  formatMoney,
  isActive,
  statusLabel,
  type Reservation,
  type Table,
} from "@/lib/booking";
import { cancelBooking } from "@/lib/booking-fns";
import { RESTAURANT_REVIEW_ID, type Review, type ReviewStatus } from "@/lib/reviews";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — K-Table" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function Admin() {
  const { isAdmin, loading } = useAuth();
  if (loading)
    return <section className="py-32 text-center text-muted-foreground">Loading…</section>;
  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-md px-4 py-32 text-center">
        <h1 className="text-5xl text-primary">Admins only</h1>
        <p className="mt-4 text-muted-foreground">
          Sign in with the admin Google account to manage bookings, reviews and the menu.
        </p>
        <Button variant="pill" className="mt-6" asChild>
          <Link to="/auth" search={{ redirect: "/admin" }}>
            Sign in
          </Link>
        </Button>
      </section>
    );
  }
  return (
    <section className="mx-auto max-w-5xl px-4 py-16">
      <h1 className="text-6xl text-primary print:hidden">Admin</h1>
      <Tabs defaultValue="live" className="mt-8 print:mt-0">
        <TabsList className="h-auto flex-wrap print:hidden">
          <TabsTrigger value="live">Live orders</TabsTrigger>
          <TabsTrigger value="reservations">Reservations</TabsTrigger>
          <TabsTrigger value="reviews">Reviews</TabsTrigger>
          <TabsTrigger value="tables">Tables</TabsTrigger>
          <TabsTrigger value="menu">Menu</TabsTrigger>
          <TabsTrigger value="homepage">Homepage</TabsTrigger>
          <TabsTrigger value="qr">QR codes</TabsTrigger>
        </TabsList>
        <TabsContent value="reservations">
          <Reservations />
        </TabsContent>
        <TabsContent value="reviews">
          <Reviews />
        </TabsContent>
        <TabsContent value="tables">
          <Tables />
        </TabsContent>
        <TabsContent value="menu">
          <MenuManager />
        </TabsContent>
        <TabsContent value="homepage">
          <HomepageManager />
        </TabsContent>
        <TabsContent value="live">
          <LiveOrders />
        </TabsContent>
        <TabsContent value="qr">
          <QrCodes />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function Reservations() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [date, setDate] = useState(aucklandDate());
  const list = useQuery({
    queryKey: ["reservations", "admin", date],
    queryFn: async () => {
      const snap = await getDocs(
        query(collection(db(), "reservations"), where("date", "==", date)),
      );
      return snap.docs
        .map((d) => ({ ...(d.data() as Omit<Reservation, "id">), id: d.id }))
        .filter((r) => r.status !== "PendingPayment" || isActive(r))
        .sort((a, b) => a.startMins - b.startMins);
    },
  });

  const cancel = useMutation({
    mutationFn: async ({ r, refund }: { r: Reservation; refund: boolean }) =>
      cancelBooking({ data: { idToken: await user!.getIdToken(), id: r.id, refund } }),
    onSuccess: ({ refunded }) => {
      toast.success(
        refunded ? `Cancelled and refunded ${formatMoney(refunded)}.` : "Cancelled without refund.",
      );
      qc.invalidateQueries({ queryKey: ["reservations"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const live = (list.data ?? []).filter((r) => r.status !== "Cancelled");
  const covers = live.reduce((s, r) => s + r.guests, 0);

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-4">
        <Input
          type="date"
          className="w-48"
          value={date}
          onChange={(e) => setDate(e.target.value || aucklandDate())}
        />
        <p className="text-sm text-muted-foreground">
          {live.length} bookings · {covers} guests
        </p>
      </div>
      <div className="mt-4 space-y-3">
        {list.isLoading && <p className="text-muted-foreground">Loading…</p>}
        {list.data?.length === 0 && (
          <p className="text-muted-foreground">No bookings on this day.</p>
        )}
        {list.data?.map((r) => (
          <div
            key={r.id}
            className={`rounded-2xl bg-card p-4 shadow-pop ${r.status === "Cancelled" ? "opacity-50" : ""}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold">
                  {formatTime(r.startMins)} · {r.tableName} · {r.guests} guests · {r.guestName}
                </p>
                <p className="text-sm text-muted-foreground">
                  Ref {r.refCode} · {r.guestEmail}
                  {r.phone && ` · ${r.phone}`} · {statusLabel(r)}
                </p>
                {r.notes && <p className="mt-1 text-sm">“{r.notes}”</p>}
              </div>
              {r.status !== "Cancelled" && (
                <div className="flex gap-2">
                  {r.status === "Confirmed" && (
                    <Button
                      size="sm"
                      variant="pill"
                      disabled={cancel.isPending}
                      onClick={() =>
                        window.confirm(`Cancel and refund ${formatMoney(r.depositCents)}?`) &&
                        cancel.mutate({ r, refund: true })
                      }
                    >
                      Cancel + refund
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="pillOutline"
                    disabled={cancel.isPending}
                    onClick={() =>
                      window.confirm("Cancel without refund?") &&
                      cancel.mutate({ r, refund: false })
                    }
                  >
                    Cancel, keep deposit
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Reviews() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<ReviewStatus>("pending");
  const { data: menu = [] } = useQuery(menuQuery);
  const dishName = (id: string) =>
    id === RESTAURANT_REVIEW_ID ? "🏠 Restaurant" : (menu.find((m) => m.id === id)?.name ?? id);

  const list = useQuery({
    queryKey: ["reviews", "admin", status],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db(), "reviews"), where("status", "==", status)));
      return snap.docs
        .map((d) => ({ ...(d.data() as Omit<Review, "id">), id: d.id }))
        .sort((a, b) => b.createdAt - a.createdAt);
    },
  });

  const act = useMutation({
    mutationFn: ({ id, to }: { id: string; to: ReviewStatus | "delete" }) =>
      to === "delete"
        ? deleteDoc(doc(db(), "reviews", id))
        : updateDoc(doc(db(), "reviews", id), { status: to }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reviews"] }),
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <div className="mt-6">
      <div className="flex gap-2">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <Button
            key={s}
            size="sm"
            variant={status === s ? "pill" : "pillOutline"}
            onClick={() => setStatus(s)}
          >
            {s}
          </Button>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {list.data?.length === 0 && <p className="text-muted-foreground">Nothing here.</p>}
        {list.data?.map((r) => (
          <div key={r.id} className="rounded-2xl bg-card p-4 shadow-pop">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">
                {dishName(r.dishId)} · {r.userName}
              </p>
              <Stars value={r.rating} />
            </div>
            <p className="mt-1 text-sm">{r.comment}</p>
            <div className="mt-3 flex gap-2">
              {r.status !== "approved" && (
                <Button
                  size="sm"
                  variant="pill"
                  onClick={() => act.mutate({ id: r.id, to: "approved" })}
                >
                  Approve
                </Button>
              )}
              {r.status !== "rejected" && (
                <Button
                  size="sm"
                  variant="pillOutline"
                  onClick={() => act.mutate({ id: r.id, to: "rejected" })}
                >
                  Reject
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  window.confirm("Delete this review?") && act.mutate({ id: r.id, to: "delete" })
                }
              >
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Tables() {
  const qc = useQueryClient();
  const saved = useQuery({
    queryKey: ["tables"],
    queryFn: async (): Promise<{ tables: Table[]; isDefault: boolean }> => {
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
  const [rows, setRows] = useState<Table[]>([]);
  useEffect(() => {
    if (saved.data) setRows(saved.data.tables);
  }, [saved.data]);

  const save = useMutation({
    mutationFn: async () => {
      const batch = writeBatch(db());
      const keep = new Set(rows.map((r) => r.id));
      for (const old of saved.data?.isDefault ? [] : (saved.data?.tables ?? [])) {
        if (!keep.has(old.id)) batch.delete(doc(db(), "tables", old.id));
      }
      rows.forEach(({ id, ...t }, i) => batch.set(doc(db(), "tables", id), { ...t, position: i }));
      await batch.commit();
    },
    onSuccess: () => {
      toast.success("Table layout saved.");
      qc.invalidateQueries({ queryKey: ["tables"] });
      qc.invalidateQueries({ queryKey: ["availability"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const update = (i: number, patch: Partial<Table>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const add = () =>
    setRows((rs) => [
      ...rs,
      {
        id: `t${Date.now().toString(36)}`,
        name: `T${rs.length + 1}`,
        seats: 4,
        position: rs.length,
        active: true,
      },
    ]);

  return (
    <div className="mt-6">
      {saved.data?.isDefault && (
        <p className="mb-4 rounded-xl bg-muted p-3 text-sm">
          These are the starting tables. Edit them and press Save to make this your layout.
        </p>
      )}
      <p className="mb-3 text-sm text-muted-foreground">
        Turning a table off hides it from new bookings; existing bookings stay.
      </p>
      <div className="space-y-2">
        {rows.map((t, i) => (
          <div key={t.id} className="flex items-center gap-3 rounded-xl bg-card p-3 shadow-pop">
            <Input
              className="w-28"
              value={t.name}
              maxLength={20}
              onChange={(e) => update(i, { name: e.target.value })}
            />
            <label className="flex items-center gap-2 text-sm">
              Seats
              <Input
                type="number"
                className="w-20"
                min={1}
                max={20}
                value={t.seats}
                onChange={(e) =>
                  update(i, { seats: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })
                }
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={t.active}
                onChange={(e) => update(i, { active: e.target.checked })}
              />
              Bookable
            </label>
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
            >
              Remove
            </Button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="pillOutline" onClick={add}>
          Add table
        </Button>
        <Button
          variant="pill"
          disabled={save.isPending || rows.length === 0}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Save layout"}
        </Button>
      </div>
    </div>
  );
}
