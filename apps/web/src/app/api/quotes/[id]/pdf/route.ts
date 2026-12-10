import { after } from "next/server";
import { z } from "zod";
import { getServerEnv } from "@/lib/env-server";
import { createClient } from "@/lib/supabase/server";
import { loadAccess } from "@/modules/abbonamento/server";
import { pdfResponse } from "@/modules/invio/http";
import { renderQuotePdf } from "@/modules/invio/pdf";
import { loadLogo, loadQuoteForPdf, reserveNumber } from "@/modules/invio/server";
import { titleIfMissing } from "@/modules/stato/title-job";

// Le rotte girano gia' su Node (Buffer, zlib per il PDF): con cacheComponents "runtime" non si dichiara.
export const maxDuration = 30;
const TITLE_WAIT_MS = 10_000;

async function start(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return { error: Response.json({ error: "bad_id" }, { status: 400 }) };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };
  return { id, supabase };
}

/** Guardare il PDF senza inviarlo: com'e' adesso, oppure `?quale=inviato` quello partito all'ultimo invio. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const s = await start(context);
  if ("error" in s) return s.error;
  const loaded = await loadQuoteForPdf(s.supabase, s.id, new Date());
  if (!loaded) return Response.json({ error: "not_found" }, { status: 404 });
  const wantSent = new URL(request.url).searchParams.get("quale") === "inviato";
  const data = wantSent ? loaded.sent : loaded.current;
  if (!data) return Response.json({ error: "not_sent" }, { status: 404 });
  return pdfResponse(await renderQuotePdf(data, await loadLogo(s.supabase, loaded.logoPath)), data);
}

/** Preparare il PDF da inviare: assegna il numero (una volta sola) e lo scrive nel PDF. Non segna "Inviato". */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const s = await start(context);
  if ("error" in s) return s.error;
  // Guardare il PDF resta sempre possibile (GET); prepararlo da inviare richiede l'abbonamento attivo.
  if (!(await loadAccess(s.supabase)).active) return Response.json({ error: "subscription" }, { status: 402 });
  // Un materiale senza prezzo d'acquisto (o sotto il costo) blocca l'invio anche qui, non solo nel pannello.
  const before = await loadQuoteForPdf(s.supabase, s.id, new Date());
  if (!before) return Response.json({ error: "not_found" }, { status: 404 });
  if (before.blockers.length > 0) return Response.json({ error: "blocked", blockers: before.blockers }, { status: 409 });
  // Con i permessi dell'utente: un preventivo di un altro non esiste e il numero non si assegna.
  const number = await reserveNumber(s.supabase, s.id);
  if (!number) return Response.json({ error: "not_found" }, { status: 404 });
  // Un sopralluogo mai chiuso non ha ancora il titolo del lavoro: lo si chiede ora, prima del PDF, perche' e' l'oggetto
  // del preventivo. Solo la prima volta (poi c'e'); il pannello mostra "Generazione del PDF…" intanto. Si aspetta al
  // massimo TITLE_WAIT_MS: oltre, il PDF esce senza oggetto e il titolo si salva lo stesso dopo la risposta.
  const title = (async () => {
    try {
      await titleIfMissing(s.supabase, getServerEnv(), s.id);
    } catch {
      // Senza chiavi o senza rete il PDF esce senza oggetto, e lo si scrive dal pannello.
    }
  })();
  const inTime = await Promise.race([title.then(() => true), new Promise<false>((r) => setTimeout(() => r(false), TITLE_WAIT_MS))]);
  if (!inTime) after(title);
  const loaded = await loadQuoteForPdf(s.supabase, s.id, new Date());
  if (!loaded) return Response.json({ error: "not_found" }, { status: 404 });
  return pdfResponse(await renderQuotePdf(loaded.current, await loadLogo(s.supabase, loaded.logoPath)), loaded.current);
}
