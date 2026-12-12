"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { EmptyState } from "@/modules/aspetto/empty-state";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { searchCatalog } from "@/modules/documento/add-search";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import type { CatalogEntry } from "./types";
import { UnitSelect } from "./unit-select";
import { normalizeUnit, perUnit } from "./units";

type Values = {
  name: string;
  unit: string | null;
  price: number | null;
  material_cost: number | null;
  synonyms: string[];
};

/** Legge e valida il form di una voce. Restituisce i valori o un messaggio d'errore. */
function readForm(form: HTMLFormElement): Values | string {
  const f = new FormData(form);
  const name = String(f.get("name") ?? "").trim();
  if (!name) return "Il nome è obbligatorio.";
  const cost = parseDecimal(String(f.get("material_cost") ?? ""));
  const price = parseDecimal(String(f.get("price") ?? ""));
  if (cost === undefined || price === undefined) return "Prezzi non validi (es. 55 o 12,50).";
  if (price !== null && cost !== null && price < cost) return "La vendita è inferiore all'acquisto.";
  const synonyms = String(f.get("synonyms") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  return { name, unit: normalizeUnit(String(f.get("unit") ?? "")), price, material_cost: cost, synonyms };
}

function messageFor(code: string | undefined): string {
  return code === "23505" ? "Esiste già una voce di listino con questo nome." : "Impossibile salvare. Riprova.";
}

const showNum = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/** Il prezzo di una voce come lo legge l'artigiano: acquisto e vendita, quelli che ci sono. */
export function entryPriceText(e: CatalogEntry): { text: string; missing: boolean } {
  const per = perUnit(e.unit);
  const parts = [
    e.materialCost !== null ? `acquisto ${formatEuro(e.materialCost)}${per}` : null,
    e.price !== null ? `vendita ${formatEuro(e.price)}${per}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? { text: parts.join(" · "), missing: false } : { text: "senza prezzo", missing: true };
}

function EntryForm({ entry, onDone }: { entry?: CatalogEntry; onDone: () => void }) {
  const refreshData = useRefreshData();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unit, setUnit] = useState<string>(normalizeUnit(entry?.unit) ?? "");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const values = readForm(e.currentTarget);
    if (typeof values === "string") return setError(values);
    setBusy(true);
    const supabase = createClient();
    const { error: err } = entry
      ? await supabase.from("catalog_items").update(values).eq("id", entry.id)
      : await supabase.from("catalog_items").insert(values);
    setBusy(false);
    if (err) return setError(messageFor(err.code));
    onDone();
    refreshData();
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label>
        Nome
        <input name="name" defaultValue={entry?.name ?? ""} placeholder="es. Faretto LED, Tinteggiatura pareti" />
      </label>
      <div className="row">
        <label>
          Acquisto (€)
          <input name="material_cost" inputMode="decimal" defaultValue={showNum(entry?.materialCost ?? null)} placeholder="facoltativo" />
        </label>
        <label>
          Unità
          <UnitSelect name="unit" value={unit} onChange={setUnit} />
        </label>
      </div>
      <label>
        Vendita (€, facoltativa)
        <input name="price" inputMode="decimal" defaultValue={showNum(entry?.price ?? null)} placeholder="se vuota: acquisto + ricarico" />
      </label>
      <label>
        Sinonimi (separati da virgola)
        <input name="synonyms" defaultValue={entry?.synonyms.join(", ") ?? ""} placeholder="es. faretto, spot" />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {entry ? "Salva" : "Aggiungi al listino"}
      </button>
    </form>
  );
}

type Rates = { hourlyRate: number | null };

export function CatalogEditor({ entries, rates }: { entries: CatalogEntry[]; rates: Rates }) {
  const router = useRouter();
  const refreshData = useRefreshData();
  const [query, setQuery] = useState("");
  const params = useSearchParams();
  // "Modifica" dalla riga di un sopralluogo: /app/listino?voce=… apre subito quella voce.
  const [editing, setEditing] = useState<CatalogEntry | "new" | null>(() => entries.find((e) => e.id === params.get("voce")) ?? null);
  /** Chiude la voce; se era aperta dal sopralluogo toglie ?voce, cosi' ricaricando non si riapre. */
  function closeEntry() {
    setEditing(null);
    if (params.get("voce")) router.replace("/app/listino", { scroll: false });
  }
  const [error, setError] = useState<string | null>(null);

  async function remove(entry: CatalogEntry) {
    setError(null);
    const { error: err } = await createClient().from("catalog_items").delete().eq("id", entry.id);
    if (err) throw new Error("Impossibile eliminare. Riprova.");
    closeEntry();
    refreshData();
  }

  const shown = query.trim() ? searchCatalog(entries, query, 200) : entries;
  const unpriced = entries.filter((e) => entryPriceText(e).missing).length;
  // Una sola tariffa, a ora (una giornata = 8 ore).
  const rateText = rates.hourlyRate === null ? "tariffa oraria non impostata" : `${formatEuro(rates.hourlyRate)}/ora`;

  return (
    <section className="stack">
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <div className="tile group">
        <Link href="/app/tu/tariffe" className="row-open labor-row">
          <span className="kind-mark">
            <Icon name="clock" size={18} />
          </span>
          <span className="row-text">
            <span className="row-title">Manodopera</span>
            <span className={rates.hourlyRate === null ? "row-sub warn-text" : "row-sub"}>{rateText}</span>
          </span>
          <Icon name="next" size={18} />
        </Link>
      </div>

      <div className="sec">
        <h2>Voci</h2>
      </div>

      {entries.length > 8 && (
        <label className="home-search catalog-search">
          <Icon name="search" size={18} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca nel listino" aria-label="Cerca nel listino" />
        </label>
      )}

      {unpriced > 0 && (
        <p className="muted">
          {unpriced} {unpriced === 1 ? "voce" : "voci"} senza prezzo.
        </p>
      )}

      {entries.length === 0 ? (
        <EmptyState title="Il tuo listino" sub="Aggiungi una voce con il +, o salvala da un sopralluogo: la prossima volta il prezzo arriva da solo." />
      ) : shown.length === 0 ? (
        <p className="muted">Nessuna voce trovata.</p>
      ) : (
        <div className="tile group">
          <ul className="rows">
            {shown.map((entry) => {
              const price = entryPriceText(entry);
              return (
                <li key={entry.id} className="row-item">
                  <button type="button" className="row-open" onClick={() => setEditing(entry)} aria-haspopup="dialog">
                    <span className="row-text">
                      <span className="row-title">{entry.name}</span>
                      <span className={price.missing ? "row-sub warn-text" : "row-sub"}>
                        {price.text}
                      </span>
                      {entry.synonyms.length > 0 && <span className="row-sub">sinonimi: {entry.synonyms.join(", ")}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="fab-space" aria-hidden="true" />
      <button type="button" className="add-fab" aria-label="Nuova voce di listino" onClick={() => setEditing("new")}>
        <Icon name="plus" size={30} />
      </button>

      {editing && (
        <Sheet title={editing === "new" ? "Nuova voce" : editing.name} onClose={closeEntry}>
          <EntryForm entry={editing === "new" ? undefined : editing} onDone={closeEntry} />
          {editing !== "new" && (
            <ConfirmButton
              title="Elimina dal listino"
              className="btn ghost danger"
              confirm={{
                question: `Eliminare «${editing.name}» dal listino?`,
                lines: ["I preventivi esistenti mantengono i loro prezzi"],
                button: "Elimina",
                run: () => remove(editing),
              }}
            >
              Elimina dal listino
            </ConfirmButton>
          )}
        </Sheet>
      )}
    </section>
  );
}
