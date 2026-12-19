import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ImageField } from "@/components/admin/ImageField";
import { DishBadges, SpiceMeter } from "@/components/site/DishBadges";
import { useAuth } from "@/lib/auth";
import { db, withTimeout } from "@/lib/firebase";
import { isUploadedImage } from "@/lib/image";
import {
  DIETARY_TAGS,
  MENU_SECTIONS,
  DISH_BADGES,
  SPICE_LEVELS,
  spiceLevel,
  adminMenuQuery,
  formatPrice,
  priceNumber,
  type MenuItem,
} from "@/lib/menu";
import { deleteImage } from "@/lib/upload-fns";

const errorText = (e: unknown) => {
  const msg = e instanceof Error ? e.message : "Something went wrong.";
  // Firestore says this when firestore.rules (with the admin rules) hasn't been published yet.
  return /insufficient permissions|permission-denied/i.test(msg)
    ? "The database refused the change. Publish firestore.rules in Firebase console → Firestore → Rules, then try again."
    : msg;
};
const DESC_MAX = 300;

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "item";

type Draft = Omit<MenuItem, "price"> & { price: string; isNew: boolean };

const blankDraft = (category: string): Draft => ({
  id: "",
  position: 0,
  category,
  name: "",
  price: "",
  spice: "Not spicy",
  dietary: [],
  image: "",
  description: "",
  soldOut: false,
  featured: false,
  newDish: true,
  popular: false,
  isNew: true,
});

