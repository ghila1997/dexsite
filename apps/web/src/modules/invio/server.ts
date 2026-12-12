import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { rowToDocItem } from "@/modules/documento/server";
import { LABOR_TOTAL_SELECT, laborTotalOf } from "@/modules/documento/rows";
import { buildClientQuote } from "@/modules/preventivo/build";
import { PROFILE_PRICING, rowToSettings } from "@/modules/preventivo/settings";
import { sendBlockers, type SendBlocker } from "@/modules/preventivo/summary";
import { toStatus, type QuoteStatus } from "@/modules/stato/status";
import { buildPdfData, formatQuoteNumber, imageFormat, parseSnapshot, toPdfClient, type QuotePdfData } from "./data";
import type { PdfLogo } from "./pdf";

type Db = SupabaseClient<Database>;

export type LoadedQuote = {
  quoteId: string;
  status: QuoteStatus;
  /** Il preventivo com'e' adesso (con il numero, se gia' assegnato). */
  current: QuotePdfData;
  /** Quello partito all'ultimo invio. */
  sent: QuotePdfData | null;
  logoPath: string | null;
  /** Righe che impediscono l'invio: con qualcosa qui il numero non si assegna e non si segna "Inviato". */
  blockers: SendBlocker[];
};

/**
 * Legge tutto quello che serve al PDF con i permessi dell'utente: la RLS fa si' che un preventivo
 * di un altro artigiano risulti semplicemente inesistente (null).
 */
export async function loadQuoteForPdf(supabase: Db, quoteId: string, now: Date): Promise<LoadedQuote | null> {
  const { data: q } = await supabase.from("quotes").select("*").eq("id", quoteId).maybeSingle();
  if (!q) return null;

  const [{ data: inspection }, { data: profile }, { data: itemRows }] = await Promise.all([
    supabase
      .from("inspections")
      .select(`address, title, ${LABOR_TOTAL_SELECT}, clients(name, address, tax_code, vat_number, phone, email)`)
      .eq("id", q.inspection_id)
      .maybeSingle(),
    supabase.from("profiles").select(`business_name, vat_number, phone, contact_email, address, logo_path, pdf_signature, ${PROFILE_PRICING}`).maybeSingle(),
    supabase.from("inspection_items").select("*").eq("inspection_id", q.inspection_id).order("sort_order", { ascending: true }),
  ]);
  if (!inspection) return null;

  const settings = rowToSettings(q, profile);
  const quote = buildClientQuote((itemRows ?? []).map(rowToDocItem), settings, laborTotalOf(inspection));
  const current = buildPdfData({
    quote,
    settings,
    business: profile,
    client: toPdfClient(inspection.clients),
    workAddress: inspection.address,
    number: formatQuoteNumber(q.number_year, q.number),
    now,
    subject: inspection.title,
  });

  return { quoteId: q.id, status: toStatus(q.status), current, sent: parseSnapshot(q.sent_snapshot), logoPath: profile?.logo_path ?? null, blockers: sendBlockers(quote.warnings) };
}

/** Assegna il numero se manca (una volta sola) e lo restituisce come "2026-001". */
export async function reserveNumber(supabase: Db, quoteId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("reserve_quote_number", { p_quote_id: quoteId });
  if (error || !data?.[0]) return null;
  return formatQuoteNumber(data[0].number_year, data[0].number);
}

/** Il logo dal bucket privato; null se manca, non si legge o non e' PNG/JPG (il PDF esce lo stesso). */
export async function loadLogo(supabase: Db, path: string | null): Promise<PdfLogo | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("logos").download(path);
  if (!data) return null;
  const bytes = Buffer.from(await data.arrayBuffer());
  const format = imageFormat(bytes);
  return format ? { data: bytes, format } : null;
}
