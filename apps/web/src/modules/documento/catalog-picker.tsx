"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { KIND_ICON, KIND_PLURAL, PICK_KINDS, pickKind, type ItemKind } from "@/modules/listino/kind";
import type { CatalogEntry } from "@/modules/listino/types";
import { normalizeName } from "@/modules/listino/synonyms";
import { perUnit } from "@/modules/listino/units";
import { formatEuro } from "@/modules/prezzi/format";
import { searchCatalog, similarEntries } from "./add-search";

/** Il prezzo di una voce del listino, accanto al nome: "45,00 €/pz", "acquisto 22,00 €/pz". */
export function entryHint(c: CatalogEntry): string {
  return (c.price !== null ? formatEuro(c.price) : c.materialCost !== null ? `acquisto ${formatEuro(c.materialCost)}` : "senza prezzo") + perUnit(c.unit);
}

/** Il nome con in colore le lettere cercate (la prima volta che compaiono). */
function Marked({ text, query }: { text: string; query: string }) {
  const q = normalizeName(query);
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/**
 * Scelta di una voce del listino, a tutta altezza: ricerca sempre in cima (anche nei sinonimi), filtri per tipo,
 * prima le voci simili al titolo della riga, poi tutte dalla A alla Z. Una riga per voce: tipo, nome, prezzo.
 */
export function CatalogPicker({
  title,
  catalog,
  rowTitle,
  current,
  onPick,
  onBack,
  onClose,
}: {
  title: string;
  catalog: CatalogEntry[];
  /** Il titolo della riga: per le voci simili. */
  rowTitle: string;
  current: string | null;
  onPick: (id: string) => void;
  /** Torna al menu della voce (se si arriva da li'). */
  onBack?: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ItemKind | "all">("all");
  const typed = query.trim() !== "";
  const found = useMemo(() => (typed ? searchCatalog(catalog, query, 500) : catalog), [catalog, query, typed]);
  const present = PICK_KINDS.filter((k) => found.some((e) => pickKind(e.kind) === k));
  const shown = (kind === "all" ? found : found.filter((e) => pickKind(e.kind) === kind)).slice();
  if (!typed) shown.sort((a, b) => a.name.localeCompare(b.name, "it"));
  const similar = !typed && kind === "all" ? similarEntries(catalog, rowTitle, 3) : [];

  const row = (e: CatalogEntry) => (
    <li key={e.id}>
      <button type="button" className="pick-row" aria-current={e.id === current || undefined} onClick={() => onPick(e.id)}>
        <span className="pick-kind">
          <Icon name={KIND_ICON[e.kind]} size={15} />
        </span>
        <span className="pick-name">
          <Marked text={e.name} query={query} />
        </span>
        <span className="pick-price num">{entryHint(e)}</span>
        {e.id === current && <Icon name="check" size={18} />}
      </button>
    </li>
  );

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="picker">
        <div className="picker-head">
          {onBack && (
            <button type="button" className="cb" aria-label="Indietro" onClick={onBack}>
              <Icon name="back" />
            </button>
          )}
          <strong>{title}</strong>
        </div>
        <label className="picker-search">
          <Icon name="search" size={18} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca nel listino" aria-label="Cerca nel listino" />
        </label>
        {present.length > 1 && (
          <div className="chips-row count" role="group" aria-label="Tipo di voce">
            <button type="button" className="chip-btn" aria-pressed={kind === "all"} onClick={() => setKind("all")}>
              Tutte {found.length}
            </button>
            {present.map((k) => (
              <button key={k} type="button" className="chip-btn" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {KIND_PLURAL[k]} {found.filter((e) => pickKind(e.kind) === k).length}
              </button>
            ))}
          </div>
        )}
        <div className="picker-list">
          {similar.length > 0 && (
            <>
              <span className="catalog-k">Simili a questa riga</span>
              <ul>{similar.map(row)}</ul>
              <span className="catalog-k">Tutte · A–Z</span>
            </>
          )}
          <ul>{shown.map(row)}</ul>
          {shown.length === 0 && <p className="muted choice-empty">Nessuna voce trovata.</p>}
        </div>
      </div>
    </Sheet>
  );
}
