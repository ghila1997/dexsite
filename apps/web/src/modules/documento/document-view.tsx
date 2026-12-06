"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { Database } from "@/lib/supabase/database.types";
import type { CatalogEntry } from "@/modules/listino/types";
import { rowFigures, summarize } from "@/modules/prezzi/calc";
import { withSynonym } from "@/modules/listino/synonyms";
import { formatEuro, formatPct, parseDecimal } from "@/modules/prezzi/format";
import { LABOR_UNIT_LABEL, LABOR_UNIT_PER, type PricingContext } from "@/modules/prezzi/pricing";
import { catalogPatchFromRow } from "@/modules/listino/sync";
import { groupByRoom, roomKey, shouldGroup } from "./group";
import { moveItem } from "./order";
import { ZONES, ZONE_LABELS, type DocItem, type Zone } from "./types";

type ItemUpdate = Database["public"]["Tables"]["inspection_items"]["Update"];

type Props = {
  inspectionId: string;
  items: DocItem[];
  catalog: CatalogEntry[];
  /** Ricarico, tariffa e arrotondamento: del preventivo se esiste, altrimenti del profilo. */
  pricing: PricingContext;
  /** Quanto costa un'ora all'artigiano: serve solo al margine. */
  laborCost: number | null;
};

export function DocumentView({ inspectionId, items, catalog, pricing, laborCost }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  // Il raggruppamento e' una vista scelta dall'utente: di default nessuno.
  const [groupBy, setGroupBy] = useState<"none" | "room">("none");
  const grouped = groupBy === "room";

  async function update(id: string, patch: ItemUpdate, touched = true) {
    setError(null);
    const { error: err } = await createClient()
      .from("inspection_items")
      .update(touched ? { ...patch, touched: true } : patch)
      .eq("id", id);
    if (err) return setError("Non riesco a salvare la modifica. Riprova.");
    router.refresh();
  }

  async function reorder(zone: Zone, id: string, direction: "up" | "down") {
    const target = items.find((i) => i.id === id);
    let rows = items.filter((i) => i.zone === zone);
    // Con il raggruppamento attivo si riordina dentro il gruppo, non tra gruppi diversi.
    if (zone === "items" && grouped && target && shouldGroup(rows)) {
      rows = rows.filter((i) => roomKey(i.room) === roomKey(target.room));
    }
    const moves = moveItem(rows, id, direction);
    if (moves.length === 0) return;
    setError(null);
    const supabase = createClient();
    const results = await Promise.all(
      moves.map((m) =>
        supabase.from("inspection_items").update({ sort_order: m.sortOrder, touched: true }).eq("id", m.id),
      ),
    );
    if (results.some((r) => r.error)) return setError("Non riesco a spostare la riga. Riprova.");
    router.refresh();
  }

  async function add(zone: Zone, title: string) {
    setError(null);
    const max = items.filter((i) => i.zone === zone).reduce((m, i) => Math.max(m, i.sortOrder), 0);
    const { error: err } = await createClient()
      .from("inspection_items")
      .insert({ inspection_id: inspectionId, zone, title, sort_order: max + 1000, touched: true });
    if (err) return setError("Non riesco ad aggiungere la riga. Riprova.");
    router.refresh();
  }

  /**
   * Abbina una riga a una voce del listino: i valori si copiano (se il listino cambia, la riga no);
   * un valore che manca nel listino non cancella quello gia' sulla riga. Il nome detto diventa sinonimo,
   * cosi' la prossima volta l'abbinamento e' automatico.
   */
  async function linkCatalog(item: DocItem, entryId: string) {
    const entry = catalog.find((c) => c.id === entryId);
    if (!entry) return;
    const synonyms = withSynonym(entry, item.title);
    if (synonyms) {
      await createClient().from("catalog_items").update({ synonyms }).eq("id", entry.id);
    }
    await update(item.id, {
      catalog_item_id: entry.id,
      catalog_guess_id: null,
      unit_price: entry.price ?? item.unitPrice,
      material_cost: entry.materialCost ?? item.materialCost,
      labor_hours: entry.laborHours ?? item.laborHours,
      unit: item.unit ?? entry.unit,
    });
  }

  /** Spunta "Aggiorna anche nel listino": solo se l'utente la sceglie, mai da sola. */
  async function syncCatalog(entryId: string, row: { unitPrice: number | null; materialCost: number | null; unit: string | null }) {
    const { error: err } = await createClient().from("catalog_items").update(catalogPatchFromRow(row)).eq("id", entryId);
    if (err) setError("Riga salvata, ma non riesco ad aggiornare il listino. Riprova.");
  }

  async function saveToCatalog(item: DocItem) {
    setError(null);
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("catalog_items")
      .insert({
        name: item.title,
        unit: item.unit,
        price: item.unitPrice,
        material_cost: item.materialCost,
        labor_hours: item.laborHours,
      })
      .select("id")
      .single();
    if (err?.code === "23505") {
      return setError(`Nel listino c'è già una voce "${item.title}": abbinala dal menu "Dal listino".`);
    }
    if (err || !data) return setError("Non riesco a salvare nel listino. Riprova.");
    await update(item.id, { catalog_item_id: data.id });
  }

  return (
    <section className="stack" aria-label="Documento del sopralluogo">
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {ZONES.map((zone) => {
        const rows = items.filter((i) => i.zone === zone).sort((a, b) => a.sortOrder - b.sortOrder);
        const renderRow = (item: DocItem) => (
          <ItemRow
            key={item.id}
            item={item}
            voci={items.filter((i) => i.zone === "items")}
            catalog={catalog}
            pricing={pricing}
            onUpdate={update}
            onMove={(dir) => reorder(zone, item.id, dir)}
            onLinkCatalog={(entryId) => linkCatalog(item, entryId)}
            onSaveToCatalog={() => saveToCatalog(item)}
            onSyncCatalog={syncCatalog}
          />
        );
        return (
          <div key={zone} className="stack">
            <div className="row">
              <h2>{ZONE_LABELS[zone]}</h2>
              {zone === "items" && rows.length > 0 && (
                <label className="inline-label">
                  Raggruppa per
                  <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as "none" | "room")}>
                    <option value="none">nessuno</option>
                    <option value="room">ambiente</option>
                  </select>
                </label>
              )}
            </div>
            {zone === "items" && rows.length > 0 && <Totals items={items} pricing={pricing} laborCost={laborCost} />}
            {rows.length === 0 && <p className="muted">Nessuna riga.</p>}
            {zone === "items" && grouped && shouldGroup(rows) ? (
              groupByRoom(rows).map((g) => (
                <div key={g.key || "generale"} className="stack">
                  <h3 className="room-title">{g.label}</h3>
                  <ul className="list">{g.items.map(renderRow)}</ul>
                </div>
              ))
            ) : (
              <ul className="list">{rows.map(renderRow)}</ul>
            )}
            <AddRow zone={zone} onAdd={add} />
          </div>
        );
      })}
    </section>
  );
}

