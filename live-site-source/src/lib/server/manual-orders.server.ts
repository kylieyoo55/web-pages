import { FieldValue } from "firebase-admin/firestore";
import { aucklandDate } from "@/lib/booking";
import { MENU_SEED, type MenuItem } from "@/lib/menu-seed";
import type { OrderLine } from "@/lib/prices";
import { adminDb, loadTables, type Caller } from "./services.server";

export type ManualOrderItem = { id: string; qty: number };

export async function createManualOrder(
  caller: Caller,
  input: { tableId: string; items: ManualOrderItem[]; note: string },
) {
  if (!caller.isAdmin) throw new Error("Only an administrator can create a manual order.");
  if (!input.items.length || input.items.length > 50)
    throw new Error("Add at least one menu item.");
  if (new Set(input.items.map((item) => item.id)).size !== input.items.length)
    throw new Error("Each menu item can only be added once.");
  if (input.items.some((item) => !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 20))
    throw new Error("Item quantities must be between 1 and 20.");

  const db = adminDb();
  const table = (await loadTables(db)).find((candidate) => candidate.id === input.tableId);
  if (!table) throw new Error("That table is not available.");

  const menuSnapshot = await db.collection("menu_items").get();
  const menu: MenuItem[] = menuSnapshot.empty
    ? MENU_SEED
    : menuSnapshot.docs.map((doc) => ({
        ...(doc.data() as Omit<MenuItem, "id">),
        id: doc.id,
      }));
  const lines: OrderLine[] = input.items.map(({ id, qty }) => {
    const item = menu.find((entry) => entry.id === id);
    if (!item) throw new Error("A selected menu item is no longer available.");
    if (item.soldOut) throw new Error(`${item.name} is sold out.`);
    return { id: item.id, name: item.name, price: item.price, qty };
  });

  const ref = await db.collection("orders").add({
    tableId: table.id,
    tableName: table.name,
    items: lines,
    note: input.note.trim().slice(0, 300),
    status: "new",
    day: aucklandDate(),
    createdAt: FieldValue.serverTimestamp(),
    staffEntered: true,
  });
  return { orderId: ref.id, tableName: table.name };
}
