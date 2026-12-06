"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { formatEuro } from "@/modules/prezzi/format";
import type { ClientLine, ClientNote, ClientQuote, QuoteSettings } from "./types";

function Notes({ notes }: { notes: ClientNote[] }) {
  return (
    <ul className="plain-list quote-note-list">
      {notes.map((n) => (
        <li key={n.id}>
          {n.detail ? <><strong>{n.title}</strong> · {n.detail}</> : n.title}
        </li>
      ))}
    </ul>
  );
}

function formatQty(line: ClientLine): string | null {
  if (line.quantity === null) return null;
  const n = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 }).format(line.quantity);
  return `${n}${line.unit ? " " + line.unit : ""}`;
}

/** Anteprima di quello che vedra' il cliente. Per ogni gruppo si sceglie se mostrare solo il totale. */
export function QuotePreview({ quoteId, quote, settings }: { quoteId: string; quote: ClientQuote; settings: QuoteSettings }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function setTotalOnly(key: string, totalOnly: boolean) {
    setError(null);
    // Si conservano anche le impostazioni dei gruppi dell'altra vista.
    const next = { ...settings.groupSettings, [key]: { totalOnly } };
    const { error: err } = await createClient().from("quotes").update({ group_settings: next }).eq("id", quoteId);
    if (err) return setError("Non riesco a salvare. Riprova.");
    router.refresh();
  }

  return (
    <section className="quote-preview card stack" aria-label="Anteprima del preventivo">
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {quote.groups.length === 0 && <p className="muted">Nessuna voce.</p>}
      {quote.intro.length > 0 && (
        <div className="stack quote-notes">
          <h3>Cosa abbiamo visto</h3>
          <Notes notes={quote.intro} />
        </div>
      )}

      {quote.groups.map((g) => (
        <div key={g.key} className="stack quote-group">
          <div className="row">
            {g.label && <h3 className="room-title">{g.label}</h3>}
            <label className="inline-label no-print">
              <input type="checkbox" checked={g.totalOnly} onChange={(e) => void setTotalOnly(g.key, e.target.checked)} />
              {g.label ? "Solo il totale" : "Solo il totale (a corpo)"}
            </label>
          </div>
          {g.notes.length > 0 && <Notes notes={g.notes} />}
          <ul className="quote-lines">
            {g.lines.map((l) => {
              const qty = formatQty(l);
              return (
                <li key={l.id} className="quote-line">
                  <div className="row">
                    <span>{l.title}</span>
                    {l.showPrice && <span className="push num">{l.amount !== null ? formatEuro(l.amount) : <em className="error">da prezzare</em>}</span>}
                  </div>
                  {(qty || l.detail) && (
                    <span className="muted">
                      {qty}
                      {qty && l.showPrice && l.unitPrice !== null && l.quantity !== null ? ` × ${formatEuro(l.unitPrice)}` : ""}
                      {qty && l.detail ? " · " : ""}
                      {l.detail}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {(g.label || g.totalOnly) && (
            <div className="row quote-subtotal">
              <span>{g.label ? `Totale ${g.label}` : "Totale lavori"}</span>
              <strong className="push num">{formatEuro(g.total)}</strong>
            </div>
          )}
        </div>
      ))}

      <div className="stack quote-totals">
        {quote.discount > 0 && (
          <>
            <div className="row">
              <span>Totale lavori</span>
              <span className="push num">{formatEuro(quote.subtotal)}</span>
            </div>
            <div className="row">
              <span>Sconto</span>
              <span className="push num">− {formatEuro(quote.discount)}</span>
            </div>
          </>
        )}
        <div className="row">
          <span>Imponibile</span>
          <span className="push num">{formatEuro(quote.taxable)}</span>
        </div>
        <div className="row">
          <span>IVA {quote.vatRate}%</span>
          <span className="push num">{formatEuro(quote.vat)}</span>
        </div>
        <div className="row quote-grand">
          <strong>Totale</strong>
          <strong className="push num">{formatEuro(quote.total)}</strong>
        </div>
      </div>

      {settings.includedNotes && (
        <div className="stack quote-notes">
          <h3>Compreso nel prezzo</h3>
          <p className="pre">{settings.includedNotes}</p>
        </div>
      )}
      {(quote.notIncluded.length > 0 || settings.excludedNotes) && (
        <div className="stack quote-notes">
          <h3>Non compreso</h3>
          {quote.notIncluded.length > 0 && (
            <ul className="plain-list">
              {quote.notIncluded.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          )}
          {settings.excludedNotes && <p className="pre">{settings.excludedNotes}</p>}
        </div>
      )}
      {settings.conditions && (
        <div className="stack quote-notes">
          <h3>Condizioni</h3>
          <p className="pre">{settings.conditions}</p>
        </div>
      )}
    </section>
  );
}
