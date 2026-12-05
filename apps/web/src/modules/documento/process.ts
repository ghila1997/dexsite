import { parseAiOutput, planMerge, type MergePlan } from "./merge";
import type { CatalogEntry } from "@/modules/listino/types";
import type { DocItem } from "./types";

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
  loadCatalog(): Promise<CatalogEntry[]>;
  extract(transcript: string, items: DocItem[], catalog: CatalogEntry[]): Promise<unknown>;
  apply(note: ClaimedNote, plan: MergePlan): Promise<void>;
};

export type ProcessResult = "done" | "skipped" | "error";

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
    const raw = await deps.extract(transcript, before, catalog);
    const ai = parseAiOutput(raw);

    // L'AI ci mette secondi: nel frattempo l'utente puo' aver toccato delle righe.
    const fresh = await deps.loadItems(note.inspectionId);
    const plan = planMerge(fresh, ai, note.id, catalog);
    await deps.apply(note, plan);

    await deps.setStatus(note.id, "done");
    return "done";
  } catch (e) {
    await deps.setStatus(note.id, "error", messageOf(e));
    return "error";
  }
}
