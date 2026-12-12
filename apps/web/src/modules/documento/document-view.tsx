"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { addDays, dueLabel, romeDay } from "@/modules/stato/due";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { Database } from "@/lib/supabase/database.types";
import type { CatalogEntry } from "@/modules/listino/types";
import { rowFigures } from "@/modules/prezzi/calc";
import { withSynonym } from "@/modules/listino/synonyms";
import { KIND_ICON, PICK_KINDS, holdsMaterial, kindText, pickKind, type ItemKind } from "@/modules/listino/kind";
import { CatalogPicker, entryHint } from "./catalog-picker";
import { normalizeUnit, perUnit, priceLabel, quantityLabel, sameUnit, unitSymbol } from "@/modules/listino/units";
import { UnitSelect } from "@/modules/listino/unit-select";
import { catalogPatchFromRow } from "@/modules/listino/catalog-sync";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import { LABOR_UNIT_LABEL, LABOR_UNIT_PER, effectivePrice, isBelowCost, laborUnitOf, needsPurchaseCost, round2, type PricingContext } from "@/modules/prezzi/pricing";
import { materialPerUnit, materialTotal } from "./material-cost";
import { draftLaborRate, liveTotal, type RowDraft } from "./live-total";
import { NO_LABOR_TOTAL, isManualTotal, laborAmount, laborBucket, laborHours, laborRateOf, needsLaborTime, toHours, workTimeText, type LaborTotal } from "@/modules/prezzi/labor";
import { LaborCard } from "./labor-card";
import { groupByRoom, roomsOf, shouldGroup } from "./group";
import { placeItem } from "./order";
import { GestureBody, RowHandle, useRowGestures, type RowGesture, type SwipeAction } from "@/modules/aspetto/row-gestures";
import { useUndo } from "@/modules/aspetto/undo";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { ActionMenu, ConfirmView, type Action } from "@/modules/aspetto/action-pop";
import { ChoicePop } from "@/modules/aspetto/choice-pop";
import { PopShell, usePopPlace } from "@/modules/aspetto/pop-shell";
import { placePop, type Place } from "@/modules/aspetto/pop-place";
import { deleteItem } from "@/modules/stato/remove";
import { ZONES, ZONE_LABELS, type DocItem, type Zone } from "./types";
import { AddFab, type NewRow } from "./add-sheet";
import { AddPhotoButton, PhotoError, PhotosTab, PhotoThumbs, usePhotoCount } from "@/modules/foto/photos";

type ItemUpdate = Database["public"]["Tables"]["inspection_items"]["Update"];

type Props = {
  inspectionId: string;
  items: DocItem[];
  catalog: CatalogEntry[];
  /** Ricarico, tariffe e arrotondamento: del preventivo se esiste, altrimenti quelli con cui nascera'. */
  pricing: PricingContext;
  /** Elenco dei vocali, nella scheda "Vocali". */
  notes: ReactNode;
  notesCount: number;
  /** Numero di ogni riga come nel PDF (vedi lineNumbers); le righe che non vanno al cliente non ci sono. */
  numbers: Record<string, number>;
  /** Sopralluogo chiuso (preventivo inviato): le righe "Lavori" si leggono e basta; attivita' e note restano libere. */
  locked?: boolean;
  /** In cima a "Lavori" quando e' bloccato: perche' e come sbloccarlo. */
  lockedNotice?: ReactNode;
  /** La manodopera generale scritta a mano (o detta "per fare tutto"); vuota = somma dei tempi delle voci. */
  laborTotal?: LaborTotal;
  /** Numero della riga Manodopera nel PDF. */
  laborNumber?: number;
};

type Tab = Zone | "photos" | "notes";

/** Numero nei campi con la virgola, come lo scrive un italiano. */
const showNum = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
const TABS: { key: Tab; label: string }[] = [
  { key: "items", label: "Lavori" },
  { key: "tasks", label: "Attività" },
  { key: "context", label: "Note" },
  { key: "photos", label: "Foto" },
  { key: "notes", label: "Vocali" },
];