/** Totale, costi e margine: solo per l'artigiano, mai nel preventivo. */
function Totals({ items, pricing, laborCost }: { items: DocItem[]; pricing: PricingContext; laborCost: number | null }) {
  const s = summarize(items, pricing, laborCost);
  return (
    <div className="totals card">
      <div className="row">
        <span>Totale</span>
        <strong className="push">{formatEuro(s.revenue)}</strong>
      </div>
      <div className="row muted">
        <span>{s.laborWithoutCost ? "Costi dei materiali" : `Costi (materiali ${formatEuro(s.materials)}, manodopera ${formatEuro(s.labor)})`}</span>
        <span className="push">{formatEuro(s.cost)}</span>
      </div>
      {!s.laborWithoutCost && (
        <div className="row">
          <span>Margine</span>
          <strong className="push">
            {formatEuro(s.margin)}
            {s.marginPct !== null ? ` · ${formatPct(s.marginPct)}` : ""}
          </strong>
        </div>
      )}
      {s.unpriced > 0 && (
        <span className="muted">
          {s.unpriced} {s.unpriced === 1 ? "voce" : "voci"} senza prezzo
        </span>
      )}
      {s.missingQuantity.map((m) => (
        <span key={m.id} className="muted">
          {m.title}: mancano le ore o giornate, per ora fuori dal totale
        </span>
      ))}
      {s.missingRate.map((m) => (
        <span key={m.id} className="muted">
          {m.title}: manca la tariffa a {LABOR_UNIT_PER[m.kind]} (nel listino o nel preventivo)
        </span>
      ))}
      <span className="muted">Visibile solo a te.</span>
    </div>
  );
}

function AddRow({ zone, onAdd }: { zone: Zone; onAdd: (zone: Zone, title: string) => Promise<void> }) {
  const [title, setTitle] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = title.trim();
    if (!value) return;
    await onAdd(zone, value);
    setTitle("");
  }
  return (
    <form className="inline-form" onSubmit={submit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Aggiungi una riga" aria-label={`Aggiungi in ${ZONE_LABELS[zone]}`} />
      <button type="submit" className="secondary">
        +
      </button>
    </form>
  );
}

type RowProps = {
  item: DocItem;
  voci: DocItem[];
  catalog: CatalogEntry[];
  pricing: PricingContext;
  onUpdate: (id: string, patch: ItemUpdate, touched?: boolean) => Promise<void>;
  onMove: (direction: "up" | "down") => void;
  onLinkCatalog: (entryId: string) => Promise<void>;
  onSaveToCatalog: () => Promise<void>;
  onSyncCatalog: (entryId: string, row: { unitPrice: number | null; materialCost: number | null; unit: string | null }) => Promise<void>;
};