export function MenuManager() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const menu = useQuery(adminMenuQuery);
  const items = useMemo(() => menu.data?.items ?? [], [menu.data]);
  const saved = menu.data?.saved ?? false;

  const [cat, setCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  // Photos uploaded while editing but not saved yet; removed again if the edit is cancelled.
  const [pendingUploads, setPendingUploads] = useState<string[]>([]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["menu"] });
  const removeBlob = async (url: string | null | undefined) => {
    if (!isUploadedImage(url) || !user) return;
    await deleteImage({ data: { idToken: await user.getIdToken(), url: url! } }).catch(() => {});
  };

  const importStarter = useMutation({
    mutationFn: async () => {
      const batch = writeBatch(db());
      items.forEach(({ id, ...rest }, i) =>
        batch.set(doc(db(), "menu_items", id), { ...rest, position: i }),
      );
      await withTimeout(batch.commit());
    },
    onSuccess: () => {
      toast.success("Menu saved. You can now edit every dish.");
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  /** The first edit saves the starter menu to the database automatically. */
  const ensureSaved = async () => {
    if (saved) return true;
    try {
      await importStarter.mutateAsync();
      return true;
    } catch {
      return false;
    }
  };
  const openEdit = async (m: MenuItem) => {
    if (await ensureSaved()) setDraft({ ...m, price: priceNumber(m.price), isNew: false });
  };

  const patch = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<MenuItem> }) =>
      withTimeout(updateDoc(doc(db(), "menu_items", id), data)),
    onMutate: async ({ id, data }) => {
      // Update the list immediately; the server confirms in the background.
      await qc.cancelQueries({ queryKey: adminMenuQuery.queryKey });
      qc.setQueryData(adminMenuQuery.queryKey, (old) =>
        old ? { ...old, items: old.items.map((m) => (m.id === id ? { ...m, ...data } : m)) } : old,
      );
    },
    onError: (e) => {
      toast.error(errorText(e));
      refresh();
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["menu"], exact: true }),
  });

  const move = useMutation({
    mutationFn: async ({ item, dir }: { item: MenuItem; dir: -1 | 1 }) => {
      const sameCat = items.filter((m) => m.category === item.category);
      const i = sameCat.findIndex((m) => m.id === item.id);
      const other = sameCat[i + dir];
      if (!other) return;
      const batch = writeBatch(db());
      batch.update(doc(db(), "menu_items", item.id), { position: other.position });
      batch.update(doc(db(), "menu_items", other.id), { position: item.position });
      await withTimeout(batch.commit());
    },
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e)),
  });

  const remove = useMutation({
    mutationFn: async (item: MenuItem) => {
      await withTimeout(deleteDoc(doc(db(), "menu_items", item.id)));
      await removeBlob(item.image);
    },
    onSuccess: (_, item) => {
      toast.success(`Deleted “${item.name}”.`);
      setDraft(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const { isNew, ...rest } = d;
      const id = isNew ? `${slug(d.name)}-${Date.now().toString(36).slice(-4)}` : d.id;
      const position = isNew ? Math.max(-1, ...items.map((m) => m.position)) + 1 : d.position;
      const item: Omit<MenuItem, "id"> = {
        position,
        category: rest.category,
        name: rest.name.trim(),
        price: formatPrice(rest.price),
        spice: rest.spice,
        dietary: rest.dietary,
        image: rest.image,
        description: rest.description.trim(),
        soldOut: rest.soldOut,
        featured: !!rest.featured,
        newDish: !!rest.newDish,
        popular: !!rest.popular,
      };
      await withTimeout(setDoc(doc(db(), "menu_items", id), item));
      const before = items.find((m) => m.id === d.id);
      if (before && before.image !== d.image) await removeBlob(before.image);
    },
    onSuccess: (_, d) => {
      toast.success(d.isNew ? `Added “${d.name}”.` : "Changes saved.");
      // Photos tried and then replaced during this edit are no longer used.
      pendingUploads.filter((u) => u !== d.image).forEach((u) => removeBlob(u));
      setPendingUploads([]);
      setDraft(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const closeEditor = () => {
    // Clean up photos uploaded during an edit that wasn't saved.
    pendingUploads.forEach((u) => removeBlob(u));
    setPendingUploads([]);
    setDraft(null);
  };

  const q = search.trim().toLowerCase();
  const visible = items.filter(
    (m) =>
      (cat === "all" || m.category === cat) &&
      (!q || m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)),
  );
  const featuredCount = items.filter((m) => m.featured).length;

  if (menu.isLoading) return <p className="mt-6 text-muted-foreground">Loading menu…</p>;
  if (menu.isError) return <p className="mt-6 text-destructive">{errorText(menu.error)}</p>;

  return (
    <div className="mt-6">
      {!saved && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-primary/40 bg-primary/10 p-4">
          <p className="text-sm">
            <b>This is the starter menu.</b> Save it to your database once, then you can edit, add
            and delete dishes.
          </p>
          <Button
            variant="pill"
            disabled={importStarter.isPending}
            onClick={() => importStarter.mutate()}
          >
            {importStarter.isPending ? "Saving…" : "Start editing this menu"}
          </Button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search dishes…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button
          variant="pill"
          disabled={importStarter.isPending}
          onClick={async () =>
            (await ensureSaved()) &&
            setDraft(blankDraft(cat === "all" ? MENU_SECTIONS[0]!.key : cat))
          }
        >
          <Plus className="size-4" /> Add dish
        </Button>
      </div>

      {/* Category chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        {[{ key: "all", title: "All" }, ...MENU_SECTIONS].map((s) => {
          const n =
            s.key === "all" ? items.length : items.filter((m) => m.category === s.key).length;
          return (
            <button
              key={s.key}
              onClick={() => setCat(s.key)}
              className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                cat === s.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input hover:border-primary"
              }`}
            >
              {s.key === "all" ? "All" : s.key} <span className="opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Tip: toggle <b>Available</b> to mark a dish sold out for today. Dishes with the{" "}
        <b>Chef's pick</b> badge appear in Chef's picks on the homepage ({featuredCount} chosen, 2
        shown).
      </p>

      {/* Dish list, grouped by category */}
      <div className="mt-4 space-y-8">
        {MENU_SECTIONS.filter((s) => cat === "all" || s.key === cat).map((s) => {
          const rows = visible.filter((m) => m.category === s.key);
          const all = items.filter((m) => m.category === s.key);
          // While searching, hide categories with no matches; otherwise show every category,
          // so an empty one (e.g. a new "Coffee") can get its first dish.
          if (!rows.length && (q || all.length)) return null;
          const addHere = async () => (await ensureSaved()) && setDraft(blankDraft(s.key));
          return (
            <div key={s.key}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-xl">
                  <span className="kicker mr-2 text-primary">{s.num}</span>
                  {s.key}
                </h3>
                {rows.length > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={importStarter.isPending}
                    onClick={addHere}
                  >
                    <Plus className="size-4" /> Add to {s.key}
                  </Button>
                )}
              </div>
              {rows.length === 0 && (
                <button
                  onClick={addHere}
                  disabled={importStarter.isPending}
                  className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-input p-8 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  <Plus className="size-6" />
                  <span>
                    No dishes in <b className="text-foreground">{s.key}</b> yet. Click to add the
                    first one.
                  </span>
                </button>
              )}
              <div className="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-pop empty:hidden">
                {rows.map((m) => {
                  const idx = all.findIndex((x) => x.id === m.id);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center gap-3 p-3 ${m.soldOut ? "opacity-60" : ""}`}
                    >
                      {saved && !q && (
                        <div className="flex flex-col">
                          <button
                            aria-label="Move up"
                            disabled={idx === 0 || move.isPending}
                            onClick={() => move.mutate({ item: m, dir: -1 })}
                            className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-20"
                          >
                            <ArrowUp className="size-4" />
                          </button>
                          <button
                            aria-label="Move down"
                            disabled={idx === all.length - 1 || move.isPending}
                            onClick={() => move.mutate({ item: m, dir: 1 })}
                            className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-20"
                          >
                            <ArrowDown className="size-4" />
                          </button>
                        </div>
                      )}
                      <button
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        disabled={importStarter.isPending}
                        onClick={() => openEdit(m)}
                      >
                        {m.image ? (
                          <img
                            src={m.image}
                            alt=""
                            className="size-14 shrink-0 rounded-xl object-cover"
                          />
                        ) : (
                          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-muted text-[10px] text-muted-foreground">
                            No photo
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-1.5 font-bold">
                            <span className="truncate">{m.name}</span>
                            <DishBadges dish={m} size="xs" />
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {m.description}
                          </span>
                          <span className="mt-1 flex flex-wrap gap-1">
                            <Tag>
                              <SpiceMeter spice={m.spice} />
                            </Tag>
                            {m.dietary.map((t) => (
                              <Tag key={t}>{t}</Tag>
                            ))}
                            {m.soldOut && <Tag tone="red">Sold out</Tag>}
                          </span>
                        </span>
                      </button>
                      <span className="hidden w-20 shrink-0 text-right font-bold sm:block">
                        {m.price.replace(" NZD", "")}
                      </span>
                      <label className="flex shrink-0 flex-col items-center gap-1 text-[10px] text-muted-foreground">
                        <Switch
                          checked={!m.soldOut}
                          disabled={importStarter.isPending}
                          onCheckedChange={async (on) =>
                            (await ensureSaved()) &&
                            patch.mutate({ id: m.id, data: { soldOut: !on } })
                          }
                        />
                        {m.soldOut ? "Sold out" : "Available"}
                      </label>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit ${m.name}`}
                        disabled={importStarter.isPending}
                        onClick={() => openEdit(m)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {q && visible.length === 0 && <p className="text-muted-foreground">No dishes match.</p>}
      </div>

      {/* Editor */}
      <Sheet open={!!draft} onOpenChange={(open) => !open && closeEditor()}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {draft && (
            <form
              className="flex min-h-full flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.name.trim()) toast.error("Please enter a dish name.");
                else if (!draft.price.trim() || Number.isNaN(Number(draft.price)))
                  toast.error("Please enter a price, e.g. 18.50");
                else save.mutate(draft);
              }}
            >
              <SheetHeader>
                <SheetTitle>{draft.isNew ? "Add dish" : `Edit ${draft.name || "dish"}`}</SheetTitle>
                <SheetDescription>
                  Changes show on the website as soon as you save.
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 flex-1 space-y-5">
                <ImageField
                  folder="menu"
                  value={draft.image || null}
                  onChange={(url) => {
                    if (url) setPendingUploads((p) => [...p, url]);
                    setDraft({ ...draft, image: url ?? "" });
                  }}
                />

                <Field label="Dish name" htmlFor="name">
                  <Input
                    id="name"
                    value={draft.name}
                    maxLength={60}
                    placeholder="e.g. Beef Bulgogi"
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Category" htmlFor="category">
                    <select
                      id="category"
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                    >
                      {MENU_SECTIONS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.key}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Price (NZD)" htmlFor="price">
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                        $
                      </span>
                      <Input
                        id="price"
                        inputMode="decimal"
                        className="pl-7"
                        placeholder="18.50"
                        value={draft.price}
                        onChange={(e) =>
                          setDraft({ ...draft, price: e.target.value.replace(/[^\d.]/g, "") })
                        }
                      />
                    </div>
                  </Field>
                </div>

                <Field
                  label="Description"
                  htmlFor="desc"
                  hint={`${draft.description.length}/${DESC_MAX}`}
                >
                  <Textarea
                    id="desc"
                    rows={4}
                    maxLength={DESC_MAX}
                    placeholder="What's in it, how it's cooked, what it's served with…"
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                </Field>

                <div>
                  <Label>Spice level</Label>
                  <div
                    className="mt-2 grid grid-cols-4 gap-2"
                    role="radiogroup"
                    aria-label="Spice level"
                  >
                    {SPICE_LEVELS.map((level) => {
                      const on = draft.spice === level;
                      return (
                        <button
                          type="button"
                          role="radio"
                          aria-checked={on}
                          key={level}
                          onClick={() => setDraft({ ...draft, spice: level })}
                          className={`flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2 text-xs font-bold transition-colors ${
                            on
                              ? "border-primary bg-primary/15"
                              : "border-input hover:border-primary"
                          }`}
                        >
                          <SpiceMeter spice={level} showLabel={false} />
                          {level === "Not spicy" && (
                            <span className="h-3.5 text-[10px] opacity-60">—</span>
                          )}
                          {level}
                        </button>
                      );
                    })}
                  </div>
                  {spiceLevel(draft.spice) < 0 && draft.spice && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Currently “{draft.spice}”. Pick a level to replace it.
                    </p>
                  )}
                </div>

                <div>
                  <Label>Dietary</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {DIETARY_TAGS.map((t) => {
                      const on = draft.dietary.includes(t.key);
                      return (
                        <button
                          type="button"
                          key={t.key}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              dietary: on
                                ? draft.dietary.filter((x) => x !== t.key)
                                : [...draft.dietary, t.key],
                            })
                          }
                          className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                            on
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input hover:border-primary"
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl bg-muted/40 p-4">
                  <ToggleRow
                    label="Available today"
                    hint="Turn off to show “Sold out” on the menu."
                    checked={!draft.soldOut}
                    onChange={(on) => setDraft({ ...draft, soldOut: !on })}
                  />
                </div>

                <div>
                  <Label>Badges</Label>
                  <p className="text-xs text-muted-foreground">
                    Shown on the dish on the menu and homepage.
                  </p>
                  <div className="mt-3 space-y-3 rounded-2xl bg-muted/40 p-4">
                    {DISH_BADGES.map((b) => (
                      <ToggleRow
                        key={b.key}
                        label={<DishBadges dish={{ [b.key]: true }} />}
                        hint={b.hint}
                        checked={!!draft[b.key]}
                        onChange={(on) => setDraft({ ...draft, [b.key]: on })}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <SheetFooter className="mt-8 flex-row items-center gap-2 sm:justify-between">
                {!draft.isNew ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive"
                    disabled={remove.isPending}
                    onClick={() => {
                      const item = items.find((m) => m.id === draft.id);
                      if (
                        item &&
                        window.confirm(`Delete “${item.name}” from the menu? This can't be undone.`)
                      )
                        remove.mutate(item);
                    }}
                  >
                    <Trash2 className="size-4" /> Delete
                  </Button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="pillOutline" onClick={closeEditor}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="pill" disabled={save.isPending}>
                    {save.isPending ? "Saving…" : draft.isNew ? "Add dish" : "Save"}
                  </Button>
                </div>
              </SheetFooter>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <Label htmlFor={htmlFor}>{label}</Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: React.ReactNode;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span>
        <span className="block text-sm font-bold">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone?: "red" }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
        tone === "red"
          ? "bg-destructive text-destructive-foreground"
          : "bg-muted text-muted-foreground"
      }`}
    >
      {children}
    </span>
  );
}
