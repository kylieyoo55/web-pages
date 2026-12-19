// Homepage photos the admin can change (Firestore doc `site/home`).
import { queryOptions } from "@tanstack/react-query";
import { doc, getDoc } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";

export type HomePhotos = {
  /** The four photos floating around the hero title. null = slot hidden. */
  hero: (string | null)[];
  /** The photo beside "Reserve now". null = hidden. */
  reservation: string | null;
};

export const HERO_SLOTS = ["Top left", "Top right", "Bottom left", "Bottom right"] as const;

export const DEFAULT_HOME_PHOTOS: HomePhotos = {
  hero: [
    "https://images.unsplash.com/photo-1553163147-622ab57be1c7?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1583032015879-e5022cb87c3b?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=800&q=80",
  ],
  reservation:
    "https://images.unsplash.com/photo-1498654896293-37aacf113fd9?auto=format&fit=crop&w=500&q=80",
};

export const homePhotosQuery = queryOptions({
  queryKey: ["site", "home"],
  queryFn: async (): Promise<HomePhotos> => {
    if (!isFirebaseConfigured) return DEFAULT_HOME_PHOTOS;
    // If the doc can't be read (e.g. rules not published yet), keep showing the default photos.
    const snap = await getDoc(doc(db(), "site", "home")).catch(() => null);
    if (!snap) return DEFAULT_HOME_PHOTOS;
    const d = snap.data() as Partial<HomePhotos> | undefined;
    return {
      hero: HERO_SLOTS.map((_, i) =>
        d?.hero && i < d.hero.length ? (d.hero[i] ?? null) : DEFAULT_HOME_PHOTOS.hero[i]!,
      ),
      reservation:
        d && "reservation" in d ? (d.reservation ?? null) : DEFAULT_HOME_PHOTOS.reservation,
    };
  },
  staleTime: 60_000,
});
