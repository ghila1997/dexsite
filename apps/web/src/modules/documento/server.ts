import type { SupabaseClient } from "@supabase/supabase-js";
import { transcribeUrl } from "@/lib/deepgram";
import type { ServerEnv } from "@/lib/env-server";
import { extractClient, extractDocument } from "@/lib/openai";
import { buildClientMessages } from "@/modules/stato/client-prompt";
import { autoAssign } from "@/modules/stato/hint";
import { toPickClients } from "@/modules/stato/pick";
import type { Database } from "@/lib/supabase/database.types";
import type { MergePlan } from "./merge";
import { buildMessages } from "./prompt";
import { rowToCatalogEntry, rowToDocItem } from "./rows";

export { rowToCatalogEntry, rowToDocItem };
import type { ProcessDeps } from "./process";
import type { DocItem } from "./types";

/** Un vocale rimasto in "transcribing/extracting" da piu' di cosi' e' considerato bloccato e si puo' riprendere. */
const STALE_MS = 5 * 60 * 1000;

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

    extract: (transcript, items, catalog, laborTotal) => extractDocument(env, buildMessages(transcript, items, catalog, laborTotal ?? null)),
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
              labor_qty: i.laborQty,
              labor_unit: i.laborUnit,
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
        const { spokenPrice, includedMaterial, laborQty, laborUnit, ...rest } = u.patch;
        const patch = {
          ...rest,
          ...(spokenPrice !== undefined ? { spoken_price: spokenPrice } : {}),
          ...(laborQty !== undefined ? { labor_qty: laborQty, labor_unit: laborUnit ?? "ore" } : {}),
          ...(includedMaterial !== undefined ? { included_material: includedMaterial, material_included: true } : {}),
        };
        await supabase.from("inspection_items").update(patch).eq("id", u.id).eq("touched", false);
      }

      // 3) tempo dell'insieme detto nel vocale: diventa la manodopera generale (sostituisce quella scritta prima)
      if (plan.laborTotal) {
        const t = plan.laborTotal;
        const { error } = await supabase
          .from("inspections")
          .update({
            labor_total_qty: t.qty,
            labor_total_unit: t.unit,
            labor_total_price: null,
            labor_seen_hours: t.seenHours,
            labor_seen_days: t.seenDays,
          })
          .eq("id", note.inspectionId);
        if (error) throw new Error("Aggiornamento della manodopera non riuscito");
      }
    },

    async loadLaborTotal(inspectionId) {
      const { data } = await supabase
        .from("inspections")
        .select("labor_total_qty, labor_total_unit, labor_total_price")
        .eq("id", inspectionId)
        .maybeSingle();
      return data ? { qty: data.labor_total_qty, unit: data.labor_total_unit, price: data.labor_total_price } : null;
    },
  };
}
