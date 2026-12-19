import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { doc, setDoc } from "firebase/firestore";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageField } from "@/components/admin/ImageField";
import { useAuth } from "@/lib/auth";
import { db, withTimeout } from "@/lib/firebase";
import { isUploadedImage } from "@/lib/image";
import { DEFAULT_HOME_PHOTOS, HERO_SLOTS, homePhotosQuery, type HomePhotos } from "@/lib/site";
import { deleteImage } from "@/lib/upload-fns";

/** Homepage photos: the four floating hero photos and the reservation-section photo. Saves on every change. */
export function HomepageManager() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const photos = useQuery(homePhotosQuery);

  const save = useMutation({
    mutationFn: async ({ next, replaced }: { next: HomePhotos; replaced: string | null }) => {
      await withTimeout(setDoc(doc(db(), "site", "home"), next));
      if (isUploadedImage(replaced) && user) {
        await deleteImage({ data: { idToken: await user.getIdToken(), url: replaced! } }).catch(
          () => {},
        );
      }
    },
    onSuccess: () => {
      toast.success("Homepage updated.");
      qc.invalidateQueries({ queryKey: ["site"] });
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : "Could not save.";
      toast.error(
        /insufficient permissions|permission-denied/i.test(msg)
          ? "The database refused the change. Publish firestore.rules in Firebase console → Firestore → Rules, then try again."
          : msg,
      );
    },
  });

  if (photos.isLoading || !photos.data)
    return <p className="mt-6 text-muted-foreground">Loading…</p>;
  const cur = photos.data;

  const setHero = (i: number, url: string | null) =>
    save.mutate({
      next: { ...cur, hero: cur.hero.map((h, j) => (j === i ? url : h)) },
      replaced: cur.hero[i] ?? null,
    });

  return (
    <div className="mt-6 space-y-10">
      <section>
        <h3 className="text-xl">Floating photos</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          The four photos around “Korean Food” at the top of the homepage. Square photos look best.
          Hidden on phones.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-5 md:grid-cols-4">
          {HERO_SLOTS.map((slot, i) => (
            <div key={slot}>
              <p className="kicker mb-2 text-muted-foreground">{slot}</p>
              <ImageField
                folder="home"
                aspect="aspect-square"
                label="Photo"
                value={cur.hero[i] ?? null}
                onChange={(url) => setHero(i, url)}
              />
              {!cur.hero[i] && (
                <p className="mt-2 text-xs text-muted-foreground">Empty: nothing shows here.</p>
              )}
              {cur.hero[i] !== DEFAULT_HOME_PHOTOS.hero[i] && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-1"
                  onClick={() => setHero(i, DEFAULT_HOME_PHOTOS.hero[i]!)}
                >
                  <RotateCcw className="size-3.5" /> Original
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-xs">
        <h3 className="text-xl">Reservation photo</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Beside “Reserve now” further down the homepage.
        </p>
        <ImageField
          className="mt-4"
          folder="home"
          aspect="aspect-square"
          value={cur.reservation}
          onChange={(url) =>
            save.mutate({ next: { ...cur, reservation: url }, replaced: cur.reservation })
          }
        />
      </section>

      <p className="text-sm text-muted-foreground">
        Dish photos (category carousel, Chef's picks, menu page) are changed in the <b>Menu</b> tab.
      </p>
    </div>
  );
}
