import { z } from "zod";

/**
 * Da coordinate a indirizzo. Il provider (oggi Google Geocoding API) sta solo qui: cambiarlo non tocca il resto.
 * `precise`: il civico e' quello vero (Google: ROOFTOP), non stimato lungo la via.
 */
export type ReverseResult = { address: string; precise: boolean };

const componentSchema = z.object({ long_name: z.string(), short_name: z.string(), types: z.array(z.string()) });
const responseSchema = z.object({
  status: z.string(),
  results: z
    .array(
      z.object({
        formatted_address: z.string(),
        address_components: z.array(componentSchema),
        geometry: z.object({ location_type: z.string() }),
        types: z.array(z.string()),
      }),
    )
    .default([]),
});

type GoogleResult = z.infer<typeof responseSchema>["results"][number];

/** Un pezzo di indirizzo, uguale per le due API di Google (Geocoding e Places). */
export type AddressPart = { name: string; types: string[] };

function pick(parts: AddressPart[], type: string): string | null {
  return parts.find((c) => c.types.includes(type))?.name ?? null;
}

/** "Via Roma 1, Seriate": via e civico, poi il comune; senza CAP, provincia e "Italia". */
export function composeAddress(parts: AddressPart[], formatted: string): string {
  const route = pick(parts, "route");
  const number = pick(parts, "street_number");
  const town = pick(parts, "locality") ?? pick(parts, "administrative_area_level_3") ?? pick(parts, "postal_town");
  if (route) return [number ? `${route} ${number}` : route, town].filter(Boolean).join(", ");
  return formatted.replace(/,\s*(Italia|Italy)$/i, "").trim();
}

/** Ha il numero civico? */
export function hasStreetNumber(parts: AddressPart[]): boolean {
  return !!pick(parts, "street_number");
}

function partsOf(r: GoogleResult): AddressPart[] {
  return r.address_components.map((c) => ({ name: c.long_name, types: c.types }));
}

export function shortAddress(r: GoogleResult): string {
  return composeAddress(partsOf(r), r.formatted_address);
}

/** La risposta di Google: il primo risultato con una via, altrimenti il primo. Null se non c'e' niente. */
export function parseGoogleReverse(raw: unknown): ReverseResult | null {
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success || parsed.data.status !== "OK" || parsed.data.results.length === 0) return null;
  const results = parsed.data.results;
  const best = results.find((r) => r.address_components.some((c) => c.types.includes("route"))) ?? results[0];
  const address = shortAddress(best).slice(0, 200);
  if (!address) return null;
  return { address, precise: best.geometry.location_type === "ROOFTOP" && hasStreetNumber(partsOf(best)) };
}

export class GeocodeError extends Error {}

export async function reverseGeocode(apiKey: string, lat: number, lng: number, signal?: AbortSignal): Promise<ReverseResult | null> {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${lat.toFixed(7)},${lng.toFixed(7)}`);
  url.searchParams.set("language", "it");
  url.searchParams.set("key", apiKey);
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new GeocodeError(`HTTP ${res.status}`);
  const body: unknown = await res.json();
  const status = (body as { status?: string })?.status;
  // ZERO_RESULTS = nessun indirizzo in quel punto (in mezzo a un campo): non e' un errore.
  if (status && status !== "OK" && status !== "ZERO_RESULTS") throw new GeocodeError(status);
  return parseGoogleReverse(body);
}
