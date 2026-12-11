/**
 * Ponte verso l'app degli store (Capacitor, progetto in `apps/mobile`). Nel sito non c'e' e tutto torna "web".
 * Nessuna dipendenza da Capacitor nel sito: i componenti nativi si raggiungono da `window.Capacitor.Plugins`,
 * che l'app inietta nella pagina.
 */

export type Platform = "web" | "ios" | "android";

export type Listener = { remove: () => Promise<void> | void };
export type NativePlugin = {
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

/** Il componente nativo con quel nome, solo dentro l'app; nel sito null. */
export function plugin(name: string): NativePlugin | null {
  if (platform() === "web") return null;
  return cap()?.Plugins?.[name] ?? null;
}

/** Metodo di un componente nativo, gia' legato al suo oggetto; null se manca. */
export function method<A extends unknown[], R>(p: NativePlugin | null, name: string): ((...args: A) => Promise<R>) | null {
  const fn = p?.[name];
  if (typeof fn !== "function") return null;
  return (...args: A) => Promise.resolve((fn as (...a: A) => R | Promise<R>).apply(p, args));
}

/** Base64 (anche con prefisso `data:...;base64,`) in un Blob del tipo dato; null se non si legge. */
export function base64ToBlob(b64: string, type: string): Blob | null {
  try {
    const bin = atob(b64.replace(/^data:[^;]+;base64,/, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type });
  } catch {
    return null;
  }
}