export function DocumentView({ inspectionId, items, catalog, pricing, notes, notesCount, numbers, locked = false, lockedNotice, laborTotal = NO_LABOR_TOTAL, laborNumber }: Props) {
  const refreshData = useRefreshData();
  const [error, setError] = useState<string | null>(null);
  // Il raggruppamento e' una vista scelta dall'utente: di default nessuno.
  const [groupBy, setGroupBy] = useState<"none" | "room">("none");
  const grouped = groupBy === "room";
  const [tab, setTab] = useState<Tab>("items");

  // Un link "#item-..." (dagli avvisi del preventivo) apre la scheda giusta e porta alla riga.
  // Ogni link si segue una volta sola: gli aggiornamenti della pagina non devono riportare indietro la scheda.
  const handledHash = useRef<string | null>(null);
  useEffect(() => {
    function openFromHash() {
      const hash = window.location.hash;
      if (hash === handledHash.current) return;
      const id = hash.startsWith("#item-") ? hash.slice(6) : null;
      const target = id ? items.find((i) => i.id === id) : undefined;
      if (!target) return;
      handledHash.current = hash;
      setTab(target.zone);
      requestAnimationFrame(() => document.getElementById(`item-${target.id}`)?.scrollIntoView({ block: "center" }));
    }
    const frame = requestAnimationFrame(openFromHash);
    window.addEventListener("hashchange", openFromHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, [items]);

  async function update(id: string, patch: ItemUpdate, touched = true) {
    setError(null);
    const { error: err } = await createClient()
      .from("inspection_items")
      .update(touched ? { ...patch, touched: true } : patch)
      .eq("id", id);
    if (err) return setError("Impossibile salvare la modifica. Riprova.");
    refreshData();
  }

  // Gesti: righe eliminate e nuovo ordine mostrati subito, prima che la pagina si ricarichi.
  const { show: showUndo, toast } = useUndo();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [placed, setPlaced] = useState<{ base: DocItem[]; order: Record<string, number> } | null>(null);
  const order = placed?.base === items ? placed.order : {};
  const sortOf = (i: DocItem) => order[i.id] ?? i.sortOrder;

  /** Trascinamento finito: la riga va alla posizione `toIndex` del suo elenco (con "Per ambiente", del suo gruppo). */
  async function reorder(list: DocItem[], id: string, toIndex: number) {
    const moves = placeItem(list.map((i) => ({ id: i.id, sortOrder: sortOf(i) })), id, toIndex);
    if (moves.length === 0) return;
    setPlaced({ base: items, order: { ...order, ...Object.fromEntries(moves.map((m) => [m.id, m.sortOrder])) } });
    setError(null);
    const supabase = createClient();
    const results = await Promise.all(
      moves.map((m) =>
        supabase.from("inspection_items").update({ sort_order: m.sortOrder, touched: true }).eq("id", m.id),
      ),
    );
    if (results.some((r) => r.error)) {
      setPlaced(null);
      return setError("Impossibile spostare la riga. Riprova.");
    }
    refreshData();
  }

  // Scorri a sinistra su una riga o una nota: prima la conferma, sotto la riga, come per ogni eliminazione.
  const [asking, setAsking] = useState<{ item: DocItem; place: Place } | null>(null);
  function askDelete(item: DocItem) {
    const row = document.getElementById(`item-${item.id}`);
    if (row) setAsking({ item, place: placePop(row.getBoundingClientRect(), window.innerWidth, window.innerHeight) });
  }
  const deleteConfirm = useMemo(() => {
    if (!asking) return null;
    const { item } = asking;
    return {
      question: `Eliminare «${item.title}»?`,
      lines: ["Non verrà ricreata dai vocali successivi"],
      button: "Elimina",
      run: async () => {
        await deleteItem(createClient(), { id: item.id, inspectionId, zone: item.zone, title: item.title });
        setHidden((h) => new Set(h).add(item.id));
        refreshData();
      },
    };
  }, [asking, inspectionId, refreshData]);

  /** Azioni dello scorrimento per zona; sui Lavori di un preventivo bloccato niente. */
  function swipeFor(item: DocItem): { left: SwipeAction | null; right: SwipeAction | null } {
    if (item.zone === "tasks") {
      const tomorrow = addDays(romeDay(new Date()), 1);
      return {
        right: {
          label: item.done ? "Da fare" : "Fatta",
          icon: item.done ? "back" : "check",
          tone: "ok",
          run: () => {
            void update(item.id, { done: !item.done }, false);
            showUndo(item.done ? "Di nuovo da fare" : "Fatta", () => void update(item.id, { done: item.done }, false));
          },
        },
        left: {
          label: "Domani",
          icon: "clock",
          tone: "info",
          run: () => {
            void update(item.id, { due_date: tomorrow });
            showUndo("Spostata a domani", () => void update(item.id, { due_date: item.dueDate ?? null, due_time: item.dueTime ?? null }));
          },
        },
      };
    }
    if (locked && item.zone === "items") return { left: null, right: null };
    return { left: { label: "Elimina", icon: "trash", tone: "danger", run: () => askDelete(item) }, right: null };
  }

  /** Riga nuova dal pulsante +: va in cima alla scheda, dove la si vede subito. */
  async function add(zone: Zone, row: NewRow): Promise<boolean> {
    setError(null);
    const supabase = createClient();
    let catalogItemId = row.catalogItemId;
    if (row.saveToCatalog) {
      const { data } = await supabase
        .from("catalog_items")
        .insert({ name: row.title, kind: row.kind, unit: row.unit, price: row.unitPrice, material_cost: row.materialCost })
        .select("id")
        .single();
      // Se non si salva nel listino (nome gia' presente, rete) la riga si aggiunge lo stesso.
      catalogItemId = data?.id ?? null;
    }
    const min = items.filter((i) => i.zone === zone).reduce((m, i) => Math.min(m, i.sortOrder), 0);
    const { error: err } = await supabase.from("inspection_items").insert({
      inspection_id: inspectionId,
      zone,
      title: row.title,
      sort_order: min - 1000,
      touched: true,
      quantity: row.quantity,
      unit: row.unit,
      unit_price: row.unitPrice,
      material_cost: row.materialCost,
      kind: zone === "items" ? row.kind : null,
      included_material: zone === "items" ? row.includedMaterial : null,
      material_included: zone === "items" && row.materialIncluded,
      catalog_item_id: catalogItemId,
      room: row.room,
      ...(zone === "context" ? { visibility: "internal" } : {}),
    });
    if (err) {
      setError("Impossibile aggiungere la riga. Riprova.");
      return false;
    }
    refreshData();
    return true;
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
      kind: entry.kind,
      unit_price: entry.price ?? item.unitPrice,
      material_cost: entry.materialCost ?? item.materialCost,
      unit: item.unit ?? entry.unit,
      // Il materiale compreso detto resta; se manca si prende quello del listino.
      material_included: holdsMaterial(entry.kind) && (item.materialIncluded || entry.materialIncluded),
      included_material: holdsMaterial(entry.kind) ? (item.includedMaterial ?? (entry.materialIncluded ? entry.includedMaterial : null)) : null,
    });
  }

  /** "Aggiorna anche nel listino": scrive sulla voce collegata; null se riuscito, altrimenti il messaggio. */
  async function updateCatalog(entryId: string, patch: Database["public"]["Tables"]["catalog_items"]["Update"]): Promise<string | null> {
    const { error: err } = await createClient().from("catalog_items").update(patch).eq("id", entryId);
    return err ? "Impossibile aggiornare il listino. Riprova." : null;
  }

  async function saveToCatalog(item: DocItem) {
    setError(null);
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("catalog_items")
      .insert({
        name: item.title,
        kind: item.kind,
        unit: item.unit,
        price: item.unitPrice,
        material_cost: item.materialCost,
        included_material: holdsMaterial(item.kind) ? item.includedMaterial : null,
        material_included: holdsMaterial(item.kind) && item.materialIncluded,
      })
      .select("id")
      .single();
    if (err?.code === "23505") {
      return setError(`Nel listino esiste già «${item.title}»: sceglila da «Cambia» o «Prendi dal listino» nella riga.`);
    }
    if (err || !data) return setError("Impossibile salvare nel listino. Riprova.");
    await update(item.id, { catalog_item_id: data.id });
  }

  /**
   * "Non e' questa": l'abbinamento al listino era sbagliato. La riga perde i valori copiati dal listino (quelli scritti
   * a mano dopo restano) e tiene il suo titolo: le parole dette salvate sono la trascrizione grezza del vocale
   * ("traprese schuco e così via"), non un titolo. Non impara nessun sinonimo.
   */
  async function unlinkCatalog(item: DocItem) {
    const entry = catalog.find((c) => c.id === item.catalogItemId);
    await update(item.id, {
      catalog_item_id: null,
      catalog_guess_id: null,
      unit_price: entry && item.unitPrice === entry.price ? null : item.unitPrice,
      material_cost: entry && item.materialCost === entry.materialCost ? null : item.materialCost,
      ...(entry && entry.materialIncluded && item.materialIncluded && item.includedMaterial === entry.includedMaterial
        ? { material_included: false, included_material: null }
        : {}),
    });
  }

  const photoCount = usePhotoCount();
  const shown = items.filter((i) => !hidden.has(i.id));
  const count = (t: Tab) => (t === "notes" ? notesCount : t === "photos" ? photoCount : shown.filter((i) => i.zone === t).length);
  const zone = tab === "notes" || tab === "photos" ? null : tab;
  const rows = zone ? shown.filter((i) => i.zone === zone).sort((a, b) => sortOf(a) - sortOf(b)) : [];
  const canDrag = !(locked && zone === "items");
  const renderList = (list: DocItem[]) => (
    <GestureList list={list} canDrag={canDrag} onMove={(id, to) => void reorder(list, id, to)} swipe={swipeFor} render={renderRow} />
  );
  const renderRow = (item: DocItem, g: RowGesture) => (
    <ItemRow
      key={item.id}
      g={g}
      item={item}
      number={numbers[item.id]}
      locked={locked && item.zone === "items"}
      voci={items.filter((i) => i.zone === "items")}
      catalog={catalog}
      pricing={pricing}
      onUpdate={update}
      onLinkCatalog={(entryId) => linkCatalog(item, entryId)}
      onSaveToCatalog={(values) => saveToCatalog(values ? { ...item, ...values } : item)}
      onUpdateCatalog={updateCatalog}
      onUnlinkCatalog={() => unlinkCatalog(item)}
      onDelete={async () => {
        await deleteItem(createClient(), { id: item.id, inspectionId, zone: item.zone, title: item.title });
        refreshData();
      }}
      laborManual={isManualTotal(laborTotal)}
    />
  );

  return (
    <section className="stack" aria-label="Documento del sopralluogo">
      <div className="tabs doc-tabs" role="tablist" aria-label="Parti del sopralluogo">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls="tab-panel"
            className="tab"
            onClick={() => setTab(t.key)}
          >
            {t.label}
            {count(t.key) > 0 && <span className="tab-n">{count(t.key)}</span>}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="stack">
        {tab === "photos" ? (
          <PhotosTab />
        ) : zone === null ? (
          notes
        ) : (
          <>
            {zone === "items" && rows.length > 0 && (
              <ChoicePop
                title="Raggruppa le righe"
                className="choice-chip"
                options={[
                  { value: "none", label: "Nessun gruppo" },
                  { value: "room", label: "Per ambiente" },
                ]}
                current={groupBy}
                onPick={(v) => setGroupBy(v as "none" | "room")}
              >
                {grouped ? "Per ambiente" : "Raggruppa"} <Icon name="chevron" size={16} />
              </ChoicePop>
            )}
            {zone === "items" && locked && lockedNotice}
            {rows.length === 0 && <p className="muted empty">Nessuna riga in {ZONE_LABELS[zone]}.</p>}
            {zone === "items" && grouped && shouldGroup(rows) ? (
              groupByRoom(rows).map((g) => (
                <div key={g.key || "generale"} className="tile group">
                  <h3 className="group-title">{g.label}</h3>
                  {renderList(g.items)}
                </div>
              ))
            ) : rows.length > 0 ? (
              <div className="tile group">
                {renderList(rows)}
              </div>
            ) : null}
            {zone === "items" && (
              <LaborCard
                inspectionId={inspectionId}
                items={shown}
                total={laborTotal}
                pricing={pricing}
                number={laborNumber}
                locked={locked}
                onSaved={refreshData}
              />
            )}
            {/* Spazio per il + in basso: l'ultima riga resta leggibile sopra il pulsante. */}
            {!(locked && zone === "items") && <div className="fab-space" aria-hidden="true" />}
            {!(locked && zone === "items") && <AddFab zone={zone} catalog={catalog} pricing={pricing} rooms={roomsOf(items.filter((i) => i.zone === "items"))} onAdd={(row) => add(zone, row)} />}
          </>
        )}
      </div>
      {toast}
      {asking && deleteConfirm && (
        <PopShell title={`Elimina ${KIND[asking.item.zone]}`} place={asking.place} onClose={() => setAsking(null)}>
          <ConfirmView confirm={deleteConfirm} onCancel={() => setAsking(null)} onDone={() => setAsking(null)} />
        </PopShell>
      )}
    </section>
  );
}

