import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, doc, getDocs, setDoc, writeBatch } from "firebase/firestore";
import { QRCodeSVG } from "qrcode.react";
import { ExternalLink, Printer, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { db, withTimeout } from "@/lib/firebase";
import { newTableKey, tableOrderUrl, tablesQuery } from "@/lib/table-orders";

const errorText = (e: unknown) => {
  const msg = e instanceof Error ? e.message : "Something went wrong.";
  return /insufficient permissions|permission-denied/i.test(msg)
    ? "The database refused. Publish the latest firestore.rules in Firebase console → Firestore → Rules."
    : msg;
};

/** One QR code per table. Each holds a secret key; making a new key stops the old printed QR working. */
export function QrCodes() {
  const { data } = useQuery(tablesQuery);
  const tables = (data?.tables ?? []).filter((t) => t.active);
  const [keys, setKeys] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  useEffect(() => {
    getDocs(collection(db(), "table_keys"))
      .then((s) => setKeys(Object.fromEntries(s.docs.map((d) => [d.id, d.get("key") as string]))))
      .catch((e) => toast.error(errorText(e)));
  }, []);

  const missing = tables.filter((t) => !keys?.[t.id]);

  async function createMissing() {
    setBusy(true);
    try {
      const batch = writeBatch(db());
      const made: Record<string, string> = {};
      for (const t of missing) {
        made[t.id] = newTableKey();
        batch.set(doc(db(), "table_keys", t.id), { key: made[t.id] });
      }
      await withTimeout(batch.commit());
      setKeys((k) => ({ ...k, ...made }));
      toast.success(`Made QR codes for ${missing.length} table${missing.length > 1 ? "s" : ""}.`);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function renew(tableId: string, name: string) {
    if (
      !window.confirm(
        `Make a new QR code for ${name}? The old printed QR for ${name} will stop working.`,
      )
    )
      return;
    try {
      const key = newTableKey();
      await withTimeout(setDoc(doc(db(), "table_keys", tableId), { key }));
      setKeys((k) => ({ ...k, [tableId]: key }));
      toast.success(`New QR code for ${name}. Print and replace it on the table.`);
    } catch (e) {
      toast.error(errorText(e));
    }
  }

  if (!keys) return <p className="mt-6 text-muted-foreground">Loading…</p>;

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="max-w-xl text-sm text-muted-foreground">
          Print these and put one on each table. Guests scan it to see the menu, order, and call for
          water, cutlery or the bill. Orders appear in the <b>Live orders</b> tab.
        </p>
        <div className="flex gap-2">
          {missing.length > 0 && (
            <Button variant="pill" disabled={busy} onClick={createMissing}>
              {busy ? "Making…" : `Make QR codes (${missing.length})`}
            </Button>
          )}
          <Button
            variant="pillOutline"
            disabled={missing.length === tables.length}
            onClick={() => window.print()}
          >
            <Printer className="size-4" /> Print
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 print:mt-0 print:grid-cols-3 print:gap-6">
        {tables.map((t) => {
          const key = keys[t.id];
          const url = key ? tableOrderUrl(origin, t.id, key) : "";
          return (
            <div
              key={t.id}
              className="flex break-inside-avoid flex-col items-center rounded-3xl bg-cream p-5 text-center text-ink shadow-pop print:shadow-none print:ring-1 print:ring-ink/20"
            >
              <p className="font-display text-xl tracking-wide text-primary">K-TABLE</p>
              <p className="font-display text-5xl leading-none">{t.name}</p>
              <div className="mt-3 rounded-xl bg-white p-2">
                {key ? (
                  <QRCodeSVG value={url} size={150} level="M" />
                ) : (
                  <div className="grid size-[150px] place-items-center text-xs text-ink/60">
                    No QR yet
                  </div>
                )}
              </div>
              <p className="mt-3 text-sm font-bold">Scan to order</p>
              <p className="text-[11px] text-ink/70">Water · cutlery · call staff · bill</p>
              {key && (
                <div className="mt-3 flex gap-1 print:hidden">
                  <Button size="sm" variant="ghost" className="text-ink hover:bg-ink/10" asChild>
                    <a href={url} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-3.5" /> Test
                    </a>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-ink hover:bg-ink/10"
                    onClick={() => renew(t.id, t.name)}
                  >
                    <RefreshCw className="size-3.5" /> New code
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
