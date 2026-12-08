import { z } from "zod";
import { GeocodeError } from "@/lib/geocode";
import { autocomplete, placeDetails } from "@/lib/places";
import { createClient } from "@/lib/supabase/server";

const session = z.string().min(8).max(64);
const bodySchema = z.union([
  z.object({ input: z.string().trim().min(3).max(200), session }),
  z.object({ placeId: z.string().min(1).max(300), session }),
]);

/**
 * Suggerimenti di indirizzo mentre si scrive ({input}) e la scelta di uno ({placeId}: indirizzo + punto esatto).
 * La chiave di Google resta sul server; solo per chi e' entrato. Il testo arriva nel corpo, mai nell'indirizzo.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });

  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return Response.json({ error: "config" }, { status: 503 });

  try {
    const signal = AbortSignal.timeout(8000);
    if ("input" in parsed.data) return Response.json({ suggestions: await autocomplete(key, parsed.data.input, parsed.data.session, signal) });
    return Response.json({ place: await placeDetails(key, parsed.data.placeId, parsed.data.session, signal) });
  } catch (e) {
    console.error("places", e instanceof GeocodeError ? e.message : "fetch");
    return Response.json({ error: "provider" }, { status: 502 });
  }
}
