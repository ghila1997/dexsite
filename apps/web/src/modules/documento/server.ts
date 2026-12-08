import type { SupabaseClient } from "@supabase/supabase-js";
import { transcribeUrl } from "@/lib/deepgram";
import type { ServerEnv } from "@/lib/env-server";
import { extractClient, extractDocument } from "@/lib/openai";
import { buildClientMessages } from "@/modules/stato/client-prompt";
import { autoAssign } from "@/modules/stato/hint";
import { toPickClients } from "@/modules/stato/pick";
import type { Database } from "@/lib/supabase/database.types";
import type { CatalogEntry } from "@/modules/listino/types";
import { inferKind, toKind } from "@/modules/listino/kind";
import type { MergePlan } from "./merge";
import { buildMessages } from "./prompt";
import type { ProcessDeps } from "./process";
import type { DocItem, Visibility, Zone } from "./types";

type Row = Database["public"]["Tables"]["inspection_items"]["Row"];

/** Un vocale rimasto in "transcribing/extracting" da piu' di cosi' e' considerato bloccato e si puo' riprendere. */
const STALE_MS = 5 * 60 * 1000;

export function rowToDocItem(r: Row): DocItem {
  return {
    id: r.id,
    zone: r.zone as Zone,
    title: r.title,
    spokenTitle: r.spoken_title,
    kind: toKind(r.kind) ?? inferKind({ unit: r.unit, unitPrice: r.unit_price, materialCost: r.material_cost }),
    detail: r.detail,
    includedMaterial: r.included_material,
    materialIncluded: r.material_included,
    room: r.room,
    quantity: r.quantity,
    unit: r.unit,
    visibility: r.visibility as Visibility,
    excluded: r.excluded,
    touched: r.touched,
    done: r.done,
    blocksPrice: r.blocks_price,
    linkedItemId: r.linked_item_id,
    sortOrder: r.sort_order,
    catalogItemId: r.catalog_item_id,
    catalogGuessId: r.catalog_guess_id,
    unitPrice: r.unit_price,
    materialCost: r.material_cost,
    spokenPrice: r.spoken_price,
    dueDate: r.due_date,
    dueTime: r.due_time,
  };
}

type CatalogRow = Database["public"]["Tables"]["catalog_items"]["Row"];

export function rowToCatalogEntry(r: CatalogRow): CatalogEntry {
  return {
    id: r.id,
    name: r.name,
    kind: toKind(r.kind) ?? "work",
    unit: r.unit,
    price: r.price,
    materialCost: r.material_cost,
    includedMaterial: r.included_material,
    materialIncluded: r.material_included,
    synonyms: r.synonyms,
  };
}

