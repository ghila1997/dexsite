import { z } from "zod";
import { GeocodeError, reverseGeocode } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

/**
 * "Usa la mia posizione": le coordinate del telefono diventano un indirizzo. La chiave di Google resta qui sul
 * server; le coordinate arrivano nel corpo della richiesta, mai nell'indirizzo della pagina. Solo per chi e' entrato.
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
    const result = await reverseGeocode(key, parsed.data.lat, parsed.data.lng, AbortSignal.timeout(8000));
    return Response.json({ result });
  } catch (e) {
    console.error("geocode", e instanceof GeocodeError ? e.message : "fetch");
    return Response.json({ error: "provider" }, { status: 502 });
  }
}
