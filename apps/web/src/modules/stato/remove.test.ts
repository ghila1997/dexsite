import { describe, expect, it } from "vitest";
import {
  deleteClient,
  deleteInspection,
  deleteItem,
  deleteVoiceNote,
  inspectionLines,
  parentLines,
  voiceNoteLines,
} from "./remove";

type Result = { data?: unknown; error?: unknown; count?: number };

/** Finto Supabase: registra ogni operazione nell'ordine; le risposte si scelgono per "tabella:operazione". */
function fakeDb(answers: Record<string, Result> = {}) {
  const log: string[] = [];
  function builder(table: string) {
    let op = "select";
    const filters: string[] = [];
    const q = {
      select: () => q,
      delete: () => ((op = "delete"), q),
      insert: (row: unknown) => ((op = "insert"), filters.push(JSON.stringify(row)), q),
      eq: (c: string, v: unknown) => (filters.push(`${c}=${v}`), q),
      in: (c: string, v: unknown[]) => (filters.push(`${c} in ${v.join(",")}`), q),
      maybeSingle: () => q,
      then(resolve: (r: Result) => void) {
        log.push(`${table}:${op} ${filters.join(" ")}`.trim());
        const a = answers[`${table}:${op}`] ?? (op === "delete" ? { data: [{ id: "x" }] } : { data: [] });
        resolve({ error: null, ...a });
      },
    };
    return q;
  }
  const db = {
    from: builder,
    storage: {
      from: (bucket: string) => ({
        remove: async (paths: string[]) => {
          log.push(`${bucket}:remove ${paths.join(",")}`);
          return answers[`${bucket}:remove`] ?? { error: null };
        },
      }),
    },
    rpc: async () => ({ data: true, error: null }),
  };
  return { db: db as unknown as Parameters<typeof deleteInspection>[0], log };
}

describe("deleteInspection", () => {
  it("toglie prima l'audio, poi il sopralluogo", async () => {
    const { db, log } = fakeDb({ "voice_notes:select": { data: [{ storage_path: "u/i/a.m4a" }, { storage_path: "u/i/b.m4a" }] } });
    await deleteInspection(db, "i1");
    expect(log).toEqual([
      "voice_notes:select inspection_id in i1",
      "audio:remove u/i/a.m4a,u/i/b.m4a",
      "inspection_photos:select inspection_id in i1",
      "inspections:delete id=i1",
    ]);
  });

  it("toglie anche le foto; se non si tolgono, non elimina niente", async () => {
    const ok = fakeDb({ "inspection_photos:select": { data: [{ storage_path: "u/i/f.jpg" }] } });
    await deleteInspection(ok.db, "i1");
    expect(ok.log).toContain("photos:remove u/i/f.jpg");
    const ko = fakeDb({ "inspection_photos:select": { data: [{ storage_path: "u/i/f.jpg" }] }, "photos:remove": { error: { message: "rete" } } });
    await expect(deleteInspection(ko.db, "i1")).rejects.toThrow("foto");
    expect(ko.log.some((l) => l.startsWith("inspections:delete"))).toBe(false);
  });

  it("se l'audio non si toglie, non elimina niente", async () => {
    const { db, log } = fakeDb({
      "voice_notes:select": { data: [{ storage_path: "u/i/a.m4a" }] },
      "audio:remove": { error: { message: "rete" } },
    });
    await expect(deleteInspection(db, "i1")).rejects.toThrow("file audio");
    expect(log.some((l) => l.startsWith("inspections:delete"))).toBe(false);
  });

  it("niente eliminato (riga altrui o gia' tolta): errore", async () => {
    const { db } = fakeDb({ "inspections:delete": { data: [] } });
    await expect(deleteInspection(db, "i1")).rejects.toThrow("Impossibile eliminare");
  });
});

describe("deleteClient", () => {
  it("raccoglie l'audio di tutti i cantieri e sopralluoghi, poi elimina il cliente", async () => {
    const { db, log } = fakeDb({
      "sites:select": { data: [{ id: "s1" }, { id: "s2" }] },
      "inspections:select": { data: [{ id: "i1" }, { id: "i2" }] },
      "voice_notes:select": { data: [{ storage_path: "p1" }] },
    });
    expect(await deleteClient(db, "c1")).toEqual(["i1", "i2"]);
    expect(log).toEqual([
      "sites:select client_id=c1",
      "inspections:select site_id in s1,s2",
      "voice_notes:select inspection_id in i1,i2",
      "audio:remove p1",
      "inspection_photos:select inspection_id in i1,i2",
      "clients:delete id=c1",
    ]);
  });
});

describe("deleteVoiceNote", () => {
  it("toglie le voci non toccate nate dal vocale, l'audio e il vocale", async () => {
    const { db, log } = fakeDb({ "voice_notes:select": { data: { storage_path: "u/i/n.m4a" } } });
    await deleteVoiceNote(db, "n1");
    expect(log).toEqual([
      "voice_notes:select id=n1",
      "inspection_items:delete source_note_id=n1 touched=false",
      "audio:remove u/i/n.m4a",
      "voice_notes:delete id=n1",
    ]);
  });
});

describe("deleteItem", () => {
  it("si ricorda la voce prima di toglierla", async () => {
    const { db, log } = fakeDb();
    await deleteItem(db, { id: "r1", inspectionId: "i1", zone: "items", title: " Stuccare  Crepe" });
    expect(log).toEqual([
      'removed_items:insert {"inspection_id":"i1","title_key":"items|stuccare crepe"}',
      "inspection_items:delete id=r1",
    ]);
  });
});

describe("testi della conferma", () => {
  it("sopralluogo: vocali, voci e preventivo inviato", () => {
    expect(inspectionLines({ notes: 3, items: 6, tasks: 1, context: 0, photos: 4, quoteSent: true })).toEqual([
      "3 vocali, con audio e trascrizioni",
      "4 foto",
      "6 righe, 1 attività",
      "Il preventivo, già inviato al cliente",
    ]);
    expect(inspectionLines({ notes: 0, items: 0, tasks: 0, context: 0, quoteSent: false })).toEqual(["Il preventivo"]);
  });

  it("vocale: cosa va via e cosa resta", () => {
    expect(voiceNoteLines({ removed: 1, kept: ["Smalto ringhiera"] })).toEqual([
      "Audio e trascrizione",
      "1 riga generata da questo vocale",
      "«Smalto ringhiera» resta: modificata a mano",
    ]);
  });

  it("cliente e cantiere", () => {
    expect(parentLines({ sites: 2, inspections: 1, notes: 4 }, true)).toEqual([
      "2 cantieri",
      "1 sopralluogo con righe e preventivi",
      "4 vocali, con audio",
    ]);
    expect(parentLines({ sites: 1, inspections: 0, notes: 0 }, false)).toEqual(["Solo l'anagrafica (nessun sopralluogo)"]);
  });
});
