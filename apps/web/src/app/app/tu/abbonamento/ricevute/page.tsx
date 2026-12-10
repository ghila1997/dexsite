import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getBillingEnv, loadReceipts, type Receipt } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { day } from "@/modules/abbonamento/access";
import { BILLING_COLUMNS } from "@/modules/abbonamento/server";
import { euro } from "@/modules/abbonamento/plan";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Ricevute · Cantiere" };

type Search = Promise<{ esito?: string }>;

export default function ReceiptsPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <SubHeader title="Ricevute" />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Receipts searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Receipts({ searchParams }: { searchParams: Search }) {
  const { esito } = await searchParams;
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: row },
  ] = await Promise.all([sessionUser(supabase), supabase.from("billing").select(BILLING_COLUMNS).maybeSingle()]);
  if (!user) redirect("/login");
  if (!row?.stripe_customer_id) redirect("/app/tu/abbonamento");
  const now = new Date();
  const data = await receipts(row.stripe_customer_id);
  if (!data)
    return (
      <p role="alert" className="error">
        Non riesco a leggere le ricevute adesso. Riprova tra poco.
      </p>
    );
  const d = data.details;
  const years = groupByYear(data.receipts);
  return (
    <>
      {esito === "salvato" && (
        <p className="sub-done" role="status">
          <Icon name="check" size={16} />
          <span>Intestazione salvata. Vale dalle prossime ricevute.</span>
        </p>
      )}
      <section className="tile group">
        <div className="rcpt-who">
          <span className="row-text">
            <span className="muted">Intestate a</span>
            <b>{d.name || "—"}</b>
            <address>
              {[d.line1, [d.postalCode, d.city, d.province && `(${d.province})`].filter(Boolean).join(" ")].filter(Boolean).join(", ")}
              {d.vat && (
                <>
                  <br />
                  P.IVA {d.vat}
                </>
              )}
            </address>
          </span>
          <Link href="/app/tu/abbonamento/ricevute/intestazione" className="link">
            Modifica
          </Link>
        </div>
      </section>

      {years.length === 0 ? (
        <section className="tile stack-xs center">
          <b>Nessuna ricevuta</b>
          <span className="muted">Le ricevute dei pagamenti compariranno qui.</span>
        </section>
      ) : (
        years.map(([year, list]) => (
          <section key={year} className="stack-xs">
            <span className="group-title">{year}</span>
            <ul className="tile group rows">
              {list.map((r) => (
                <li key={r.id}>
                  <ReceiptRow r={r} now={now} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      <p className="small-note center">Ogni ricevuta arriva anche per email.</p>
    </>
  );
}

function ReceiptRow({ r, now }: { r: Receipt; now: Date }) {
  const body = (
    <>
      <span className="row-text">
        <span className="row-title">{day(new Date(r.paidAt), now)}</span>
        <span className="row-sub">{r.interval === "year" ? "Piano annuale" : r.interval === "month" ? "Piano mensile" : "Abbonamento"}</span>
      </span>
      <span className="rcpt-amount">{euro(r.amount)}</span>
      {r.pdf && <Icon name="down" size={18} />}
    </>
  );
  return r.pdf ? (
    <a href={r.pdf} className="rcpt-row" target="_blank" rel="noopener noreferrer" aria-label={`Scarica la ricevuta del ${day(new Date(r.paidAt), now)}`}>
      {body}
    </a>
  ) : (
    <span className="rcpt-row">{body}</span>
  );
}

function groupByYear(list: Receipt[]): [string, Receipt[]][] {
  const map = new Map<string, Receipt[]>();
  for (const r of list) {
    const y = r.paidAt.slice(0, 4);
    map.set(y, [...(map.get(y) ?? []), r]);
  }
  return [...map.entries()];
}

async function receipts(customerId: string) {
  try {
    return await loadReceipts(getBillingEnv(), customerId);
  } catch {
    return null;
  }
}