/** Un elenco di righe con i gesti (un gruppo, con "Per ambiente"): si trascina solo dentro l'elenco. */
function GestureList({
  list,
  canDrag,
  onMove,
  swipe,
  render,
}: {
  list: DocItem[];
  canDrag: boolean;
  onMove: (id: string, toIndex: number) => void;
  swipe: (item: DocItem) => { left: SwipeAction | null; right: SwipeAction | null };
  render: (item: DocItem, g: RowGesture) => ReactNode;
}) {
  const byId = new Map(list.map((i) => [i.id, i]));
  const gestures = useRowGestures({
    ids: list.map((i) => i.id),
    canDrag: canDrag && list.length > 1,
    onMove,
    swipe: (id) => {
      const item = byId.get(id);
      return item ? swipe(item) : { left: null, right: null };
    },
  });
  return <ul className={gestures.dragging ? "rows dragging" : "rows"}>{list.map((i) => render(i, gestures.row(i.id)))}</ul>;
}

type CatalogValues = Pick<DocItem, "title" | "unit" | "unitPrice" | "materialCost" | "materialIncluded" | "includedMaterial">;

type RowProps = {
  /** Gesti sulla riga (trascina, scorri). */
  g: RowGesture;
  item: DocItem;
  /** Numero nel PDF; assente se la riga non va al cliente. */
  number?: number;
  /** Preventivo bloccato dopo l'invio: la riga si legge ma non si apre. */
  locked?: boolean;
  voci: DocItem[];
  catalog: CatalogEntry[];
  pricing: PricingContext;
  onUpdate: (id: string, patch: ItemUpdate, touched?: boolean) => Promise<void>;
  onLinkCatalog: (entryId: string) => Promise<void>;
  /** Salva la voce nel listino; con `values` usa quelli appena scritti nel pannello. */
  onSaveToCatalog: (values?: CatalogValues) => Promise<void>;
  onUpdateCatalog: (entryId: string, patch: Database["public"]["Tables"]["catalog_items"]["Update"]) => Promise<string | null>;
  onUnlinkCatalog: () => Promise<void>;
  /** Elimina la riga (lancia un errore leggibile se non riesce). */
  onDelete: () => Promise<void>;
  /** La manodopera generale e' scritta a mano: le voci senza tempo non sono un problema. */
  laborManual?: boolean;
};

const KIND: Record<Zone, string> = { items: "riga", tasks: "attività", context: "nota" };


/** Riga non collegata: «Prendi dal listino ›» apre subito la scelta della voce. */
function CatalogTake({ catalog, rowTitle, onPick }: { catalog: CatalogEntry[]; rowTitle: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Prendi dal listino ›
      </button>
      {open && (
        <CatalogPicker
          title="Prendi i prezzi dal listino"
          catalog={catalog}
          rowTitle={rowTitle}
          current={null}
          onClose={() => setOpen(false)}
          onPick={(id) => {
            setOpen(false);
            onPick(id);
          }}
        />
      )}
    </>
  );
}

/**
 * Riga collegata al listino: sotto il nome una sola riga toccabile, «Dal listino · nome ›». Il menu e' corto e fisso:
 * la voce di adesso (con Modifica), un'altra voce, la voce nuova dal titolo della riga (con Salva), Scollega.
 * "Usa un'altra voce" apre la scelta a tutta altezza; da li' «‹» torna al menu.
 */
