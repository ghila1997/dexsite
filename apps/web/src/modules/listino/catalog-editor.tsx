"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import type { CatalogEntry } from "./types";

type Values = { name: string; unit: string | null; price: number; material_cost: number | null; labor_hours: number | null };

/** Legge e valida il form di una voce. Restituisce i valori o un messaggio d'errore. */
function readForm(form: HTMLFormElement): Values | string {
  const f = new FormData(form);
  const name = String(f.get("name") ?? "").trim();
  if (!name) return "Il nome è obbligatorio.";
  const price = parseDecimal(String(f.get("price") ?? ""));
  if (price === null || price === undefined) return "Il prezzo è obbligatorio e deve essere un numero (es. 55 o 12,50).";
  const material = parseDecimal(String(f.get("material_cost") ?? ""));
  const hours = parseDecimal(String(f.get("labor_hours") ?? ""));
  if (material === undefined || hours === undefined) return "Costo materiale e ore devono essere numeri.";
  return { name, unit: String(f.get("unit") ?? "").trim() || null, price, material_cost: material, labor_hours: hours };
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
          <input name="price" inputMode="decimal" defaultValue={entry?.price ?? ""} />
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
    </>
  );
}

export function CatalogEditor({ entries }: { entries: CatalogEntry[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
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

  return (
    <section className="stack">
      <h2>Voci</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <form className="form card" onSubmit={addEntry} noValidate>
        <strong>Nuova voce</strong>
        <EntryFields />
        <button type="submit" disabled={busy}>
          Aggiungi al listino
        </button>
      </form>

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
                  <strong className="push">
                    {formatEuro(entry.price)}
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
