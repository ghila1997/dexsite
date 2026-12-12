import { parseAiOutput, planMerge, type MergePlan } from "./merge";
import type { CatalogEntry } from "@/modules/listino/types";
import type { LaborTotalHint } from "./prompt";
import type { DocItem } from "./types";
import { parseClientOutput } from "@/modules/stato/client-prompt";

export type ClaimedNote = {
  id: string;
  inspectionId: string;
  storagePath: string;
  /** Presente se la trascrizione era gia' stata fatta (nuovo tentativo dopo un errore). */
  transcript: string | null;
};

export type ProcessStatus = "extracting" | "done" | "error";

/** Tutto cio' che tocca rete e database: iniettato, cosi' la logica si prova senza. */
export type ProcessDeps = {
  /** Prende in carico il vocale in modo atomico; null se e' gia' in lavorazione o finito. */
  claim(noteId: string): Promise<ClaimedNote | null>;
  setStatus(noteId: string, status: ProcessStatus, error?: string): Promise<void>;
  saveTranscript(noteId: string, transcript: string): Promise<void>;
  signedUrl(storagePath: string): Promise<string>;
  transcribe(audioUrl: string): Promise<string>;
  loadItems(inspectionId: string): Promise<DocItem[]>;
  /** Chiavi delle voci eliminate a mano in questo sopralluogo (vedi removedKey). */
  loadRemoved(inspectionId: string): Promise<string[]>;
  loadCatalog(): Promise<CatalogEntry[]>;
  extract(transcript: string, items: DocItem[], catalog: CatalogEntry[], laborTotal?: LaborTotalHint): Promise<unknown>;
  /** La manodopera generale gia' scritta, perche' l'AI sappia che c'e'. Facoltativa. */
  loadLaborTotal?(inspectionId: string): Promise<LaborTotalHint>;
  apply(note: ClaimedNote, plan: MergePlan): Promise<void>;
  /** Vero se il sopralluogo e' da assegnare senza un suggerimento sul cliente, o assegnato ma senza indirizzo dei lavori. */
  needsClientHint(inspectionId: string): Promise<boolean>;
  /** Chiamata AI separata e piccola: cliente e indirizzo nominati nel vocale. */
  extractClient(transcript: string): Promise<unknown>;
  /** Salva cliente e indirizzo nominati, solo su un sopralluogo ancora da assegnare. */
  saveClientHint(inspectionId: string, hint: { name: string | null; address: string | null }): Promise<void>;
  /** Scrive l'indirizzo detto se manca; se il suggerimento porta a un solo cliente possibile, assegna il sopralluogo. */
  assignFromHint(inspectionId: string, hint: { name: string | null; address: string | null }): Promise<void>;
};

export type ProcessResult = "done" | "skipped" | "error";

/**
 * Per i sopralluoghi non ancora assegnati (o senza indirizzo dei lavori): chiede all'AI (a parte, per non disturbare
 * l'estrazione delle voci) chi e' il cliente nominato. Qualunque errore qui si ignora: il vocale resta fatto.
 */
async function suggestClient(note: ClaimedNote, transcript: string, deps: ProcessDeps): Promise<void> {
  try {
    if (!(await deps.needsClientHint(note.inspectionId))) return;
    const hint = parseClientOutput(await deps.extractClient(transcript));
    if (!hint) return;
    await deps.saveClientHint(note.inspectionId, hint);
    await deps.assignFromHint(note.inspectionId, hint);
  } catch {
    // Il suggerimento e' un aiuto: se manca, il cliente si sceglie a mano.
  }
}

function messageOf(e: unknown): string {
  const text = e instanceof Error ? e.message : "Errore sconosciuto";
  return text.slice(0, 300);
}

/**
 * Elabora un vocale: trascrive, estrae, aggiorna il documento. Sicuro da ripetere:
 * un vocale gia' in lavorazione viene saltato, uno fallito riparte da dove si era fermato.
 */
export async function processVoiceNote(noteId: string, deps: ProcessDeps): Promise<ProcessResult> {
  const note = await deps.claim(noteId);
  if (!note) return "skipped";

  try {
    let transcript = note.transcript;
    if (transcript === null) {
      const url = await deps.signedUrl(note.storagePath);
      transcript = (await deps.transcribe(url)).trim();
      await deps.saveTranscript(note.id, transcript);
    }
    if (transcript === "") {
      await deps.setStatus(note.id, "done");
      return "done";
    }

    await deps.setStatus(note.id, "extracting");
    const before = await deps.loadItems(note.inspectionId);
    const catalog = await deps.loadCatalog();
    const laborTotal = deps.loadLaborTotal ? await deps.loadLaborTotal(note.inspectionId) : null;
    const raw = await deps.extract(transcript, before, catalog, laborTotal);
    const ai = parseAiOutput(raw);

    // L'AI ci mette secondi: nel frattempo l'utente puo' aver toccato delle righe.
    const [fresh, removed] = await Promise.all([deps.loadItems(note.inspectionId), deps.loadRemoved(note.inspectionId)]);
    const plan = planMerge(fresh, ai, note.id, catalog, removed);
    await deps.apply(note, plan);

    await suggestClient(note, transcript, deps);

    await deps.setStatus(note.id, "done");
    return "done";
  } catch (e) {
    await deps.setStatus(note.id, "error", messageOf(e));
    return "error";
  }
}
