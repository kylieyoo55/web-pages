import { queryOptions } from "@tanstack/react-query";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { MENU_SEED, type MenuItem } from "@/lib/menu-seed";

export type { MenuItem };

export const MENU_SECTIONS = [
  { key: "Starters & Sides", num: "01", title: "Starters & Sides" },
  { key: "Korean Fried Chicken", num: "02", title: "Korean Fried Chicken" },
  { key: "Mains & Rice Bowls", num: "03", title: "Mains & Rice Bowls" },
  { key: "Soups & Stews", num: "04", title: "Soups & Stews" },
  { key: "Lunch Combo", num: "05", title: "Lunch Combo (11:30 – 2:30)" },
  { key: "Drinks", num: "06", title: "Drinks" },
  { key: "Coffee", num: "07", title: "Coffee" },
  {
    key: "Alcohol & Cocktails",
    num: "08",
    title: "Alcohol & Cocktails",
    note: "18+ only · ID may be requested",
  },
];

export const menuQuery = queryOptions({
  queryKey: ["menu"],
  queryFn: async (): Promise<MenuItem[]> => {
    // Until Firebase is set up (or the menu is seeded), show the built-in menu.
    if (!isFirebaseConfigured) return MENU_SEED;
    const snap = await getDocs(query(collection(db(), "menu_items"), orderBy("position")));
    if (snap.empty) return MENU_SEED;
    return snap.docs.map((d) => ({ ...(d.data() as Omit<MenuItem, "id">), id: d.id }));
  },
});

/** For the admin: the saved menu, or the starter menu with `saved: false` if nothing is saved yet. */
export const adminMenuQuery = queryOptions({
  queryKey: ["menu", "admin"],
  queryFn: async (): Promise<{ items: MenuItem[]; saved: boolean }> => {
    const snap = await getDocs(query(collection(db(), "menu_items"), orderBy("position")));
    if (snap.empty) return { items: MENU_SEED, saved: false };
    return {
      items: snap.docs.map((d) => ({ ...(d.data() as Omit<MenuItem, "id">), id: d.id })),
      saved: true,
    };
  },
});

/** Spice levels, index = number of chillies shown. */
export const SPICE_LEVELS = ["Not spicy", "Mild", "Medium", "Spicy"];
/** 0–3, or -1 for older free-text values like "Mild / Spicy on side". */
export const spiceLevel = (spice: string) => SPICE_LEVELS.indexOf(spice);

export const DISH_BADGES = [
  { key: "featured", label: "Chef's pick", hint: "Also featured on the homepage." },
  { key: "newDish", label: "New", hint: "Recently added to the menu." },
  { key: "popular", label: "Popular", hint: "A best seller." },
] as const;
export const DIETARY_TAGS = [
  { key: "V", label: "Vegetarian" },
  { key: "VG", label: "Vegan" },
  { key: "GF", label: "Gluten-free" },
  { key: "DF", label: "Dairy-free" },
  { key: "N", label: "Contains nuts" },
];

export { priceNumber } from "@/lib/prices";
export const formatPrice = (n: string) => (n.trim() ? `$${n.trim()} NZD` : "");

export const formatTime = (m: number) => {
  const h = Math.floor(m / 60),
    mm = m % 60;
  return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