function ItemRow({ item, voci, catalog, pricing, onUpdate, onMove, onLinkCatalog, onSaveToCatalog, onSyncCatalog }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    if (!title) return setError("Il titolo non può essere vuoto.");
    const quantity = parseDecimal(String(f.get("quantity") ?? ""));
    const unitPrice = parseDecimal(String(f.get("unit_price") ?? ""));
    const materialCost = parseDecimal(String(f.get("material_cost") ?? ""));
    if ([quantity, unitPrice, materialCost].includes(undefined)) {
      return setError("Quantità, prezzo e prezzo d'acquisto devono essere numeri (es. 12,50).");
    }
    const linked = String(f.get("linked") ?? "") || null;
    const blocks = f.get("blocks") === "on";
    if (blocks && !linked) return setError("Per bloccare il prezzo scegli a quale voce collegare l'attività.");

    const unit = String(f.get("unit") ?? "").trim() || null;
    if (item.zone === "items" && item.catalogItemId && f.get("sync_catalog") === "on") {
      await onSyncCatalog(item.catalogItemId, { unitPrice: unitPrice ?? null, materialCost: materialCost ?? null, unit });
    }
    await onUpdate(item.id, {
      title,
      detail: String(f.get("detail") ?? "").trim() || null,
      visibility: f.get("visibility") === "internal" ? "internal" : "pdf",
      ...(item.zone === "items"
        ? {
            room: String(f.get("room") ?? "").trim() || null,
            quantity: quantity ?? null,
            unit,
            unit_price: unitPrice ?? null,
            material_cost: materialCost ?? null,
          }
        : {}),
      ...(item.zone === "tasks" ? { linked_item_id: linked, blocks_price: blocks } : {}),
    });
    setEditing(false);
  }

  if (editing) {
    return (
      <li className="card">
        <form className="form" onSubmit={save} noValidate>
          <label>
            Titolo
            <input name="title" defaultValue={item.title} />
          </label>
          <label>
            Dettaglio
            <input name="detail" defaultValue={item.detail ?? ""} />
          </label>
          {item.zone === "items" && (
            <>
              <label>
                Stanza o gruppo (facoltativo)
                <input name="room" defaultValue={item.room ?? ""} />
              </label>
              <div className="row">
                <label>
                  Quantità
                  <input name="quantity" inputMode="decimal" defaultValue={item.quantity ?? ""} />
                </label>
                <label>
                  Unità
                  <input name="unit" defaultValue={item.unit ?? ""} placeholder="mq, ml, pz…" />
                </label>
              </div>
              <label>
                Prezzo d&apos;acquisto per unità (€, facoltativo)
                <input name="material_cost" inputMode="decimal" defaultValue={item.materialCost ?? ""} />
              </label>
              <label>
                Prezzo al cliente per unità (€)
                <input
                  name="unit_price"
                  inputMode="decimal"
                  defaultValue={item.unitPrice ?? ""}
                  placeholder={item.spokenPrice !== null ? `detto: ${item.spokenPrice}` : "vuoto = calcolato"}
                />
              </label>
              <span className="muted">
                Se lo scrivi resta fisso. Vuoto: si calcola dal prezzo d&apos;acquisto più il ricarico del preventivo, o dalla tariffa a ora o a giornata per le voci a ore o a giornate.
              </span>
              {item.catalogItemId && (
                <label className="check">
                  <input type="checkbox" name="sync_catalog" /> Aggiorna anche nel listino (prezzi e unità come qui)
                </label>
              )}
            </>
          )}
          <label>
            Nel preventivo
            <select name="visibility" defaultValue={item.visibility}>
              <option value="pdf">Compare nel PDF</option>
              <option value="internal">Nota interna</option>
            </select>
          </label>
          {item.zone === "tasks" && (
            <>
              <label>
                Collegata alla voce
                <select name="linked" defaultValue={item.linkedItemId ?? ""}>
                  <option value="">— nessuna —</option>
                  {voci.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title}
                      {v.room ? ` (${v.room})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input type="checkbox" name="blocks" defaultChecked={item.blocksPrice} /> Blocca il prezzo della voce finché non è fatta
              </label>
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button type="submit">Salva</button>
          <button type="button" className="link" onClick={() => setEditing(false)}>
            Annulla
          </button>
        </form>
      </li>
    );
  }

  const linkedTitle = item.linkedItemId ? voci.find((v) => v.id === item.linkedItemId)?.title : null;
  const figures = rowFigures(item, pricing, null);
  const guess = !item.catalogItemId && item.catalogGuessId ? catalog.find((c) => c.id === item.catalogGuessId) : undefined;

  return (
    <li id={`item-${item.id}`} className={item.excluded ? "card excluded" : "card"}>
      <div className="row">
        {item.zone === "tasks" && (
          <input
            type="checkbox"
            className="tick"
            checked={item.done}
            aria-label="Fatta"
            onChange={(e) => void onUpdate(item.id, { done: e.target.checked }, false)}
          />
        )}
        <strong className={item.done ? "done" : undefined}>{item.title}</strong>
        {item.zone === "items" && figures.revenue !== null && <strong className="push">{formatEuro(figures.revenue)}</strong>}
      </div>
      <div className="chips">
        {item.room && <span className="chip">{item.room}</span>}
        {item.quantity !== null && (
          <span className="chip num">
            {item.quantity} {item.unit ?? ""}
          </span>
        )}
        {item.zone === "items" && figures.price !== null && item.quantity !== null && (
          <span className="chip">{formatEuro(figures.price)} cad.</span>
        )}
        {item.zone === "items" && figures.source === "markup" && item.materialCost !== null && (
          <span className="chip">
            acquisto {formatEuro(item.materialCost)}
            {pricing.markup ? ` + ${String(pricing.markup).replace(".", ",")}%` : ", al costo"}
          </span>
        )}
        {item.zone === "items" && figures.source === "rate" && (
          <span className="chip">
            tariffa {formatEuro(figures.price!)}/{LABOR_UNIT_PER[figures.laborKind ?? "hour"]}
          </span>
        )}
        {item.zone === "items" && figures.laborKind && figures.qty !== null && figures.price === null && (
          <span className="chip warn">manca la tariffa a {LABOR_UNIT_PER[figures.laborKind]}</span>
        )}
        {item.zone === "items" && figures.laborKind && figures.qty === null && (
          <span className="chip warn">mancano le {LABOR_UNIT_LABEL[figures.laborKind]}</span>
        )}
        {item.spokenPrice !== null && <span className="chip warn">detto: {formatEuro(item.spokenPrice)}</span>}
        {item.catalogItemId && <span className="chip">listino</span>}
        {item.zone === "items" && !item.catalogItemId && !guess && catalog.length > 0 && <span className="chip">non in listino</span>}
        {item.visibility === "internal" && <span className="chip">interna</span>}
        {item.excluded && <span className="chip">esclusa</span>}
        {item.blocksPrice && <span className="chip warn">blocca il prezzo{linkedTitle ? `: ${linkedTitle}` : ""}</span>}
        {item.touched && <span className="chip">modificata</span>}
      </div>
      {item.detail && <span className="muted">{item.detail}</span>}
      {guess && (
        <div className="guess">
          <span>
            Forse: <strong>{guess.name}</strong>
            {guess.price !== null ? ` (${formatEuro(guess.price)}${guess.unit ? "/" + guess.unit : ""})` : ""}?
          </span>
          <button type="button" className="secondary" onClick={() => void onLinkCatalog(guess.id)}>
            Sì
          </button>
          <button type="button" className="secondary" onClick={() => void onUpdate(item.id, { catalog_guess_id: null }, false)}>
            No
          </button>
        </div>
      )}
      <div className="actions">
        <button type="button" className="secondary" onClick={() => setEditing(true)}>
          Modifica
        </button>
        <button type="button" className="secondary" aria-label="Sposta su" onClick={() => onMove("up")}>
          ↑
        </button>
        <button type="button" className="secondary" aria-label="Sposta giù" onClick={() => onMove("down")}>
          ↓
        </button>
        <select
          aria-label="Sposta in un'altra zona"
          value=""
          onChange={(e) => e.target.value && void onUpdate(item.id, { zone: e.target.value })}
        >
          <option value="">Sposta in…</option>
          {ZONES.filter((z) => z !== item.zone).map((z) => (
            <option key={z} value={z}>
              {ZONE_LABELS[z]}
            </option>
          ))}
        </select>
        {item.zone === "items" && (
          <>
            <button type="button" className="secondary" onClick={() => void onUpdate(item.id, { excluded: !item.excluded })}>
              {item.excluded ? "Includi" : "Escludi"}
            </button>
            {catalog.length > 0 && (
              <select aria-label="Abbina a una voce del listino" value="" onChange={(e) => e.target.value && void onLinkCatalog(e.target.value)}>
                <option value="">Dal listino…</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ·{" "}
                    {c.price !== null ? formatEuro(c.price) : c.materialCost !== null ? `acquisto ${formatEuro(c.materialCost)}` : "da prezzare"}
                    {c.unit ? `/${c.unit}` : ""}
                  </option>
                ))}
              </select>
            )}
            {!item.catalogItemId && (
              <button type="button" className="secondary" onClick={() => void onSaveToCatalog()}>
                Salva nel listino
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}
