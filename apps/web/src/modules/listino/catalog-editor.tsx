"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { searchCatalog } from "@/modules/documento/add-search";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import { KIND_ICON, KIND_LABEL, KIND_PLURAL, PICK_KINDS, holdsMaterial, kindText, pickKind, type ItemKind } from "./kind";
import type { CatalogEntry } from "./types";

type Values = {
  name: string;
  kind: ItemKind;
  unit: string | null;
  price: number | null;
  material_cost: number | null;
  included_material: string | null;
  material_included: boolean;
  synonyms: string[];
};

const KIND_HINT: Record<ItemKind, string> = {
  work: "il tuo lavoro: al mq, a punto, a corpo",
  material: "quello che compri e fornisci",
  labor: "tempo, a ore o a giornate",
  expense: "smaltimento, noleggio, trasferta",
};

/** I campi di prezzo di ogni tipo: cosa chiedere e con che parole. */
const FIELDS: Record<ItemKind, { first: "price" | "material_cost"; firstLabel: string; firstHint: string; second: "price" | "material_cost" | null; secondLabel: string; secondHint: string }> = {
  work: {
    first: "price",
    firstLabel: "Prezzo al cliente (€)",
    firstHint: "per unità",
    second: null,
    secondLabel: "",
    secondHint: "",
  },
  material: {
    first: "material_cost",
    firstLabel: "Prezzo d'acquisto (€)",
    firstHint: "obbligatorio: quanto lo paghi",
    second: "price",
    secondLabel: "Prezzo al cliente (€, facoltativo)",
    secondHint: "vuoto = acquisto + ricarico",
  },
  labor: {
    first: "price",
    firstLabel: "Prezzo al cliente (€, facoltativo)",
    firstHint: "vuoto = tariffa di Tu › Prezzi",
    second: null,
    secondLabel: "",
    secondHint: "",
  },
  expense: {
    first: "price",
    firstLabel: "Importo (€)",
    firstHint: "passa al cliente al costo",
    second: null,
    secondLabel: "",
    secondHint: "",
  },
};

