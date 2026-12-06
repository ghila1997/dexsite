import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rowToDocItem } from "@/modules/documento/server";
import { buildClientQuote, internalTotals } from "@/modules/preventivo/build";
import { InternalTotalsCard } from "@/modules/preventivo/internal-totals-card";
import { QuotePreview } from "@/modules/preventivo/quote-preview";
import { QuoteSettingsForm } from "@/modules/preventivo/quote-settings-form";
import { QuoteWarningsBox } from "@/modules/preventivo/quote-warnings";
import { rowToSettings, toVatRate } from "@/modules/preventivo/settings";

export const metadata = { title: "Preventivo · Cantiere" };

export default function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="page">
      <Suspense fallback={<p>Caricamento…</p>}>
        <QuoteDetail params={params} />
      </Suspense>
    </main>
  );
}

async function QuoteDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: inspection }, { data: profile }] = await Promise.all([
    supabase.from("inspections").select("id, started_at, sites(address, clients(name))").eq("id", id).maybeSingle(),
    supabase.from("profiles").select("hourly_cost, hourly_rate, daily_rate, default_vat_rate, default_conditions").maybeSingle(),
  ]);
  if (!inspection) notFound();

  // Il preventivo nasce alla prima apertura con i predefiniti del profilo.
  // Due aperture in contemporanea non ne creano due (unique su inspection_id).
  let { data: quoteRow } = await supabase.from("quotes").select("*").eq("inspection_id", id).maybeSingle();
  if (!quoteRow) {
    await supabase.from("quotes").upsert(
      {
        inspection_id: id,
        vat_rate: toVatRate(profile?.default_vat_rate),
        conditions: profile?.default_conditions ?? null,
        // Le tariffe si copiano: cambiare il profilo non sposta questo preventivo.
        hourly_rate: profile?.hourly_rate ?? null,
        daily_rate: profile?.daily_rate ?? null,
      },
      { onConflict: "inspection_id", ignoreDuplicates: true },
    );
    ({ data: quoteRow } = await supabase.from("quotes").select("*").eq("inspection_id", id).maybeSingle());
  }
  if (!quoteRow) throw new Error("Preventivo non disponibile");

  const { data: itemRows } = await supabase
    .from("inspection_items")
    .select("*")
    .eq("inspection_id", id)
    .order("sort_order", { ascending: true });
  const items = (itemRows ?? []).map(rowToDocItem);

  const settings = rowToSettings(quoteRow);
  const quote = buildClientQuote(items, settings);
  const totals = internalTotals(items, quote, profile?.hourly_cost ?? null);

  const site = inspection.sites;
  const hasRooms = items.some((i) => i.zone === "items" && i.room?.trim());

  return (
    <>
      <Link href={`/app/sopralluoghi/${id}`} className="back">
        ← Sopralluogo
      </Link>
      <h1>Preventivo</h1>
      <p className="muted">
        {site?.clients?.name} · {site?.address}
      </p>

      <QuoteWarningsBox inspectionId={id} warnings={quote.warnings} />

      <QuoteSettingsForm
        quoteId={quoteRow.id}
        ownerId={user.id}
        settings={settings}
        hasRooms={hasRooms}
        defaults={{ vatRate: toVatRate(profile?.default_vat_rate), conditions: profile?.default_conditions ?? null }}
      />

      <h2>Come lo vede il cliente</h2>
      <QuotePreview quoteId={quoteRow.id} quote={quote} settings={settings} />

      <InternalTotalsCard totals={totals} />
    </>
  );
}
