// Shrinks a photo in the browser before upload: phone photos are often 5–10 MB,
// which is slow to load and over the server's upload limit.
export async function compressImage(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith("image/"))
    throw new Error("Please choose an image file (JPG, PNG, WebP or HEIC).");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image format can't be read by the browser. Try a JPG or PNG.");
  });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", quality));
  if (!blob) throw new Error("Could not process this image.");
  return blob;
}

/** True for photos uploaded through the admin (stored in Vercel Blob), which we may delete. */
export const isUploadedImage = (url: string | null | undefined) =>
  !!url && /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//i.test(url);
