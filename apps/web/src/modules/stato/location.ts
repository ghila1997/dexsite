/** Il punto dei lavori: coordinate e precisione in metri della lettura del telefono (0 = scelto da Google Maps). */
export type Coords = { lat: number; lng: number; accuracy: number };

/** Sotto questa precisione la lettura e' buona: si smette di aspettare. */
export const GOOD_ACCURACY_M = 15;
/** Sopra questa si avvisa: controlla via e numero. */
export const POOR_ACCURACY_M = 50;
/** Quanto si aspetta al massimo una lettura migliore. */
export const LOCATE_TIMEOUT_MS = 15_000;

/** Tra due letture tiene la piu' precisa. */
export function betterFix(current: Coords | null, next: Coords): Coords {
  return !current || next.accuracy < current.accuracy ? next : current;
}

/** Link a Google Maps: le coordinate se ci sono (il punto esatto), altrimenti l'indirizzo scritto. */
export function mapsUrl(place: { address?: string | null; lat?: number | null; lng?: number | null }): string | null {
  if (place.lat != null && place.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat.toFixed(6)},${place.lng.toFixed(6)}`;
  }
  const a = place.address?.trim();
  return a ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}` : null;
}

/** Le coordinate del sopralluogo come stanno nel database. */
export function coordsOf(row: { lat: number | null; lng: number | null; location_accuracy: number | null }): Coords | null {
  return row.lat != null && row.lng != null ? { lat: row.lat, lng: row.lng, accuracy: row.location_accuracy ?? 0 } : null;
}

/** Le colonne del punto esatto: tutte e tre null se non c'e'. */
export function locationColumns(c: Coords | null) {
  return { lat: c?.lat ?? null, lng: c?.lng ?? null, location_accuracy: c ? c.accuracy : null };
}

export type LocateError = "unsupported" | "denied" | "unavailable";

/**
 * Ascolta il GPS fino a `LOCATE_TIMEOUT_MS` e restituisce la lettura migliore; si ferma prima appena scende sotto
 * `GOOD_ACCURACY_M`. `onProgress` riceve ogni miglioramento (per "±35 m" che scende). `cancel()` interrompe.
 */
export function locate(onProgress: (c: Coords) => void): { done: Promise<Coords>; cancel: () => void } {
  let cancel = () => {};
  const done = new Promise<Coords>((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject("unsupported" satisfies LocateError);
    let best: Coords | null = null;
    let finished = false;
    const finish = (ok: boolean, err?: LocateError) => {
      if (finished) return;
      finished = true;
      navigator.geolocation.clearWatch(watch);
      clearTimeout(timer);
      if (ok && best) resolve(best);
      else reject(err ?? "unavailable");
    };
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        const next = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) };
        const prev = best;
        best = betterFix(best, next);
        if (best !== prev) onProgress(best);
        if (best.accuracy <= GOOD_ACCURACY_M) finish(true);
      },
      (e) => {
        // Permesso negato: inutile aspettare. Altri errori: si tiene quello che c'e', se c'e'.
        if (e.code === e.PERMISSION_DENIED) return finish(false, "denied");
        if (!best) return finish(false, "unavailable");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: LOCATE_TIMEOUT_MS },
    );
    const timer = setTimeout(() => finish(!!best, "unavailable"), LOCATE_TIMEOUT_MS);
    cancel = () => finish(false, "unavailable");
  });
  return { done, cancel };
}

/** Chiede al server l'indirizzo di quel punto. */
export async function addressAt(c: Coords): Promise<{ ok: true; address: string | null; precise: boolean } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/geocode", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lat: c.lat, lng: c.lng }),
    });
    if (res.status === 503) return { ok: false, error: "La ricerca dell'indirizzo non è ancora attiva." };
    if (!res.ok) return { ok: false, error: "Impossibile trovare l'indirizzo. Riprova o scrivilo a mano." };
    const body = (await res.json()) as { result: { address: string; precise: boolean } | null };
    return { ok: true, address: body.result?.address ?? null, precise: body.result?.precise ?? false };
  } catch {
    return { ok: false, error: "Impossibile trovare l'indirizzo. Controlla la connessione." };
  }
}