/** Collega la logica di elaborazione al database (con i permessi dell'utente: la RLS protegge) e ai provider. */
export function buildProcessDeps(supabase: SupabaseClient<Database>, env: ServerEnv): ProcessDeps {
  async function loadItems(inspectionId: string): Promise<DocItem[]> {
    const { data, error } = await supabase
      .from("inspection_items")
      .select("*")
      .eq("inspection_id", inspectionId)
      .order("sort_order", { ascending: true });
    if (error) throw new Error("Lettura del documento non riuscita");
    return (data ?? []).map(rowToDocItem);
  }

  return {
    async claim(noteId) {
      const stale = new Date(Date.now() - STALE_MS).toISOString();
      const { data, error } = await supabase
        .from("voice_notes")
        .update({ status: "transcribing", claimed_at: new Date().toISOString(), error: null })
        .eq("id", noteId)
        .or(`status.in.(pending,error),and(status.in.(transcribing,extracting),claimed_at.lt.${stale})`)
        .select("id, inspection_id, storage_path, transcript");
      if (error) throw new Error("Presa in carico del vocale non riuscita");
      const row = data?.[0];
      if (!row) return null;
      return {
        id: row.id,
        inspectionId: row.inspection_id,
        storagePath: row.storage_path,
        transcript: row.transcript,
      };
    },

    async setStatus(noteId, status, error) {
      await supabase
        .from("voice_notes")
        .update({
          status,
          error: error ?? null,
          claimed_at: status === "extracting" ? new Date().toISOString() : undefined,
          processed_at: status === "done" ? new Date().toISOString() : null,
        })
        .eq("id", noteId);
    },

    async saveClientHint(inspectionId, hint) {
      // Solo se ancora da assegnare e senza un suggerimento: vale il primo vocale che nomina il cliente.
      const { error } = await supabase
        .from("inspections")
        .update({ client_hint: hint })
        .eq("id", inspectionId)
        .is("client_id", null)
        .is("client_hint", null);
      if (error) throw new Error("Salvataggio del suggerimento non riuscito");
    },

    async assignFromHint(inspectionId, hint) {
      // Gia' assegnato ma senza indirizzo: vale quello detto nel vocale.
      if (hint.address) {
        await supabase
          .from("inspections")
          .update({ address: hint.address.slice(0, 200) })
          .eq("id", inspectionId)
          .not("client_id", "is", null)
          .is("address", null);
      }
      // Il codice decide, non l'AI: solo un cliente unico (vedi matchHint). Si cambia da «⋯» › Cambia cliente.
      const { data: rows, error } = await supabase.from("clients").select("id, name, address, created_at, inspections(address, started_at)");
      if (error || !rows) return;
      const pick = autoAssign(hint, toPickClients(rows));
      if (!pick) return;
      await supabase.from("inspections").update({ client_id: pick.clientId, address: pick.address }).eq("id", inspectionId).is("client_id", null);
    },

    async saveTranscript(noteId, transcript) {
      const { error } = await supabase.from("voice_notes").update({ transcript }).eq("id", noteId);
      if (error) throw new Error("Salvataggio della trascrizione non riuscito");
    },

    async signedUrl(storagePath) {
      const { data, error } = await supabase.storage.from("audio").createSignedUrl(storagePath, 300);
      if (error || !data) throw new Error("Audio non raggiungibile");
      return data.signedUrl;
    },

    transcribe: (url) => transcribeUrl(env, url),
    loadItems,

    async loadRemoved(inspectionId) {
      const { data, error } = await supabase.from("removed_items").select("title_key").eq("inspection_id", inspectionId);
      if (error) throw new Error("Lettura delle voci eliminate non riuscita");
      return (data ?? []).map((r) => r.title_key);
    },

    async loadCatalog() {
      const { data, error } = await supabase.from("catalog_items").select("*").order("name").limit(300);
      if (error) throw new Error("Lettura del listino non riuscita");
      return (data ?? []).map(rowToCatalogEntry);
    },

    extract: (transcript, items, catalog) => extractDocument(env, buildMessages(transcript, items, catalog)),
    extractClient: (transcript) => extractClient(env, buildClientMessages(transcript)),

    async needsClientHint(inspectionId) {
      const { data } = await supabase.from("inspections").select("client_id, address, client_hint").eq("id", inspectionId).maybeSingle();
      // Da assegnare (e nessun vocale ha ancora nominato il cliente), o assegnato ma senza indirizzo dei lavori.
      return !!data && ((data.client_id === null && data.client_hint === null) || (data.client_id !== null && data.address === null));
    },

    async apply(note, plan: MergePlan) {
      // 1) righe nuove (i collegamenti a righe nuove si risolvono dopo, quando conosciamo gli id)
      const idByRef = new Map<string, string>();
      if (plan.inserts.length > 0) {
        const { data, error } = await supabase
          .from("inspection_items")
          .insert(
            plan.inserts.map((i) => ({
              inspection_id: note.inspectionId,
              zone: i.zone,
              title: i.title,
              spoken_title: i.spokenTitle,
              kind: i.kind,
              detail: i.detail,
              included_material: i.includedMaterial,
              material_included: i.materialIncluded,
              room: i.room,
              quantity: i.quantity,
              unit: i.unit,
              visibility: i.visibility,
              blocks_price: i.blocksPrice,
              linked_item_id: i.linkedTo?.kind === "existing" ? i.linkedTo.id : null,
              source_note_id: i.sourceNoteId,
              sort_order: i.sortOrder,
              catalog_item_id: i.catalogItemId,
              catalog_guess_id: i.catalogGuessId,
              unit_price: i.unitPrice,
              material_cost: i.materialCost,
              spoken_price: i.spokenPrice,
            })),
          )
          .select("id");
        if (error || !data || data.length !== plan.inserts.length) throw new Error("Aggiornamento del documento non riuscito");
        plan.inserts.forEach((i, index) => idByRef.set(i.ref, data[index].id));

        for (const i of plan.inserts) {
          if (i.linkedTo?.kind !== "new") continue;
          const targetId = idByRef.get(i.linkedTo.ref);
          const ownId = idByRef.get(i.ref);
          if (!targetId || !ownId) continue;
          await supabase.from("inspection_items").update({ linked_item_id: targetId }).eq("id", ownId);
        }
      }

      // 2) modifiche: la condizione touched=false protegge anche se l'utente ha toccato la riga un attimo fa
      for (const u of plan.updates) {
        const { spokenPrice, includedMaterial, ...rest } = u.patch;
        const patch = {
          ...rest,
          ...(spokenPrice !== undefined ? { spoken_price: spokenPrice } : {}),
          ...(includedMaterial !== undefined ? { included_material: includedMaterial, material_included: true } : {}),
        };
        await supabase.from("inspection_items").update(patch).eq("id", u.id).eq("touched", false);
      }
    },
  };
}
