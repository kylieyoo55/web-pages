// Admin photo uploads, stored in Vercel Blob (public CDN URLs).
// The browser compresses the photo first (src/lib/image.ts); the server checks the caller is an admin.
import { createServerFn } from "@tanstack/react-start";
import { del, put } from "@vercel/blob";
import { z } from "zod";
import { isUploadedImage } from "@/lib/image";
import { verifyCaller } from "@/lib/server/services.server";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel functions accept up to 4.5 MB per request
const FOLDERS = ["menu", "home"] as const;

async function requireAdmin(idToken: string) {
  const caller = await verifyCaller(idToken);
  if (!caller.isAdmin) throw new Error("Only admins can change photos.");
}

export const uploadImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Expected form data.");
    return d;
  })
  .handler(async ({ data }) => {
    const idToken = data.get("idToken");
    const file = data.get("file");
    const folder = data.get("folder");
    if (typeof idToken !== "string" || !(file instanceof Blob)) throw new Error("Missing photo.");
    await requireAdmin(idToken);
    if (!file.type.startsWith("image/")) throw new Error("Please upload an image.");
    if (file.size > MAX_BYTES) throw new Error("That photo is too large (max 4 MB).");
    const dir = FOLDERS.includes(folder as (typeof FOLDERS)[number]) ? folder : "menu";
    const ext = file.type === "image/webp" ? "webp" : file.type === "image/png" ? "png" : "jpg";
    const blob = await put(`${dir}/photo.${ext}`, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    });
    return { url: blob.url };
  });

export const deleteImage = createServerFn({ method: "POST" })
  .inputValidator(z.object({ idToken: z.string().min(1), url: z.string().url() }))
  .handler(async ({ data }) => {
    await requireAdmin(data.idToken);
    // Only delete our own uploads; the starter photos live on other sites.
    if (isUploadedImage(data.url)) await del(data.url);
    return { ok: true };
  });
