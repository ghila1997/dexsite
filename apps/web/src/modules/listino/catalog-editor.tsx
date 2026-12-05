"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import { STARTER_TRADES, starterEntriesFor } from "./starter";
import type { CatalogEntry } from "./types";

type Values = {
  name: string;
  unit: string | null;
  price: number | null;
  material_cost: number | null;
  labor_hours: number | null;
  synonyms: string[];
};

/** Legge e valida il form di una voce. Restituisce i valori o un messaggio d'errore. */
function readForm(form: HTMLFormElement): Values | string {
  const f = new FormData(form);
  const name = String(f.get("name") ?? "").trim();
  if (!name) return "Il nome è obbligatorio.";
  const price = parseDecimal(String(f.get("price") ?? ""));
  const material = parseDecimal(String(f.get("material_cost") ?? ""));
  const hours = parseDecimal(String(f.get("labor_hours") ?? ""));
  if (price === undefined || material === undefined || hours === undefined) {
    return "Prezzo, costo materiale e ore devono essere numeri (es. 55 o 12,50).";
  }
  const synonyms = String(f.get("synonyms") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  return { name, unit: String(f.get("unit") ?? "").trim() || null, price, material_cost: material, labor_hours: hours, synonyms };
}

function messageFor(code: string | undefined): string {
  return code === "23505" ? "Esiste già una voce con questo nome." : "Non riesco a salvare. Riprova.";
}

function EntryFields({ entry }: { entry?: CatalogEntry }) {
  return (
    <>
      <label>
        Nome
        <input name="name" defaultValue={entry?.name ?? ""} placeholder="es. Punto presa schuko" />
      </label>
      <div className="row">
        <label>
          Prezzo (€)
          <input name="price" inputMode="decimal" defaultValue={entry?.price ?? ""} placeholder="anche dopo" />
        </label>
        <label>
          Unità
          <input name="unit" defaultValue={entry?.unit ?? ""} placeholder="pz, mq, ml…" />
        </label>
      </div>
      <div className="row">
        <label>
          Costo materiale (€, facoltativo)
          <input name="material_cost" inputMode="decimal" defaultValue={entry?.materialCost ?? ""} />
        </label>
        <label>
          Ore (facoltative)
          <input name="labor_hours" inputMode="decimal" defaultValue={entry?.laborHours ?? ""} />
        </label>
      </div>
      <label>
        Detta anche (separati da virgola)
        <input name="synonyms" defaultValue={entry?.synonyms.join(", ") ?? ""} placeholder="es. faretto, spot" />
      </label>
    </>
  );
}

export function CatalogEditor({ entries }: { entries: CatalogEntry[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function addEntry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const values = readForm(form);
    if (typeof values === "string") return setError(values);
    setBusy(true);
    const { error: err } = await createClient().from("catalog_items").insert(values);
    setBusy(false);
    if (err) return setError(messageFor(err.code));
    form.reset();
    router.refresh();
  }

  async function saveEntry(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    setError(null);
    const values = readForm(e.currentTarget);
    if (typeof values === "string") return setError(values);
    setBusy(true);
    const { error: err } = await createClient().from("catalog_items").update(values).eq("id", id);
    setBusy(false);
    if (err) return setError(messageFor(err.code));
    setEditingId(null);
    router.refresh();
  }

  async function removeEntry(entry: CatalogEntry) {
    if (!window.confirm(`Eliminare "${entry.name}" dal listino? I sopralluoghi che la usano mantengono i loro prezzi.`)) return;
    setError(null);
    const { error: err } = await createClient().from("catalog_items").delete().eq("id", entry.id);
    if (err) return setError("Non riesco a eliminare. Riprova.");
    router.refresh();
  }

  async function addStarter(tradeId: string) {
    setError(null);
    setNotice(null);
    const toAdd = starterEntriesFor(
      tradeId,
      entries.map((e) => e.name),
    );
    if (toAdd.length === 0) return setNotice("Hai già tutte le voci di questo elenco.");
    setBusy(true);
    const { error: err } = await createClient()
      .from("catalog_items")
      .insert(toAdd.map((e) => ({ name: e.name, unit: e.unit, synonyms: e.synonyms, price: null })));
    setBusy(false);
    if (err) return setError("Non riesco ad aggiungere l'elenco. Riprova.");
    setNotice(`Aggiunte ${toAdd.length} voci senza prezzo: togli quelle che non usi e metti i tuoi prezzi.`);
    router.refresh();
  }

  const unpriced = entries.filter((e) => e.price === null).length;

  return (
    <section className="stack">
      <h2>Voci</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}

      <div className="card stack">
        <strong>{entries.length === 0 ? "Parti da un elenco tipo" : "Aggiungi un elenco tipo"}</strong>
        <span className="muted">Voci comuni del mestiere, senza prezzi. È solo un punto di partenza: tieni quelle che usi.</span>
        <div className="starter">
          {STARTER_TRADES.map((t) => (
            <button key={t.id} type="button" className="secondary" disabled={busy} onClick={() => void addStarter(t.id)}>
              {t.label} ({t.entries.length})
            </button>
          ))}
        </div>
      </div>

      <form className="form card" onSubmit={addEntry} noValidate>
        <strong>Nuova voce</strong>
        <EntryFields />
        <button type="submit" disabled={busy}>
          Aggiungi al listino
        </button>
      </form>

      {unpriced > 0 && (
        <p className="muted">
          {unpriced} {unpriced === 1 ? "voce" : "voci"} da prezzare.
        </p>
      )}

      {entries.length === 0 ? (
        <p className="muted">Il listino è vuoto. Puoi anche riempirlo dal sopralluogo con &quot;Salva nel listino&quot;.</p>
      ) : (
        <ul className="list">
          {entries.map((entry) =>
            editingId === entry.id ? (
              <li key={entry.id} className="card">
                <form className="form" onSubmit={(e) => saveEntry(e, entry.id)} noValidate>
                  <EntryFields entry={entry} />
                  <button type="submit" disabled={busy}>
                    Salva
                  </button>
                  <button type="button" className="link" onClick={() => setEditingId(null)}>
                    Annulla
                  </button>
                </form>
              </li>
            ) : (
              <li key={entry.id} className="card">
                <div className="row">
                  <strong>{entry.name}</strong>
                  <strong className={entry.price === null ? "push error" : "push"}>
                    {entry.price !== null ? formatEuro(entry.price) : "da prezzare"}
                    {entry.unit ? ` / ${entry.unit}` : ""}
                  </strong>
                </div>
                {(entry.materialCost !== null || entry.laborHours !== null) && (
                  <span className="muted">
                    {entry.materialCost !== null ? `materiale ${formatEuro(entry.materialCost)}` : ""}
                    {entry.materialCost !== null && entry.laborHours !== null ? " · " : ""}
                    {entry.laborHours !== null ? `${entry.laborHours} h` : ""}
                  </span>
                )}
                {entry.synonyms.length > 0 && <span className="muted">detta anche: {entry.synonyms.join(", ")}</span>}
                <div className="actions">
                  <button type="button" className="secondary" onClick={() => setEditingId(entry.id)}>
                    Modifica
                  </button>
                  <button type="button" className="secondary" onClick={() => void removeEntry(entry)}>
                    Elimina
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
