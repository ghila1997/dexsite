import { MAX_SIDE } from "./types";

/** Misure dentro il lato massimo, proporzioni uguali; una foto piccola resta com'e'. */
export function fitWithin(width: number, height: number, max = MAX_SIDE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= max || long === 0) return { width, height };
  const k = max / long;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // Il verso della foto (EXIF) lo applica il browser.
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * Riduce la foto sul telefono prima dell'invio: lato lungo 1600 px, JPEG. Una foto da 4-5 MB diventa circa 300 KB.
 * Lancia se il formato non si legge (es. HEIC su un browser che non lo apre).
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const image = await decode(file);
  const w = "naturalWidth" in image ? image.naturalWidth : image.width;
  const h = "naturalHeight" in image ? image.naturalHeight : image.height;
  const size = fitWithin(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(image, 0, 0, size.width, size.height);
  if ("close" in image) image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!blob) throw new Error("jpeg");
  return blob;
}
