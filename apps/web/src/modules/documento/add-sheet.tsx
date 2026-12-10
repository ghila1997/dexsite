"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import type { CatalogEntry } from "@/modules/listino/types";
import { rowFigures } from "@/modules/prezzi/calc";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import { LABOR_UNIT_PER, laborUnitOf, type PricingContext } from "@/modules/prezzi/pricing";
import { holdsMaterial, inferKind, KIND_ICON, kindText, type ItemKind } from "@/modules/listino/kind";
import { UnitSelect } from "@/modules/listino/unit-select";
import { normalizeUnit, perUnit, priceLabel, unitSymbol } from "@/modules/listino/units";
import { searchCatalog, stepQuantity } from "./add-search";
import { ZONE_LABELS, type Zone } from "./types";

/** Una riga nuova come esce dal pannello: si inserisce in cima alla scheda. */
export type NewRow = {
  title: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  materialCost: number | null;
  /** Tipo: dal listino, manodopera per ore e giornate, altrimenti dedotto dai valori. */
  kind: ItemKind;
  /** Con materiale e quale: dalla voce di listino scelta. */
  materialIncluded: boolean;
  includedMaterial: string | null;
  catalogItemId: string | null;
  room: string | null;
  /** Riga scritta a mano con il prezzo: salvala anche nel listino. */
  saveToCatalog: boolean;
};

type Choice =
  | { kind: "catalog"; entry: CatalogEntry }
  | { kind: "labor"; unit: "giornate" | "ore" }
  | { kind: "free"; title: string };

type Props = {
  zone: Zone;
  catalog: CatalogEntry[];
  pricing: PricingContext;
  /** Stanze gia' usate nelle voci. */
  rooms: string[];
  onAdd: (row: NewRow) => Promise<boolean>;
};