function CatalogMenu({
  catalog,
  linked,
  title,
  pending,
  onModify,
  onUnlink,
  onNew,
  onCancelNew,
  onPick,
}: {
  catalog: CatalogEntry[];
  linked: CatalogEntry | undefined;
  title: string;
  /** Scelta "Nuova voce": si crea con Salva. */
  pending: boolean;
  onModify: () => void;
  onUnlink: () => void;
  onNew: () => void;
  onCancelNew: () => void;
  onPick: (id: string) => void;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const { place, open, close } = usePopPlace(btn);
  const [picking, setPicking] = useState(false);
  const run = (f: () => void) => () => {
    close();
    f();
  };
  const others = catalog.filter((c) => c.id !== linked?.id);
  return (
    <>
      <button ref={btn} type="button" className={pending ? "catalog-btn new" : "catalog-btn"} aria-haspopup="dialog" aria-expanded={place !== null} onClick={open}>
        <Icon name="book" size={16} />
        <span className="catalog-name">
          {pending ? (
            <>
              Nuova voce con Salva · <b>«{title}»</b>
            </>
          ) : (
            <>
              Dal listino · <b>{linked?.name ?? "voce collegata"}</b>
            </>
          )}
        </span>
        <Icon name="chevron" size={16} />
      </button>
      {place && (
        <PopShell title="Voce del listino" place={place} onClose={close}>
          <div className="cat-menu">
            {linked && (
              <div className="cat-cur">
                <span className="pick-kind">
                  <Icon name={KIND_ICON[linked.kind]} size={16} />
                </span>
                <span className="cat-cur-name">
                  <b>{linked.name}</b>
                  <span className="muted">
                    {kindText(linked.kind, linked.materialIncluded)} · {entryHint(linked)}
                  </span>
                </span>
                <button type="button" className="link" onClick={run(onModify)}>
                  Modifica
                </button>
              </div>
            )}
            {others.length > 0 && (
              <button type="button" className="choice-opt action-opt" onClick={run(() => setPicking(true))}>
                <span className="action-ico">
                  <Icon name="refresh" size={18} />
                </span>
                <span className="choice-label">
                  Usa un&apos;altra voce
                  <span className="muted choice-hint">
                    cerca tra {others.length === 1 ? "l'altra voce" : `le ${others.length} voci`} del listino
                  </span>
                </span>
                <Icon name="next" size={16} />
              </button>
            )}
            <button type="button" className="choice-opt action-opt catalog-new" onClick={run(pending ? onCancelNew : onNew)}>
              <span className="action-ico">
                <Icon name={pending ? "close" : "plus"} size={18} />
              </span>
              <span className="choice-label">
                {pending ? "Annulla la voce nuova" : `Nuova voce «${title}»`}
                {!pending && <span className="muted choice-hint">con i valori di questa riga, dopo Salva</span>}
              </span>
            </button>
            <span className="action-sep" aria-hidden="true" />
            <button type="button" className="choice-opt action-opt catalog-unlink" onClick={run(onUnlink)}>
              <span className="action-ico">
                <Icon name="link" size={18} />
              </span>
              <span className="choice-label">
                Scollega dal listino
                <span className="muted choice-hint">toglie i prezzi presi dal listino</span>
              </span>
            </button>
          </div>
        </PopShell>
      )}
      {picking && (
        <CatalogPicker
          title="Scegli una voce"
          catalog={catalog}
          rowTitle={title}
          current={linked?.id ?? null}
          onBack={() => {
            setPicking(false);
            open();
          }}
          onClose={() => setPicking(false)}
          onPick={(id) => {
            setPicking(false);
            if (id !== linked?.id) onPick(id);
          }}
        />
      )}
    </>
  );
}

/** Il titolo del primo blocco del pannello: cosa si vende in questa riga. */
const SECTION_TITLE: Record<ItemKind, string> = { material: "Materiale", work: "Lavoro", expense: "Spesa", labor: "Manodopera a ore" };

/** "Materiale compreso" di un lavoro (tinteggio con la pittura): costo del materiale e quale. */
function MaterialIncluded({ item, on, onChange }: { item: DocItem; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <>
      <label className="switch-row">
        Materiale compreso
        <input type="checkbox" className="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      </label>
      {on && (
        <div className="fields">
          <label>
            Costo materiale (tutto) €
            <input
              name="material_cost"
              inputMode="decimal"
              defaultValue={holdsMaterial(item.kind) ? showNum(materialTotal(item.materialCost, item.quantity)) : ""}
              placeholder="anche 0"
            />
          </label>
          <label>
            Quale materiale
            <input name="included_material" defaultValue={item.includedMaterial ?? ""} placeholder="facoltativo" maxLength={200} />
          </label>
        </div>
      )}
    </>
  );
}

/** Le voci che hanno un tempo di lavoro: lavorazioni e materiali (non spese, non manodopera a tempo di prima). */
function hasLaborTime(kind: ItemKind): boolean {
  return kind === "work" || kind === "material";
}

/** Il tempo sulla riga di sintesi: "1,5 ore", "posa compresa", "sola fornitura". */
function laborFact(item: DocItem): string | null {
  if (!hasLaborTime(item.kind)) return null;
  if (item.laborQty === 0) return "solo fornitura";
  if (item.laborQty === null || item.laborQty === undefined) return null;
  const time = workTimeText(laborHours(item)!);
  return item.laborIncluded ? `manodopera inclusa, ${time}` : `${time} di lavoro`;
}

/**
 * Il blocco "Lavoro" del pannello della riga, separato da quello del materiale: il tempo (ore o giornate; vuoto = non
 * detto), "Solo fornitura" (tempo 0) e "Fornitura e posa" (il tempo nel prezzo della riga). Sotto, dove va il tempo.
 */
/** La cella del prezzo di vendita per unita' ("€/pz"): scritto, oppure calcolato e mostrato in grigio. */
function PriceCell({ item, unit, placeholder }: { item: DocItem; unit: string | null | undefined; placeholder: string | null | undefined }) {
  return (
    <label className="cell">
      {item.kind === "material" ? "Vendita €" : priceLabel(unit)}
      <input
        name="unit_price"
        inputMode="decimal"
        defaultValue={showNum(item.unitPrice)}
        placeholder={item.spokenPrice !== null ? `dettato: ${item.spokenPrice}` : (placeholder ?? "—")}
      />
    </label>
  );
}

function LaborFields({
  draft,
  kind,
  pricing,
  onUnit,
  onIncluded,
  onSupply,
  onRate,
  onTotal,
  onRates,
}: {
  draft: RowDraft;
  kind: ItemKind;
  pricing: PricingContext;
  onUnit: (u: "ore" | "giornate") => void;
  onIncluded: (v: boolean) => void;
  onSupply: (v: boolean) => void;
  onRate: (text: string) => void;
  onTotal: (text: string) => void;
  /** Porta alle impostazioni della tariffa oraria. */
  onRates: () => void;
}) {
  const qty = parseDecimal(draft.laborQty ?? "");
  const unitPrice = parseDecimal(draft.unitPrice);
  const unit = draft.laborUnit ?? "ore";
  const supply = qty === 0;
  const plain = { kind, unit: draft.unit || null, unitPrice: unitPrice ?? null, materialCost: null, laborQty: qty ?? null, laborUnit: unit, laborIncluded: draft.laborIncluded };
  const bucket = qty === undefined ? "none" : laborBucket(plain);
  // Le giornate contano 8 ore: si dice quante ore sono.
  const hours = qty ? laborHours(plain) : null;
  // Posa inclusa nella riga: la tariffa (o l'importo) si puo' scrivere per questa riga; altrimenti vale quella delle impostazioni.
  const included = bucket === "row";
  const own = included ? draftLaborRate(draft, hours) : null;
  const row = { ...plain, laborRate: own ?? null };
  const rate = own === undefined ? null : laborRateOf(row, pricing);
  const amount = own === undefined ? null : laborAmount(row, pricing);
  const showRate = !!qty && (bucket === "row" || bucket === "general");
  const rateText = included
    ? draft.laborTotal !== null && draft.laborTotal !== undefined
      ? rate !== null ? showNum(round2(rate)) : ""
      : (draft.laborRate ?? "")
    : showNum(pricing.hourlyRate);
  const totalText = included && draft.laborTotal !== null && draft.laborTotal !== undefined ? draft.laborTotal : showNum(amount);
  const note =
    qty === undefined
      ? "Tempo non valido: inserisci solo numeri (es. 1,5)."
      : qty === null
        ? "Tempo non indicato: inseriscilo qui oppure imposta il totale nella riga Manodopera."
        : supply
          ? null
          : bucket === "priced"
            ? "Tempo già compreso nel prezzo a misura: serve solo al calcolo del margine."
            : own === undefined
              ? "Tariffa o importo non validi (es. 35 o 52,50)."
              : rate === null
                ? included
                  ? "Inserisci la tariffa o l'importo, oppure imposta la tariffa oraria nelle impostazioni."
                  : null
                : null;
  const warn = qty === undefined || own === undefined || (!!qty && rate === null && bucket !== "priced");
  const mode = supply ? "supply" : draft.laborIncluded ? "included" : "apart";
  const modes = kind === "material" ? (["supply", "apart", "included"] as const) : (["apart", "included"] as const);
  const MODE_LABEL = { supply: "Solo fornitura", apart: "A parte", included: "Inclusa" } as const;
  function chooseMode(m: (typeof modes)[number]) {
    if (m === "supply") return onSupply(true);
    if (supply) onSupply(false);
    onIncluded(m === "included");
  }
  const importoSub = !showRate ? null : included ? "nel prezzo della riga" : "nella riga Manodopera";
  return (
    <section className="sheet-section stack" aria-label="Manodopera">
      <h3 className="section-title">Manodopera</h3>
      <div className="seg" role="group" aria-label="Manodopera della riga">
        {modes.map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => chooseMode(m)}>
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>
      <div className="cells" hidden={supply}>
        <div className="cells-row">
          <label className="cell">
            Tempo
            <input name="labor_qty" inputMode="decimal" defaultValue={draft.laborQty ?? ""} placeholder="—" readOnly={supply} />
            {hours !== null && unit === "giornate" && <span className="cell-sub">{workTimeText(hours)}</span>}
          </label>
          <div className="cell">
            Unità
            <div className="seg seg-sm" role="group" aria-label="Unità del tempo">
              {(["ore", "giornate"] as const).map((u) => (
                <button key={u} type="button" aria-pressed={unit === u} onClick={() => onUnit(u)}>
                  {u === "ore" ? "Ore" : "Giornate"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="cells-row">
          <label className="cell">
            Tariffa €/ora
            <input
              inputMode="decimal"
              value={showRate ? rateText : ""}
              placeholder={included && pricing.hourlyRate !== null ? showNum(pricing.hourlyRate) : "—"}
              readOnly={!included}
              onChange={(e) => onRate(e.target.value)}
            />
            {pricing.hourlyRate === null ? (
              <button type="button" className="link cell-sub" onClick={onRates}>
                Imposta la tariffa ›
              </button>
            ) : (
              showRate && !included && <span className="cell-sub">dalle impostazioni</span>
            )}
          </label>
          <label className="cell">
            Importo €
            <input inputMode="decimal" value={showRate ? totalText : ""} placeholder="—" readOnly={!included} onChange={(e) => onTotal(e.target.value)} />
            {importoSub && <span className="cell-sub">{importoSub}</span>}
          </label>
        </div>
      </div>
      {note && <p className={warn ? "conto missing" : "conto"}>{note}</p>}
    </section>
  );
}

function ItemRow({ g, item, number, locked = false, voci, catalog, pricing, onUpdate, onLinkCatalog, onSaveToCatalog, onUpdateCatalog, onUnlinkCatalog, onDelete, laborManual = false }: RowProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toCatalog, setToCatalog] = useState(false);
  // Con Salva la riga diventa una voce nuova del listino (riga non collegata: "Ricorda"; collegata: "Nuova voce" da Cambia).
  const [remember, setRemember] = useState(false);
  const router = useRouter();
  // Le righe di prima con un costo del materiale scritto lo avevano dentro: l'interruttore parte acceso.
  const [withMaterial, setWithMaterial] = useState(item.materialIncluded || (holdsMaterial(item.kind) && item.materialCost !== null));
  // Il pannello mentre lo si scrive: il conto si aggiorna subito, e chiudere senza Salva chiede prima.
  const [draft, setDraft] = useState<RowDraft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState<Place | null>(null);
  // I valori di prezzo all'apertura: "Aggiorna anche nel listino" compare solo se cambiano.
  const [start, setStart] = useState<{ draft: RowDraft; withMaterial: boolean } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const formId = useId();

  function openSheet() {
    setWithMaterial(item.materialIncluded);
    setToCatalog(false);
    setRemember(false);
    setError(null);
    setDirty(false);
    setLeaving(null);
    const first: RowDraft = {
      kind: item.kind,
      quantity: showNum(item.quantity),
      unit: normalizeUnit(item.unit) ?? "",
      unitPrice: showNum(item.unitPrice),
      materialCost: holdsMaterial(item.kind) ? "" : showNum(item.materialCost),
      laborQty: showNum(item.laborQty ?? null),
      laborUnit: item.laborUnit === "giornate" ? "giornate" : "ore",
      laborIncluded: item.laborIncluded ?? false,
      laborRate: item.laborIncluded ? showNum(item.laborRate === null || item.laborRate === undefined ? null : round2(item.laborRate)) : "",
      laborTotal: null,
    };
    setDraft(first);
    setStart({ draft: first, withMaterial: item.materialIncluded });
    setOpen(true);
  }

  /** Un campo cambiato: segna il pannello come modificato e aggiorna il conto. */
  function edited(e: FormEvent<HTMLFormElement>) {
    setDirty(true);
    const t = e.target as HTMLInputElement;
    const key = ({ quantity: "quantity", unit: "unit", unit_price: "unitPrice", material_cost: "materialCost", labor_qty: "laborQty" } as const)[t.name as "quantity" | "unit_price" | "material_cost" | "labor_qty"];
    if (key === "laborQty") {
      // Cambiato il tempo con l'importo scritto a mano: resta la tariffa ricavata, l'importo si ricalcola.
      setDraft((d) => {
        if (!d) return d;
        if (d.laborTotal === null || d.laborTotal === undefined) return { ...d, laborQty: t.value };
        const q = parseDecimal(d.laborQty ?? "");
        const r = draftLaborRate(d, q ? toHours(q, d.laborUnit ?? "ore") : null);
        return { ...d, laborQty: t.value, laborRate: r ? showNum(round2(r)) : "", laborTotal: null };
      });
    } else if (key === "unitPrice" || key === "materialCost") {
      // Prezzo o acquisto cambiati a mano: il ricarico si ricalcola da loro.
      setDraft((d) => (d ? { ...d, [key]: t.value, markup: null } : d));
    } else if (key) setDraft((d) => (d ? { ...d, [key]: t.value } : d));
  }

  /** Chiusura con modifiche non salvate: resta aperto e chiede Salva o Scarta. */
  function canClose() {
    if (!dirty) return true;
    const b = saveRef.current;
    if (b) setLeaving(placePop(b.getBoundingClientRect(), window.innerWidth, window.innerHeight));
    return false;
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    if (!title) {
      return setError("La descrizione è obbligatoria.");
    }
    const quantity = parseDecimal(String(f.get("quantity") ?? ""));
    const unitPrice = parseDecimal(String(f.get("unit_price") ?? ""));
    const typedCost = parseDecimal(String(f.get("material_cost") ?? ""));
    const laborQty = parseDecimal(String(f.get("labor_qty") ?? ""));
    // Tariffa della posa inclusa nella riga: dall'importo scritto (importo / ore) o dalla tariffa scritta.
    const laborHoursNow = laborQty ? toHours(laborQty, draft?.laborUnit ?? "ore") : null;
    const ownRate = draft?.laborIncluded && laborHoursNow ? draftLaborRate(draft, laborHoursNow) : null;
    if (ownRate === undefined) return setError("Tariffa o importo della manodopera non validi (es. 35 o 52,50).");
    if ([quantity, unitPrice, typedCost, laborQty].includes(undefined)) {
      return setError("Valori non validi in quantità, prezzo, costo o tempo (es. 12,50).");
    }
    const unit = normalizeUnit(String(f.get("unit") ?? ""));
    const kind = draft?.kind ?? item.kind;
    // Manodopera: il materiale si scrive in totale e si salva per unita'; senza "Con materiale" niente costo.
    let materialCost = typedCost ?? null;
    if (holdsMaterial(kind)) {
      const per = withMaterial ? materialPerUnit(typedCost ?? null, quantity ?? null, laborUnitOf(unit) !== null) : null;
      if (per === "need_quantity") return setError("Indica prima la quantità (ore o giornate).");
      materialCost = per;
    }
    if (item.zone === "items" && kind !== "expense") {
      const row = { kind, unit, unitPrice: unitPrice ?? null, materialCost, materialIncluded: withMaterial };
      const { price } = effectivePrice(row, pricing);
      if (isBelowCost(row, price) && price !== null && materialCost !== null) {
        return setError(
          `Prezzo unitario (${formatEuro(price)}) inferiore al costo del materiale (${formatEuro(materialCost)}).`,
        );
      }
    }
    const includedMaterial = withMaterial && holdsMaterial(kind) ? String(f.get("included_material") ?? "").trim().slice(0, 200) || null : null;
    if (item.zone === "items" && item.catalogItemId && toCatalog && priceChanged && !remember) {
      const sync = catalogPatchFromRow({ kind, unit, unitPrice: unitPrice ?? null, materialCost, materialIncluded: withMaterial, includedMaterial });
      if ("error" in sync) return setError(sync.error);
      const failed = await onUpdateCatalog(item.catalogItemId, sync.patch);
      if (failed) return setError(failed);
    }
    const linked = String(f.get("linked") ?? "") || null;
    const blocks = f.get("blocks") === "on";
    if (blocks && !linked) return setError("Per bloccare il prezzo collega l'attività a una riga.");

    await onUpdate(item.id, {
      title,
      detail: String(f.get("detail") ?? "").trim() || null,
      visibility: f.get("visibility") === "internal" ? "internal" : "pdf",
      ...(item.zone === "context" ? { room: String(f.get("room") ?? "").trim() || null } : {}),
      ...(item.zone === "items"
        ? {
            room: String(f.get("room") ?? "").trim() || null,
            quantity: quantity ?? null,
            unit,
            unit_price: unitPrice ?? null,
            material_cost: materialCost,
            ...(kind !== item.kind ? { kind } : {}),
            // Il tempo di lavoro: solo su lavorazioni e materiali (spese e manodopera a tempo di prima si pagano da sole).
            ...(hasLaborTime(kind)
              ? {
                  labor_qty: laborQty ?? null,
                  labor_unit: laborQty === null || laborQty === undefined ? null : (draft?.laborUnit ?? "ore"),
                  labor_included: draft?.laborIncluded ?? false,
                  labor_rate: ownRate,
                }
              : { labor_qty: null, labor_unit: null, labor_included: false, labor_rate: null }),
            // Materiale e spesa non comprendono materiale.
            ...(holdsMaterial(kind)
              ? { material_included: withMaterial, included_material: includedMaterial }
              : holdsMaterial(item.kind)
                ? { material_included: false, included_material: null }
                : {}),
          }
        : {}),
      ...(item.zone === "tasks" ? { linked_item_id: linked, blocks_price: blocks } : {}),
    });
    if (item.zone === "items" && remember) {
      await onSaveToCatalog({ title, unit, unitPrice: unitPrice ?? null, materialCost, materialIncluded: withMaterial && holdsMaterial(kind), includedMaterial });
    }
    setOpen(false);
  }

  /** Un'azione del pannello: la esegue e chiude. */
  async function act(run: () => Promise<void> | void) {
    await run();
    setOpen(false);
  }

  const kind = draft?.kind ?? item.kind;
  // Cambiati tipo, unita', prezzo, costo o materiale compreso (non la quantita', che e' di questo lavoro).
  const priceChanged =
    !!draft &&
    !!start &&
    (draft.kind !== start.draft.kind ||
      draft.unit.trim() !== start.draft.unit.trim() ||
      draft.unitPrice.trim() !== start.draft.unitPrice.trim() ||
      draft.materialCost.trim() !== start.draft.materialCost.trim() ||
      withMaterial !== start.withMaterial);

  /** Tipo di riga cambiato: vale da Salva. La manodopera resta a tempo se la riga e' a ore o a giornate. */
  function chooseKind(k: ItemKind) {
    setDraft((d) => {
      if (!d) return d;
      const next: ItemKind = k === "work" ? (laborUnitOf(d.unit) ? "labor" : "work") : k;
      // Il costo di materiale e spesa riparte da quello salvato (nella manodopera e' il materiale compreso).
      return { ...d, kind: next, materialCost: holdsMaterial(next) || holdsMaterial(item.kind) ? "" : showNum(item.materialCost) };
    });
    setDirty(true);
  }

  /** Unita' scelta dal menu. "A corpo" e' senza quantita': il prezzo e' il totale della riga. */
  function chooseUnit(u: string) {
    if (!u) {
      const q = formRef.current?.elements.namedItem("quantity");
      if (q instanceof HTMLInputElement) q.value = "";
    }
    setDraft((d) => (d ? { ...d, unit: u, ...(u ? {} : { quantity: "" }) } : d));
    setDirty(true);
  }

  /** Manodopera a misura (prezzo scritto) o a tempo (ore, giornate: tariffa del profilo). */
  function chooseCount(u: "ore" | "giornate" | null) {
    setDraft((d) => (d ? { ...d, kind: u ? "labor" : "work", unit: u ?? (laborUnitOf(d.unit) ? "" : d.unit) } : d));
    setDirty(true);
  }

  const linkedTitle = item.linkedItemId ? voci.find((v) => v.id === item.linkedItemId)?.title : null;
  const figures = rowFigures(item, pricing);
  const live = open && draft && item.zone === "items" ? liveTotal(draft, pricing) : null;
  // Ricarico della riga: dal prezzo di vendita scritto e dall'acquisto; vuoto = quello delle impostazioni.
  const draftCost = draft ? parseDecimal(draft.materialCost) : null;
  const draftPrice = draft ? parseDecimal(draft.unitPrice) : null;
  const markupText =
    draft?.markup ??
    (draftPrice && draftCost ? showNum(Math.round((draftPrice / draftCost - 1) * 1000) / 10) : "");
  // L'importo del solo materiale (o del lavoro, o della spesa): quantita' per prezzo, senza la manodopera.
  const ownAmount = (() => {
    if (!draft) return null;
    const q = parseDecimal(draft.quantity);
    if (q === undefined || draftPrice === undefined || draftCost === undefined) return null;
    const { price } = effectivePrice({ kind, unit: draft.unit || null, unitPrice: draftPrice ?? null, materialCost: holdsMaterial(kind) ? null : (draftCost ?? null) }, pricing);
    return price === null ? null : round2((q ?? 1) * price);
  })();
  /** Ricarico scritto: il prezzo di vendita diventa acquisto + ricarico (vuoto: torna quello delle impostazioni). */
  function chooseMarkup(text: string) {
    const m = parseDecimal(text);
    const cost = draft ? parseDecimal(draft.materialCost) : null;
    const price = m === null ? "" : m !== undefined && cost ? showNum(round2(cost * (1 + m / 100))) : null;
    if (price !== null) {
      const input = formRef.current?.elements.namedItem("unit_price");
      if (input instanceof HTMLInputElement) input.value = price;
    }
    setDraft((d) => (d ? { ...d, markup: text, ...(price !== null ? { unitPrice: price } : {}) } : d));
    setDirty(true);
  }
  const guess = !item.catalogItemId && item.catalogGuessId ? catalog.find((c) => c.id === item.catalogGuessId) : undefined;
  const isItem = item.zone === "items";

  // Riga di sintesi sotto il titolo: quantita', prezzo unitario o tariffa, ambiente.
  const facts: string[] = [];
  if (isItem) facts.push(kindText(item.kind, item.materialIncluded));
  // Quantita' x prezzo unitario, come nella riga del preventivo: "3 pz × 55,00 €/pz", "6 ore × 40,00 €/ora".
  const qty = quantityLabel(item.quantity, item.unit);
  const each =
    isItem && figures.price !== null
      ? `${formatEuro(figures.price)}${perUnit(item.unit) || (figures.source === "rate" ? `/${LABOR_UNIT_PER[figures.laborKind ?? "hour"]}` : "")}`
      : null;
  if (qty && each) facts.push(`${qty} × ${each}`);
  else if (qty) facts.push(qty);
  // Manodopera senza ore: la tariffa c'e', si vede; l'avviso sotto dice cosa manca.
  else if (each && figures.source === "rate") facts.push(each);
  const time = isItem ? laborFact(item) : null;
  if (time) facts.push(time);
  if (item.room) facts.push(item.room);
  const due = item.zone === "tasks" ? dueLabel(item.dueDate ?? null, item.dueTime ?? null, romeDay(new Date())) : null;
  if (due) facts.push(due);

  // Avvisi: sempre visibili sulla riga, sono le cose da sistemare.
  const warns: string[] = [];
  if (isItem && figures.laborKind && figures.qty !== null && figures.price === null) warns.push(`manca la tariffa a ${LABOR_UNIT_PER[figures.laborKind]}`);
  if (isItem && figures.laborKind && figures.qty === null) warns.push(`mancano le ${LABOR_UNIT_LABEL[figures.laborKind]}`);
  if (item.spokenPrice !== null) warns.push(`detto: ${formatEuro(item.spokenPrice)}`);
  if (item.blocksPrice) warns.push(`blocca il prezzo${linkedTitle ? `: ${linkedTitle}` : ""}`);
  if (isItem && !item.excluded && needsPurchaseCost(item)) warns.push(item.kind === "material" ? "manca il prezzo d'acquisto" : "manca il costo del materiale");
  if (isItem && !item.excluded && isBelowCost(item, figures.price)) warns.push("sotto il costo");
  // Materiale rivenduto al prezzo d'acquisto perche' manca il ricarico: margine zero, da notare.
  if (isItem && !item.excluded && figures.source === "markup" && !pricing.markup) warns.push("senza ricarico");
  // Il tempo: dimenticato (con la manodopera automatica), o "Fornitura e posa" che non ha la posa.
  if (isItem && !item.excluded && item.visibility === "pdf" && !laborManual && needsLaborTime(item) && !item.laborIncluded) warns.push("tempo non indicato");
  if (isItem && !item.excluded && item.laborIncluded && laborBucket(item) !== "row" && hasLaborTime(item.kind)) warns.push("manodopera inclusa senza tempo");
  if (isItem && figures.laborRateMissing) warns.push("tariffa oraria mancante");

  const moreActions: Action[] = [
    ...(isItem
      ? [
          {
            key: "exclude",
            label: item.excluded ? "Includi nel preventivo" : "Escludi dal preventivo",
            hint: item.excluded ? undefined : "resta nella lista, fuori dal totale",
            icon: item.excluded ? ("eye" as const) : ("eyeOff" as const),
            run: () => void act(() => onUpdate(item.id, { excluded: !item.excluded })),
          },
        ]
      : []),
    ...ZONES.filter((z) => z !== item.zone).map((z) => ({
      key: `zone-${z}`,
      label: `Sposta in ${ZONE_LABELS[z]}`,
      icon: "move" as const,
      run: () => void act(() => onUpdate(item.id, z === "context" ? { zone: z, visibility: "internal" } : { zone: z })),
    })),
    {
      key: "delete",
      label: "Elimina",
      icon: "trash",
      danger: true,
      confirm: {
        question: `Eliminare «${item.title}»?`,
        lines: ["Non verrà ricreata dai vocali successivi"],
        button: "Elimina",
        run: async () => {
          await onDelete();
          setOpen(false);
        },
      },
    },
  ];

  const tags: string[] = [];
  const linked = isItem && item.catalogItemId ? catalog.find((c) => c.id === item.catalogItemId) : undefined;
  if (item.zone === "context") {
    tags.push(item.room ?? "generale");
    tags.push(item.visibility === "pdf" ? "nel preventivo" : "interna");
  } else if (item.visibility === "internal") tags.push("interna");
  if (item.excluded) tags.push("esclusa");

  return (
    <li id={`item-${item.id}`} className={item.excluded ? "row-item gesture excluded" : "row-item gesture"} {...g.liProps}>
      <GestureBody g={g}>
      <div className="row-line">
        {item.zone === "tasks" && (
          <input
            type="checkbox"
            className="tick"
            checked={item.done}
            aria-label={`Fatta: ${item.title}`}
            onChange={(e) => void onUpdate(item.id, { done: e.target.checked }, false)}
          />
        )}
        <button
          type="button"
          className="row-open"
          disabled={locked}
          onClick={openSheet}
          aria-haspopup="dialog"
          data-guide={item.zone === "items" && !locked ? "item" : undefined}
        >
          {isItem && (
            <span className={number ? "row-num num" : "row-num none"} aria-label={number ? `Riga ${number}` : "Non nel preventivo"}>
              {number ?? "–"}
            </span>
          )}
          <span className="row-text">
            <span className={item.done ? "row-title done" : "row-title"}>{item.title}</span>
            {(facts.length > 0 || item.detail) && (
              <span className="row-sub">{[...facts, item.detail].filter(Boolean).join(" · ")}</span>
            )}
            {isItem && item.materialIncluded && item.includedMaterial && holdsMaterial(item.kind) && (
              <span className="row-incl">
                <Icon name="bucket" size={14} />
                Materiale: {item.includedMaterial}
              </span>
            )}
          </span>
          {isItem && (
            <span className="row-amount num">
              {figures.revenue !== null ? (
                formatEuro(figures.revenue)
              ) : item.kind === "work" && laborBucket(item) === "general" ? (
                <span className="muted">nella Manodopera</span>
              ) : (
                <span className="warn-text">senza prezzo</span>
              )}
            </span>
          )}
        </button>
        <RowHandle g={g} title={item.title} />
      </div>
      {isItem && <PhotoThumbs itemId={item.id} max={4} />}
      {(warns.length > 0 || tags.length > 0) && (
        <div className="chips">
          {warns.map((w) => (
            <span key={w} className="chip warn">
              {w}
            </span>
          ))}
          {tags.map((t) => (
            <span key={t} className="chip">
              {t}
            </span>
          ))}
        </div>
      )}
      {guess && !locked && (
        <div className="guess">
          <span>
            Dal listino: <strong>{guess.name}</strong>
            {guess.price !== null ? ` (${formatEuro(guess.price)}${perUnit(guess.unit)})` : ""}?
          </span>
          {!sameUnit(item.unit, guess.unit) && (
            <span className="muted">
              Unità diverse: riga in {unitSymbol(item.unit)}, listino in {unitSymbol(guess.unit)}. Verifica quantità e unità dopo il collegamento.
            </span>
          )}
          <span className="guess-btns">
            <button type="button" className="btn small" onClick={() => void onLinkCatalog(guess.id)}>
              Collega
            </button>
            <button type="button" className="btn small ghost" onClick={() => void onUpdate(item.id, { catalog_guess_id: null }, false)}>
              Ignora
            </button>
          </span>
        </div>
      )}
      </GestureBody>

      {open && (
        <Sheet title={number ? `${number}. ${item.title}` : item.title} onClose={() => setOpen(false)} beforeClose={canClose}>
          {isItem ? (
            // Il nome della riga si modifica qui, dove si legge (va nel modulo con form=).
            <label className="sheet-title sheet-title-edit">
              {number ? <span>{number}.</span> : null}
              <input name="title" form={formId} defaultValue={item.title} aria-label="Descrizione della riga" onChange={() => setDirty(true)} />
            </label>
          ) : (
            <strong className="sheet-title">
              {number ? `${number}. ` : ""}
              {item.title}
            </strong>
          )}
          {/* Il listino in una riga sotto il nome: da dove vengono i prezzi, o "ricordala" per la prossima volta. */}
          {isItem && (
            <div className="catalog-line">
              {item.catalogItemId ? (
                <CatalogMenu
                  catalog={catalog}
                  linked={linked}
                  title={item.title}
                  pending={remember}
                  onNew={() => {
                    setRemember(true);
                    setDirty(true);
                  }}
                  onCancelNew={() => setRemember(false)}
                  onUnlink={() => void act(onUnlinkCatalog)}
                  onPick={(id) => void act(() => onLinkCatalog(id))}
                  onModify={() => {
                    // Le modifiche non salvate prima: Salva o Scarta, poi si va al listino.
                    if (!canClose()) return;
                    setOpen(false);
                    router.push(`/app/listino?voce=${item.catalogItemId}`);
                  }}
                />
              ) : (
                <>
                  <label className="check" data-guide="catalog">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Ricorda nel listino
                  </label>
                  {catalog.length > 0 ? (
                    <CatalogTake catalog={catalog} rowTitle={item.title} onPick={(id) => void act(() => onLinkCatalog(id))} />
                  ) : (
                    // Listino vuoto: il collegamento c'e' lo stesso, e porta a riempirlo (prima le modifiche non salvate).
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        if (!canClose()) return;
                        setOpen(false);
                        router.push("/app/listino");
                      }}
                    >
                      Il listino è vuoto · Aggiungi voci ›
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          <form id={formId} ref={formRef} className="form" onSubmit={save} onInput={edited} onChange={() => setDirty(true)} noValidate>
            {isItem && (
              <div className="stack">
                {/* Il primo blocco: cosa si vende (il materiale, il lavoro a misura, la spesa); il tempo sta nel blocco sotto.
                    Il tipo e' il titolo del blocco: lo sceglie l'AI o il listino, «Cambia» se e' sbagliato. */}
                <section className="sheet-section stack" aria-label={SECTION_TITLE[kind]}>
                <div className="kind-row">
                  <h3 className="section-title">Tipo di riga</h3>
                  <ChoicePop
                    title="Tipo di riga"
                    className="kind-pick"
                    options={PICK_KINDS.map((k) => ({ value: k, label: SECTION_TITLE[k] }))}
                    current={pickKind(kind)}
                    onPick={(v) => chooseKind(v as ItemKind)}
                  >
                    {SECTION_TITLE[kind]} <Icon name="chevron" size={14} />
                  </ChoicePop>
                </div>
                {item.kind === "labor" && (
                  // Righe di manodopera a ore di prima: si possono ancora passare a lavoro a misura.
                  <div className="chips-row count" role="group" aria-label="Come si conta">
                    <button type="button" className="chip-btn" aria-pressed={kind === "work"} onClick={() => chooseCount(null)}>
                      A misura
                    </button>
                    {/* Una sola tariffa, a ora: "A giornate" resta solo sulle righe di prima che lo usano. */}
                    {(item.kind === "labor" && laborUnitOf(item.unit) === "day" ? (["ore", "giornate"] as const) : (["ore"] as const)).map((u) => (
                      <button key={u} type="button" className="chip-btn" aria-pressed={kind === "labor" && laborUnitOf(draft?.unit) === laborUnitOf(u)} onClick={() => chooseCount(u)}>
                        {u === "ore" ? "A ore" : "A giornate"}
                      </button>
                    ))}
                  </div>
                )}
                {kind === "labor" ? (
                  <>
                    {/* Righe di manodopera a ore di prima: ore (o giornate) per la tariffa. */}
                    <div className="fields" data-guide="price">
                      <label>
                        {laborUnitOf(draft?.unit) === "day" ? "Giornate" : "Ore"}
                        <input name="quantity" inputMode="decimal" defaultValue={showNum(item.quantity)} />
                      </label>
                      <input type="hidden" name="unit" value={draft?.unit ?? ""} />
                      <label>
                        {laborUnitOf(draft?.unit) === "day" ? "€ a giornata" : "€ all'ora"}
                        <input name="unit_price" inputMode="decimal" defaultValue={showNum(item.unitPrice)} placeholder={live?.placeholder ?? ""} />
                      </label>
                    </div>
                    {live && <p className={live.missing ? "conto missing num" : "conto num"}>{live.formula}</p>}
                  </>
                ) : (
                  // I numeri in celle: sopra cosa e quanto (quantita', unita', acquisto o prezzo), sotto cosa si fa pagare.
                  <div className="cells" data-guide="price">
                    <div className="cells-row cols-top">
                      <label className="cell">
                        Quantità
                        <input name="quantity" inputMode="decimal" defaultValue={showNum(item.quantity)} placeholder="1" />
                      </label>
                      <label className="cell">
                        Unità
                        <UnitSelect name="unit" value={draft?.unit ?? ""} onChange={chooseUnit} kind={kind} />
                      </label>
                      {!holdsMaterial(kind) ? (
                        <label className="cell">
                          {kind === "material" ? "Acquisto €" : "Costo €"}
                          <input name="material_cost" inputMode="decimal" defaultValue={draft?.materialCost ?? ""} placeholder={kind === "material" ? "obbligatorio" : "facoltativo"} />
                        </label>
                      ) : (
                        <PriceCell item={item} unit={draft?.unit} placeholder={live?.placeholder} />
                      )}
                    </div>
                    <div className={kind === "material" ? "cells-row cols-bottom" : "cells-row"}>
                      {kind === "material" && (
                        <label className="cell">
                          Ricarico %
                          <input inputMode="decimal" value={markupText} placeholder={pricing.markup !== null ? showNum(pricing.markup) : "—"} onChange={(e) => chooseMarkup(e.target.value)} />
                        </label>
                      )}
                      {!holdsMaterial(kind) && <PriceCell item={item} unit={draft?.unit} placeholder={live?.placeholder} />}
                      <div className="cell">
                        Importo
                        <span className={ownAmount === null ? "cell-val muted" : "cell-val"}>{ownAmount === null ? "—" : formatEuro(ownAmount)}</span>
                      </div>
                    </div>
                  </div>
                )}
                {live?.missing && kind !== "labor" && <p className="conto missing">{live.formula}</p>}
                {holdsMaterial(kind) && <MaterialIncluded item={item} on={withMaterial} onChange={setWithMaterial} />}
                </section>
                {draft && hasLaborTime(kind) && (
                  <LaborFields
                    draft={draft}
                    kind={kind}
                    pricing={pricing}
                    onUnit={(u) => {
                      setDraft((d) => (d ? { ...d, laborUnit: u } : d));
                      setDirty(true);
                    }}
                    onIncluded={(v) => {
                      setDraft((d) => (d ? { ...d, laborIncluded: v } : d));
                      setDirty(true);
                    }}
                    onRate={(text) => {
                      setDraft((d) => (d ? { ...d, laborRate: text, laborTotal: null } : d));
                      setDirty(true);
                    }}
                    onTotal={(text) => {
                      setDraft((d) => (d ? { ...d, laborTotal: text } : d));
                      setDirty(true);
                    }}
                    onRates={() => {
                      if (!canClose()) return;
                      setOpen(false);
                      router.push("/app/tu/tariffe");
                    }}
                    onSupply={(on) => {
                      // Solo fornitura = tempo 0; spento torna "non indicato".
                      const input = formRef.current?.elements.namedItem("labor_qty");
                      if (input instanceof HTMLInputElement) input.value = on ? "0" : "";
                      setDraft((d) => (d ? { ...d, laborQty: on ? "0" : "", laborIncluded: false } : d));
                      setDirty(true);
                    }}
                  />
                )}
                {/* Prezzi cambiati su una riga del listino: si puo' aggiornare anche la voce, per le prossime volte. */}
                {item.catalogItemId && priceChanged && !remember && (
                  <label className="check">
                    <input type="checkbox" checked={toCatalog} onChange={(e) => setToCatalog(e.target.checked)} />
                    <span className="stack-sm">
                      <span>Aggiorna anche «{linked?.name ?? "la voce"}» nel listino</span>
                      <span className="muted small-note">Vale per i prossimi sopralluoghi; i preventivi già fatti non cambiano.</span>
                    </span>
                  </label>
                )}
              </div>
            )}

            <div className={isItem ? "sheet-section stack" : "stack"}>
              {isItem && <h3 className="section-title">Dettagli</h3>}
              <div className={isItem ? "cells" : "stack"}>
              {!isItem && (
                <label>
                  Descrizione
                  <input name="title" defaultValue={item.title} />
                </label>
              )}
              <label className={isItem ? "cell" : undefined}>
                {isItem ? "Note per il cliente" : "Dettagli"}
                <input name="detail" defaultValue={item.detail ?? ""} />
              </label>
              {isItem && (
                <label className="cell">
                  Ambiente (facoltativo)
                  <input name="room" defaultValue={item.room ?? ""} />
                </label>
              )}
              {item.zone === "context" && (
                <label>
                  A cosa si riferisce
                  <select name="room" defaultValue={item.room ?? ""}>
                    <option value="">Generale</option>
                    {roomsOf([...voci, ...(item.room ? [item] : [])]).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className={isItem ? "cell" : undefined}>
                Visibilità
                <select name="visibility" defaultValue={item.visibility}>
                  {item.zone === "context" ? (
                    <>
                      <option value="internal">Interna</option>
                      <option value="pdf">Nel preventivo</option>
                    </>
                  ) : (
                    <>
                      <option value="pdf">Nel preventivo</option>
                      <option value="internal">Interna</option>
                    </>
                  )}
                </select>
              </label>
              </div>
              {item.zone === "tasks" && (
                <>
                  <label>
                    Riga collegata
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
                    <input type="checkbox" name="blocks" defaultChecked={item.blocksPrice} /> Blocca il prezzo della riga finché non è completata
                  </label>
                </>
              )}
            </div>
          </form>

          {isItem && (
            <div className="sheet-section stack-sm">
              <h3 className="section-title">Foto</h3>
              <span className="sheet-photos-head">
                <span className="muted">Uso interno: non vanno nel preventivo.</span>
                <AddPhotoButton itemId={item.id} label="Aggiungi" className="btn small ghost" />
              </span>
              <PhotoThumbs itemId={item.id} />
              <PhotoError />
            </div>
          )}

          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="sheet-foot">
            <ActionMenu title="Altre azioni" actions={moreActions} />
            {isItem && (
              // Il totale della riga sempre in vista, anche con la tastiera aperta: cambia mentre si scrive.
              <span className="foot-total num" aria-live="polite">
                <small>Totale riga</small>
                <b className={live?.amount == null ? "warn-text" : undefined}>{live?.amount != null ? formatEuro(live.amount) : "—"}</b>
              </span>
            )}
            <button ref={saveRef} type="submit" form={formId} className="btn" data-guide="save">
              Salva
            </button>
          </div>
          {leaving && (
            <PopShell title="Modifiche non salvate" place={leaving} onClose={() => setLeaving(null)}>
              <div className="confirm">
                <p className="confirm-q">Salvare le modifiche?</p>
                <p className="muted">Hai cambiato la riga senza premere Salva.</p>
                <div className="confirm-acts">
                  <button type="button" className="btn ghost" onClick={() => { setLeaving(null); setOpen(false); }}>
                    Scarta
                  </button>
                  <button type="button" className="btn" onClick={() => { setLeaving(null); formRef.current?.requestSubmit(); }}>
                    Salva
                  </button>
                </div>
              </div>
            </PopShell>
          )}
        </Sheet>
      )}
    </li>
  );
}
