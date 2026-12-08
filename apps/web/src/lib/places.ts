import { z } from "zod";
import { composeAddress, GeocodeError, hasStreetNumber } from "./geocode";

/**
 * Suggerimenti di indirizzo mentre si scrive (Google Places API "New": Autocomplete + Place Details).
 * Il `session` lega i suggerimenti alla scelta finale: Google li conta come una ricerca sola.
 */
export type Suggestion = { placeId: string; main: string; secondary: string };
export type Place = { address: string; lat: number; lng: number; precise: boolean };

const autocompleteSchema = z.object({
  suggestions: z
    .array(
      z.object({
        placePrediction: z
          .object({
            placeId: z.string(),
            text: z.object({ text: z.string() }),
            structuredFormat: z
              .object({ mainText: z.object({ text: z.string() }), secondaryText: z.object({ text: z.string() }).optional() })
              .optional(),
          })
          .optional(),
      }),
    )
    .default([]),
});

export function parseAutocomplete(raw: unknown): Suggestion[] {
  const parsed = autocompleteSchema.safeParse(raw);
  if (!parsed.success) return [];
  return parsed.data.suggestions.flatMap((s) => {
    const p = s.placePrediction;
    if (!p) return [];
    const main = p.structuredFormat?.mainText.text ?? p.text.text;
    const secondary = (p.structuredFormat?.secondaryText?.text ?? "").replace(/,\s*(Italia|Italy)$/i, "");
    return [{ placeId: p.placeId, main, secondary }];
  });
}

const detailsSchema = z.object({
  formattedAddress: z.string().default(""),
  location: z.object({ latitude: z.number(), longitude: z.number() }),
  addressComponents: z.array(z.object({ longText: z.string(), types: z.array(z.string()) })).default([]),
});

export function parseDetails(raw: unknown): Place | null {
  const parsed = detailsSchema.safeParse(raw);
  if (!parsed.success) return null;
  const parts = parsed.data.addressComponents.map((c) => ({ name: c.longText, types: c.types }));
  const address = composeAddress(parts, parsed.data.formattedAddress).slice(0, 200);
  if (!address) return null;
  return { address, lat: parsed.data.location.latitude, lng: parsed.data.location.longitude, precise: hasStreetNumber(parts) };
}

export async function autocomplete(apiKey: string, input: string, session: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: { "content-type": "application/json", "X-Goog-Api-Key": apiKey },
    body: JSON.stringify({ input, sessionToken: session, languageCode: "it", includedRegionCodes: ["it"] }),
    cache: "no-store",
    signal,
  });
  if (!res.ok) throw new GeocodeError(`autocomplete HTTP ${res.status}`);
  return parseAutocomplete(await res.json());
}

export async function placeDetails(apiKey: string, placeId: string, session: string, signal?: AbortSignal): Promise<Place | null> {
  const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  url.searchParams.set("languageCode", "it");
  url.searchParams.set("sessionToken", session);
  const res = await fetch(url, {
    headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": "formattedAddress,location,addressComponents" },
    cache: "no-store",
    signal,
  });
  if (!res.ok) throw new GeocodeError(`details HTTP ${res.status}`);
  return parseDetails(await res.json());
}