const showNum = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/** Il + verde in basso a destra: aggiunge nella scheda aperta (Voci, Attivita' o Note). */
export function AddFab(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="add-fab" aria-label={`Aggiungi in ${ZONE_LABELS[props.zone]}`} onClick={() => setOpen(true)}>
        <Icon name="plus" size={30} />
      </button>
      {open && (
        <Sheet title={`Aggiungi in ${ZONE_LABELS[props.zone]}`} onClose={() => setOpen(false)}>
          <AddFlow {...props} onClose={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}

function AddFlow({ zone, catalog, pricing, rooms, onAdd, onClose }: Props & { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [pick, setPick] = useState<Choice | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Il campo e' pronto appena si apre: si e' toccato + per scrivere.
  useEffect(() => {
    const f = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(f);
  }, []);

  async function addPlain(e: FormEvent) {
    e.preventDefault();
    const title = query.trim();
    if (!title) return;
    if (zone === "items") return setPick({ kind: "free", title });
    setBusy(true);
    const ok = await onAdd({ title, quantity: null, unit: null, unitPrice: null, materialCost: null, kind: "work", materialIncluded: false, includedMaterial: null, catalogItemId: null, room: null, saveToCatalog: false });
    setBusy(false);
    if (ok) onClose();
  }

  if (pick) return <QuantityStep pick={pick} pricing={pricing} rooms={rooms} catalog={catalog} onBack={() => setPick(null)} onAdd={onAdd} onClose={onClose} />;

  const found = zone === "items" ? searchCatalog(catalog, query) : [];
  const typed = query.trim();

  return (
    <div className="stack add-flow">
      <h2>{zone === "items" ? "Aggiungi una riga" : zone === "tasks" ? "Aggiungi un'attività" : "Aggiungi una nota"}</h2>
      <form className="search-field" onSubmit={addPlain}>
        <Icon name="search" size={20} />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={zone === "items" ? "Descrizione o ricerca nel listino" : "Descrizione"}
          aria-label={zone === "items" ? "Descrizione o ricerca nel listino" : "Descrizione"}
          enterKeyHint="done"
        />
        {query && (
          <button type="button" className="cb small-cb" aria-label="Svuota" onClick={() => setQuery("")}>
            <Icon name="close" size={16} />
          </button>
        )}
      </form>

      {zone !== "items" ? (
        <button type="button" className="btn" disabled={!typed || busy} onClick={(e) => void addPlain(e)}>
          {busy ? "Attendere…" : "Aggiungi"}
        </button>
      ) : (
        <>
          {!typed && (
            <div className="chips-row">
              <button type="button" className="chip-btn" onClick={() => setPick({ kind: "labor", unit: "giornate" })}>
                + Giornate{pricing.dailyRate !== null ? ` · ${formatEuro(pricing.dailyRate)}` : ""}
              </button>
              <button type="button" className="chip-btn" onClick={() => setPick({ kind: "labor", unit: "ore" })}>
                + Ore{pricing.hourlyRate !== null ? ` · ${formatEuro(pricing.hourlyRate)}` : ""}
              </button>
            </div>
          )}
          <ul className="suggest" aria-label={typed ? "Proposte" : "Il tuo listino"}>
            {!typed && found.length > 0 && <li className="field-label">Il tuo listino</li>}
            {typed && found.length > 0 && <li className="field-label">Dal tuo listino</li>}
            {found.map((c) => (
              <li key={c.id}>
                <button type="button" className="suggest-row" onClick={() => setPick({ kind: "catalog", entry: c })}>
                  <span className="kind-mark" title={kindText(c.kind, c.materialIncluded)}>
                    <Icon name={KIND_ICON[c.kind]} size={18} label={kindText(c.kind, c.materialIncluded)} />
                  </span>
                  <span className="settings-t">
                    <b>{c.name}</b>
                    <span className="muted">{catalogPriceText(c, pricing)}</span>
                  </span>
                  <Icon name="next" size={18} />
                </button>
              </li>
            ))}
            {typed && (
              <li>
                <button type="button" className="suggest-row" onClick={() => setPick({ kind: "free", title: typed })}>
                  <span className="cb small-cb" aria-hidden="true">
                    <Icon name="plus" size={16} />
                  </span>
                  <span className="settings-t">
                    <b>Aggiungi «{typed}»</b>
                    <span className="muted">nuova riga, fuori listino</span>
                  </span>
                </button>
              </li>
            )}
            {!typed && catalog.length === 0 && <li className="muted">Listino vuoto: inserisci la descrizione della riga.</li>}
          </ul>
        </>
      )}
    </div>
  );
}

function catalogPriceText(c: CatalogEntry, pricing: PricingContext): string {
  const per = perUnit(c.unit);
  if (c.price !== null) return `${formatEuro(c.price)}${per}`;
  if (c.materialCost !== null) return `acquisto ${formatEuro(c.materialCost)}${pricing.markup ? ` + ${showNum(pricing.markup)}%` : ""}${per}`;
  return "senza prezzo";
}

function QuantityStep({
  pick,
  pricing,
  rooms,
  catalog,
  onBack,
  onAdd,
  onClose,
}: {
  pick: Choice;
  pricing: PricingContext;
  rooms: string[];
  catalog: CatalogEntry[];
  onBack: () => void;
  onAdd: (row: NewRow) => Promise<boolean>;
  onClose: () => void;
}) {
  const base =
    pick.kind === "catalog"
      ? { title: pick.entry.name, unit: pick.entry.unit, unitPrice: pick.entry.price, materialCost: pick.entry.materialCost, catalogItemId: pick.entry.id }
      : pick.kind === "labor"
        ? { title: "Manodopera", unit: pick.unit, unitPrice: null, materialCost: null, catalogItemId: null }
        : { title: pick.title, unit: null, unitPrice: null, materialCost: null, catalogItemId: null };

  const [qtyText, setQtyText] = useState("1");
  const [unit, setUnit] = useState(base.unit ?? "");
  const [priceText, setPriceText] = useState("");
  const [room, setRoom] = useState<string | null>(null);
  const [otherRoom, setOtherRoom] = useState<string | null>(null);
  const [saveToCatalog, setSaveToCatalog] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const free = pick.kind === "free";
  const qty = parseDecimal(qtyText);
  const price = free ? parseDecimal(priceText) : base.unitPrice;
  const finalUnit = free ? normalizeUnit(unit) : base.unit || null;
  const figures = rowFigures({ quantity: qty ?? null, unit: finalUnit, unitPrice: price ?? null, materialCost: base.materialCost }, pricing);
  const labor = laborUnitOf(finalUnit);
  const unitWord = finalUnit ?? "";
  const sameName = free && catalog.some((c) => c.name.trim().toLowerCase() === base.title.trim().toLowerCase());

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (qty === undefined) return setError("Quantità non valida (es. 10 o 2,5).");
    if (price === undefined) return setError("Prezzo non valido (es. 12,50).");
    const chosenRoom = otherRoom !== null ? otherRoom.trim() || null : room;
    setBusy(true);
    const ok = await onAdd({
      title: base.title,
      quantity: qty,
      unit: finalUnit,
      unitPrice: price,
      materialCost: base.materialCost,
      kind: pick.kind === "catalog" ? pick.entry.kind : inferKind({ unit: finalUnit, unitPrice: price, materialCost: base.materialCost }),
      materialIncluded: pick.kind === "catalog" && holdsMaterial(pick.entry.kind) && pick.entry.materialIncluded,
      includedMaterial: pick.kind === "catalog" && holdsMaterial(pick.entry.kind) && pick.entry.materialIncluded ? pick.entry.includedMaterial : null,
      catalogItemId: base.catalogItemId,
      room: chosenRoom,
      saveToCatalog: free && saveToCatalog && price !== null && !sameName,
    });
    setBusy(false);
    if (ok) onClose();
  }

  const subtitle =
    pick.kind === "catalog"
      ? `Dal listino · ${catalogPriceText(pick.entry, pricing)}`
      : labor
        ? figures.price !== null
          ? `Tariffa ${formatEuro(figures.price)} al ${LABOR_UNIT_PER[labor]}`
          : `Tariffa a ${LABOR_UNIT_PER[labor]} non impostata (Impostazioni › Tariffe e ricarichi)`
        : "Riga nuova";

  return (
    <form className="form add-qty" onSubmit={submit} noValidate>
      <button type="button" className="link-btn back-link" onClick={onBack}>
        <Icon name="back" size={18} /> Indietro
      </button>
      <div>
        <h2>{base.title}</h2>
        <p className="muted">{subtitle}</p>
      </div>

      <div className="stack-xs">
        <span className="field-label">{labor ? `Quante ${unitWord}?` : finalUnit ? `Quantità (${unitSymbol(finalUnit)})` : "Quantità"}</span>
        <div className="qty-stepper">
          <button type="button" className="cb" aria-label="Meno" onClick={() => setQtyText(showNum(stepQuantity(qty ?? null, -1)))}>
            <span aria-hidden="true" className="minus">−</span>
          </button>
          <input value={qtyText} onChange={(e) => setQtyText(e.target.value)} inputMode="decimal" placeholder="—" aria-label="Quantità" />
          <button type="button" className="cb" aria-label="Più" onClick={() => setQtyText(showNum(stepQuantity(qty ?? null, 1)))}>
            <Icon name="plus" size={20} />
          </button>
        </div>
      </div>

      {free && (
        <div className="fields">
          <label>
            Unità
            <UnitSelect value={unit} onChange={setUnit} kind={null} />
          </label>
          <label>
            Prezzo {priceLabel(finalUnit)}
            <input value={priceText} onChange={(e) => setPriceText(e.target.value)} inputMode="decimal" placeholder="facoltativo" />
          </label>
        </div>
      )}

      <div className="stack-xs">
        <span className="field-label">Ambiente</span>
        <div className="chips-row">
          <button type="button" className="chip-btn" aria-pressed={otherRoom === null && room === null} onClick={() => { setRoom(null); setOtherRoom(null); }}>
            Generale
          </button>
          {rooms.map((r) => (
            <button key={r} type="button" className="chip-btn" aria-pressed={otherRoom === null && room === r} onClick={() => { setRoom(r); setOtherRoom(null); }}>
              {r}
            </button>
          ))}
          <button type="button" className="chip-btn" aria-pressed={otherRoom !== null} onClick={() => setOtherRoom("")}>
            + Altra
          </button>
        </div>
        {otherRoom !== null && <input value={otherRoom} onChange={(e) => setOtherRoom(e.target.value)} placeholder="es. Cucina, Facciata" aria-label="Nome dell'ambiente" autoFocus />}
      </div>

      {free && price !== null && price !== undefined && !sameName && (
        <label className="check-row">
          <span>Salva anche nel listino</span>
          <input type="checkbox" checked={saveToCatalog} onChange={(e) => setSaveToCatalog(e.target.checked)} />
        </label>
      )}

      <div className="pl strong add-total">
        <span className="muted">{figures.qty !== null && figures.price !== null ? `${showNum(figures.qty)} × ${formatEuro(figures.price)}` : "Totale riga"}</span>
        <span className="num">{figures.revenue !== null ? formatEuro(figures.revenue) : "—"}</span>
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? "Attendere…" : "Aggiungi la riga"}
      </button>
    </form>
  );
}
