import { useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { compressImage } from "@/lib/image";
import { uploadImage } from "@/lib/upload-fns";

type Props = {
  value: string | null;
  /** Called with the new photo URL after upload, or null when removed. */
  onChange: (url: string | null) => void;
  folder: "menu" | "home";
  aspect?: string;
  label?: string;
  className?: string;
  /** Hide the Remove button (e.g. when a photo is required). */
  required?: boolean;
};

/** Click or drop a photo to upload it; shows a preview with Replace / Remove. */
export function ImageField({
  value,
  onChange,
  folder,
  aspect = "aspect-[4/3]",
  label = "Photo",
  className = "",
  required,
}: Props) {
  const { user } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  async function upload(file: File | undefined) {
    if (!file || !user) return;
    setBusy(true);
    try {
      const small = await compressImage(file);
      const form = new FormData();
      form.set("idToken", await user.getIdToken());
      form.set("folder", folder);
      form.set("file", small, "photo.webp");
      const { url } = await uploadImage({ data: form });
      onChange(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className={className}>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => upload(e.target.files?.[0])}
      />
      <div
        role="button"
        tabIndex={0}
        aria-label={value ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
        onClick={() => !busy && input.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          upload(e.dataTransfer.files?.[0]);
        }}
        className={`group relative w-full cursor-pointer overflow-hidden rounded-2xl border-2 ${
          over
            ? "border-primary bg-primary/10"
            : value
              ? "border-transparent"
              : "border-dashed border-input hover:border-primary"
        } ${aspect}`}
      >
        {value ? (
          <>
            <img src={value} alt="" className="size-full object-cover" />
            <span className="absolute inset-0 grid place-items-center bg-black/50 text-sm font-bold opacity-0 transition-opacity group-hover:opacity-100">
              Click or drop to replace
            </span>
          </>
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
            <ImagePlus className="size-7" />
            <span>
              <b className="text-foreground">Upload {label.toLowerCase()}</b>
              <br />
              Click or drag a photo here
            </span>
          </span>
        )}
        {busy && (
          <span className="absolute inset-0 grid place-items-center bg-black/60">
            <Loader2 className="size-7 animate-spin" />
          </span>
        )}
      </div>
      {value && (
        <div className="mt-2 flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="pillOutline"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <RefreshCw className="size-3.5" /> Replace
          </Button>
          {!required && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => onChange(null)}
            >
              <Trash2 className="size-3.5" /> Remove
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