/** Legge e valida il form di una voce. Restituisce i valori o un messaggio d'errore. */
function readForm(form: HTMLFormElement, kind: ItemKind, withMaterial: boolean): Values | string {
  const f = new FormData(form);
  const name = String(f.get("name") ?? "").trim();
  if (!name) return "Il nome è obbligatorio.";
  const first = parseDecimal(String(f.get("first") ?? ""));
  const second = parseDecimal(String(f.get("second") ?? ""));
  const matCost = parseDecimal(String(f.get("mat_cost") ?? ""));
  if (first === undefined || second === undefined || matCost === undefined) return "I prezzi devono essere numeri (es. 55 o 12,50).";
  const spec = FIELDS[kind];
  const values = { price: null as number | null, material_cost: null as number | null };
  values[spec.first] = first;
  if (spec.second) values[spec.second] = second;
  // Manodopera: il costo e' solo quello del materiale dentro, quindi c'e' solo con "Con materiale".
  if (holdsMaterial(kind)) values.material_cost = withMaterial ? matCost : null;
  if (kind === "material" && values.material_cost === null) return "Il prezzo d'acquisto è obbligatorio: è il minimo da far pagare per non andare in perdita.";
  if (kind !== "expense" && values.price !== null && values.material_cost !== null && values.price < values.material_cost) {
    return "Il prezzo al cliente è sotto il costo del materiale: andresti in perdita.";
  }
  const synonyms = String(f.get("synonyms") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  const material = holdsMaterial(kind) && withMaterial;
  const included = material ? String(f.get("included_material") ?? "").trim().slice(0, 200) || null : null;
  return { name, kind, unit: String(f.get("unit") ?? "").trim() || null, ...values, included_material: included, material_included: material, synonyms };
}

function messageFor(code: string | undefined): string {
  return code === "23505" ? "Esiste già una voce con questo nome." : "Non riesco a salvare. Riprova.";
}

const showNum = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/** Il prezzo di una voce come lo legge l'artigiano, secondo il tipo. */
export function entryPriceText(e: CatalogEntry): { text: string; missing: boolean } {
  const per = e.unit ? ` / ${e.unit}` : "";
  switch (e.kind) {
    case "material":
      if (e.materialCost !== null)
        return { text: `acquisto ${formatEuro(e.materialCost)}${per}${e.price !== null ? ` · al cliente ${formatEuro(e.price)}` : ""}`, missing: false };
      return e.price !== null ? { text: `${formatEuro(e.price)}${per}`, missing: false } : { text: "da prezzare", missing: true };
    case "expense": {
      const v = e.price ?? e.materialCost;
      return v !== null ? { text: `${formatEuro(v)}${per}`, missing: false } : { text: "da prezzare", missing: true };
    }
    case "labor":
      return { text: e.price !== null ? `${formatEuro(e.price)}${per}` : `tariffa di Tu › Prezzi${per}`, missing: false };
    default:
      if (e.price === null) return { text: "da prezzare", missing: true };
      return { text: `${formatEuro(e.price)}${per}${e.materialCost !== null ? ` · materiale ${formatEuro(e.materialCost)}` : ""}`, missing: false };
  }
}

function EntryForm({ entry, onDone }: { entry?: CatalogEntry; onDone: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<ItemKind>(entry?.kind ?? "work");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [withMaterial, setWithMaterial] = useState(entry?.materialIncluded ?? false);
  const spec = FIELDS[kind];
  const valueOf = (field: "price" | "material_cost" | null) =>
    !entry || !field ? "" : showNum(field === "price" ? entry.price : entry.materialCost);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const values = readForm(e.currentTarget, kind, withMaterial);
    if (typeof values === "string") return setError(values);
    setBusy(true);
    const supabase = createClient();
    const { error: err } = entry
      ? await supabase.from("catalog_items").update(values).eq("id", entry.id)
      : await supabase.from("catalog_items").insert(values);
    setBusy(false);
    if (err) return setError(messageFor(err.code));
    onDone();
    router.refresh();
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="kind-pick" role="radiogroup" aria-label="Tipo di voce">
        {PICK_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={pickKind(kind) === k}
            className="kind-opt"
            // Una voce a tempo resta a tempo: "Manodopera" e' la stessa scelta.
            onClick={() => setKind(k === "work" && kind === "labor" ? "labor" : k)}
          >
            <Icon name={KIND_ICON[k]} size={22} />
            <b>{KIND_LABEL[k]}</b>
            <span>{KIND_HINT[k]}</span>
          </button>
        ))}
      </div>
      <label>
        Nome
        <input name="name" defaultValue={entry?.name ?? ""} placeholder={kind === "material" ? "es. Pittura lavabile" : kind === "expense" ? "es. Smaltimento macerie" : "es. Punto presa schuko"} />
      </label>
      {/* key: cambiando tipo i campi ripartono dai valori salvati, ma con le parole giuste */}
      <div className="row" key={kind}>
        <label>
          {spec.firstLabel}
          <input name="first" inputMode="decimal" defaultValue={valueOf(spec.first)} placeholder={spec.firstHint} />
        </label>
        <label>
          Unità
          <input name="unit" defaultValue={entry?.unit ?? ""} placeholder={kind === "expense" ? "viaggio, giorno…" : "pz, mq, ml…"} />
        </label>
      </div>
      {spec.second && (
        <label key={`${kind}-2`}>
          {spec.secondLabel}
          <input name="second" inputMode="decimal" defaultValue={valueOf(spec.second)} placeholder={spec.secondHint} />
        </label>
      )}
      {holdsMaterial(kind) && (
        <>
          <label className="check">
            <input type="checkbox" checked={withMaterial} onChange={(e) => setWithMaterial(e.target.checked)} /> Con materiale (il materiale è compreso
            nel prezzo)
          </label>
          {withMaterial && (
            <>
              <label>
                Quanto spendi di materiale (€ per unità, facoltativo)
                <input name="mat_cost" inputMode="decimal" defaultValue={showNum(entry?.materialCost ?? null)} placeholder="es. 2,50 al mq; anche 0" />
                <span className="small-note">Scritto qui, arriva già sulle righe. Senza, lo scrivi sulla riga: serve per inviare.</span>
              </label>
              <label>
                Quale materiale (facoltativo)
                <input name="included_material" defaultValue={entry?.includedMaterial ?? ""} placeholder="es. pittura lavabile" maxLength={200} />
                <span className="small-note">Si vede sulla riga e nel PDF: il cliente sa che il materiale è già nel prezzo.</span>
              </label>
            </>
          )}
        </>
      )}
      <label>
        Detta anche (separati da virgola)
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

type Rates = { hourlyRate: number | null; dailyRate: number | null };

export function CatalogEditor({ entries, rates }: { entries: CatalogEntry[]; rates: Rates }) {
  const router = useRouter();
  const [filter, setFilter] = useState<ItemKind | "all">("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<CatalogEntry | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(entry: CatalogEntry) {
    setError(null);
    const { error: err } = await createClient().from("catalog_items").delete().eq("id", entry.id);
    if (err) throw new Error("Non riesco a eliminare. Riprova.");
    setEditing(null);
    router.refresh();
  }

  const present = PICK_KINDS.filter((k) => entries.some((e) => pickKind(e.kind) === k));
  const byKind = filter === "all" ? entries : entries.filter((e) => pickKind(e.kind) === filter);
  const shown = query.trim() ? searchCatalog(byKind, query, 200) : byKind;
  const unpriced = entries.filter((e) => entryPriceText(e).missing).length;
  const rateText =
    rates.hourlyRate === null && rates.dailyRate === null
      ? "tariffe da impostare"
      : [rates.hourlyRate !== null && `${formatEuro(rates.hourlyRate)}/ora`, rates.dailyRate !== null && `${formatEuro(rates.dailyRate)}/giorno`]
          .filter(Boolean)
          .join(" · ");

  return (
    <section className="stack">
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <div className="tile group">
        <Link href="/app/tu/prezzi" className="row-open labor-row">
          <span className="kind-mark">
            <Icon name="clock" size={18} />
          </span>
          <span className="row-text">
            <span className="row-title">Manodopera</span>
            <span className={rates.hourlyRate === null && rates.dailyRate === null ? "row-sub warn-text" : "row-sub"}>{rateText}</span>
          </span>
          <Icon name="next" size={18} />
        </Link>
      </div>

      <div className="sec">
        <h2>Voci</h2>
        <button type="button" className="btn small" onClick={() => setEditing("new")}>
          <Icon name="plus" size={16} /> Nuova voce
        </button>
      </div>

      {entries.length > 0 && (
        <>
          <div className="tabs" role="tablist" aria-label="Tipo di voce">
            <button type="button" role="tab" className="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")}>
              Tutto <span className="tab-n">{entries.length}</span>
            </button>
            {present.map((k) => (
              <button key={k} type="button" role="tab" className="tab" aria-selected={filter === k} onClick={() => setFilter(k)}>
                {KIND_PLURAL[k]} <span className="tab-n">{entries.filter((e) => pickKind(e.kind) === k).length}</span>
              </button>
            ))}
          </div>
          {entries.length > 8 && (
            <label className="home-search catalog-search">
              <Icon name="search" size={18} />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca nel listino" aria-label="Cerca nel listino" />
            </label>
          )}
        </>
      )}

      {unpriced > 0 && (
        <p className="muted">
          {unpriced} {unpriced === 1 ? "voce" : "voci"} da prezzare.
        </p>
      )}

      {entries.length === 0 ? (
        <p className="muted">Il listino è vuoto. Aggiungi una voce, oppure salvala dal sopralluogo con &quot;Nel listino&quot;.</p>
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
                    <span className="kind-mark" title={kindText(entry.kind, entry.materialIncluded)}>
                      <Icon name={KIND_ICON[entry.kind]} size={18} label={kindText(entry.kind, entry.materialIncluded)} />
                    </span>
                    <span className="row-text">
                      <span className="row-title">{entry.name}</span>
                      <span className={price.missing ? "row-sub warn-text" : "row-sub"}>
                        {kindText(entry.kind, entry.materialIncluded)} · {price.text}
                      </span>
                      {entry.materialIncluded && entry.includedMaterial && holdsMaterial(entry.kind) && (
                        <span className="row-incl">
                          <Icon name="bucket" size={14} />
                          Materiale: {entry.includedMaterial}
                        </span>
                      )}
                      {entry.synonyms.length > 0 && <span className="row-sub">detta anche: {entry.synonyms.join(", ")}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {editing && (
        <Sheet title={editing === "new" ? "Nuova voce" : editing.name} onClose={() => setEditing(null)}>
          <EntryForm entry={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />
          {editing !== "new" && (
            <ConfirmButton
              title="Elimina dal listino"
              className="btn ghost danger"
              confirm={{
                question: `Eliminare «${editing.name}» dal listino?`,
                lines: ["I sopralluoghi che la usano tengono i loro prezzi"],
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
