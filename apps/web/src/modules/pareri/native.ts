/**
 * Componenti nativi dei Pareri nell'app degli store, attraverso il ponte di `lib/native.ts`.
 * Nel sito non ci sono e le funzioni non fanno niente.
 */

import { base64ToBlob, method, platform, plugin, type Listener } from "@/lib/native";

export { platform, type Platform } from "@/lib/native";

/**
 * Finestra ufficiale di Apple o Google per il voto, dentro l'app (plugin `InAppReview`, metodo `requestReview`).
 * Lo store decide se mostrarla davvero: non si sa mai se e' comparsa. Nel sito non fa niente.
 */
export async function requestStoreReview(): Promise<void> {
  const fn = method<[], void>(plugin("InAppReview"), "requestReview");
  if (!fn) return;
  try {
    await fn();
  } catch {
    // il voto e' facoltativo: se non parte, pazienza
  }
}

/**
 * Screenshot fatto con i tasti del telefono, nell'app degli store (plugin `ScreenshotReport`, evento `screenshot`).
 * Il componente nativo manda l'immagine della schermata dell'app (JPEG in base64), presa da lui: niente permesso
 * sulla galleria. Torna la funzione per smettere di ascoltare.
 */
export function onNativeScreenshot(cb: (image: Blob | null) => void): () => void {
  const p = plugin("ScreenshotReport");
  if (platform() === "web" || !p?.addListener) return () => {};
  let listener: Listener | null = null;
  let stopped = false;
  void Promise.resolve(
    p.addListener("screenshot", (data) => {
      const b64 = (data as { image?: unknown } | null)?.image;
      cb(typeof b64 === "string" && b64.length > 0 ? base64ToJpeg(b64) : null);
    }),
  ).then((l) => {
    if (stopped) void l.remove();
    else listener = l;
  });
  return () => {
    stopped = true;
    void listener?.remove();
  };
}

export function base64ToJpeg(b64: string): Blob | null {
  return base64ToBlob(b64, "image/jpeg");
}
