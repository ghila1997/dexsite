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
import { Icon } from "@/modules/aspetto/icons";

export const metadata = { title: "Preventivo · Cantiere" };

export default function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="page">
      <Suspense fallback={<p className="muted">Caricamento…</p>}>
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
      <header className="topbar">
        <Link href={`/app/sopralluoghi/${id}`} className="cb" aria-label="Indietro: Sopralluogo">
          <Icon name="back" />
        </Link>
        <div className="ttl">
          Preventivo
          <small>
            {site?.clients?.name} · {site?.address}
          </small>
        </div>
        <span className="cb-space" />
      </header>

      <InternalTotalsCard totals={totals} />

      <QuoteWarningsBox inspectionId={id} warnings={quote.warnings} />

      <div className="sec">
        <h2>Come lo vede il cliente</h2>
      </div>
      <QuotePreview quoteId={quoteRow.id} quote={quote} settings={settings} />

      <div className="sec">
        <h2>Prezzi e impostazioni</h2>
      </div>
      <QuoteSettingsForm
        quoteId={quoteRow.id}
        ownerId={user.id}
        settings={settings}
        hasRooms={hasRooms}
        defaults={{ vatRate: toVatRate(profile?.default_vat_rate), conditions: profile?.default_conditions ?? null }}
      />
    </>
  );
}
