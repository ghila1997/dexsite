/**
 * Ponte verso l'app degli store (Capacitor). Nel sito non c'e' e tutto torna "web" / non fa niente.
 * Nessuna dipendenza da Capacitor nel sito: i componenti nativi si raggiungono da `window.Capacitor.Plugins`.
 */

export type Platform = "web" | "ios" | "android";

type Listener = { remove: () => Promise<void> | void };
type NativePlugin = {
  addListener?: (event: string, cb: (data: unknown) => void) => Promise<Listener> | Listener;
  [method: string]: unknown;
};
type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, NativePlugin | undefined>;
};

function cap(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  return ((window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor ?? null) as CapacitorGlobal | null;
}

export function platform(): Platform {
  const c = cap();
  if (!c?.isNativePlatform?.()) return "web";
  const p = c.getPlatform?.();
  return p === "ios" || p === "android" ? p : "web";
}

function plugin(name: string): NativePlugin | null {
  return cap()?.Plugins?.[name] ?? null;
}

/**
 * Finestra ufficiale di Apple o Google per il voto, dentro l'app (plugin `InAppReview`, metodo `requestReview`).
 * Lo store decide se mostrarla davvero: non si sa mai se e' comparsa. Nel sito non fa niente.
 */
export async function requestStoreReview(): Promise<void> {
  const p = plugin("InAppReview");
  const fn = p?.requestReview;
  if (platform() === "web" || typeof fn !== "function") return;
  try {
    await (fn as () => Promise<void>).call(p);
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
  try {
    const bin = atob(b64.replace(/^data:image\/\w+;base64,/, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: "image/jpeg" });
  } catch {
    return null;
  }
}
