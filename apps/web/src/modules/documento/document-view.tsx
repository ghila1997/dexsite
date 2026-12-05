"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { Database } from "@/lib/supabase/database.types";
import { groupByRoom, roomKey, shouldGroup } from "./group";
import { moveItem } from "./order";
import { ZONES, ZONE_LABELS, type DocItem, type Zone } from "./types";

type ItemUpdate = Database["public"]["Tables"]["inspection_items"]["Update"];

type Props = { inspectionId: string; items: DocItem[] };

export function DocumentView({ inspectionId, items }: Props) {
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
            onUpdate={update}
            onMove={(dir) => reorder(zone, item.id, dir)}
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
  onUpdate: (id: string, patch: ItemUpdate, touched?: boolean) => Promise<void>;
  onMove: (direction: "up" | "down") => void;
};

function parseQuantity(text: string): number | null | undefined {
  const t = text.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

function ItemRow({ item, voci, onUpdate, onMove }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    if (!title) return setError("Il titolo non può essere vuoto.");
    const quantity = parseQuantity(String(f.get("quantity") ?? ""));
    if (quantity === undefined) return setError("La quantità deve essere un numero.");
    const linked = String(f.get("linked") ?? "") || null;
    const blocks = f.get("blocks") === "on";
    if (blocks && !linked) return setError("Per bloccare il prezzo scegli a quale voce collegare l'attività.");

    await onUpdate(item.id, {
      title,
      detail: String(f.get("detail") ?? "").trim() || null,
      room: String(f.get("room") ?? "").trim() || null,
      quantity,
      unit: String(f.get("unit") ?? "").trim() || null,
      visibility: f.get("visibility") === "internal" ? "internal" : "pdf",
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

  return (
    <li className={item.excluded ? "card excluded" : "card"}>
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
      </div>
      <div className="chips">
        {item.room && <span className="chip">{item.room}</span>}
        {item.quantity !== null && (
          <span className="chip num">
            {item.quantity} {item.unit ?? ""}
          </span>
        )}
        {item.visibility === "internal" && <span className="chip">interna</span>}
        {item.excluded && <span className="chip">esclusa</span>}
        {item.blocksPrice && <span className="chip warn">blocca il prezzo{linkedTitle ? `: ${linkedTitle}` : ""}</span>}
        {item.touched && <span className="chip">modificata</span>}
      </div>
      {item.detail && <span className="muted">{item.detail}</span>}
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
          <button type="button" className="secondary" onClick={() => void onUpdate(item.id, { excluded: !item.excluded })}>
            {item.excluded ? "Includi" : "Escludi"}
          </button>
        )}
      </div>
    </li>
  );
}
