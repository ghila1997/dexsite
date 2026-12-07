import { describe, expect, it } from "vitest";
import { isAlreadyExists, storagePathFor, uploadVoiceNote } from "./upload";

describe("isAlreadyExists", () => {
  it("riconosce il file gia' caricato (409 / messaggio)", () => {
    expect(isAlreadyExists({ statusCode: "409" })).toBe(true);
    expect(isAlreadyExists({ statusCode: 409 })).toBe(true);
    expect(isAlreadyExists({ message: "The resource already exists" })).toBe(true);
  });
  it("altri errori non lo sono", () => {
    expect(isAlreadyExists({ statusCode: "500", message: "boom" })).toBe(false);
    expect(isAlreadyExists(null)).toBe(false);
  });
});

describe("storagePathFor", () => {
  it("cartella dell'utente, poi sopralluogo, poi il vocale", () => {
    expect(
      storagePathFor({ id: "n1", ownerId: "u1", inspectionId: "i1", mime: "audio/webm;codecs=opus" }),
    ).toBe("u1/i1/n1.webm");
    expect(storagePathFor({ id: "n2", ownerId: "u1", inspectionId: "i1", mime: "audio/mp4" })).toBe("u1/i1/n2.m4a");
  });
});

describe("uploadVoiceNote con registrazione rapida", () => {
  type Call = { table: string; row: Record<string, unknown> };
  function fakeSupabase(insertErrors: Record<string, { code: string } | null> = {}) {
    const calls: Call[] = [];
    const supabase = {
      storage: { from: () => ({ upload: async () => ({ error: null }) }) },
      from: (table: string) => ({
        insert: async (row: Record<string, unknown>) => {
          calls.push({ table, row });
          return { error: insertErrors[table] ?? null };
        },
      }),
    };
    return { supabase: supabase as unknown as Parameters<typeof uploadVoiceNote>[0], calls };
  }
  const note = {
    id: "n1",
    ownerId: "u1",
    inspectionId: "i1",
    blob: new Blob(["x"]),
    mime: "audio/mp4",
    durationMs: 3000,
    createdAt: 1,
    attempts: 0,
  };

  it("crea prima il sopralluogo senza cantiere, poi il vocale", async () => {
    const { supabase, calls } = fakeSupabase();
    await uploadVoiceNote(supabase, { ...note, createInspection: true });
    expect(calls.map((c) => c.table)).toEqual(["inspections", "voice_notes"]);
    expect(calls[0].row).toEqual({ id: "i1", site_id: null });
  });

  it("sopralluogo gia' creato da un tentativo precedente: va avanti", async () => {
    const { supabase, calls } = fakeSupabase({ inspections: { code: "23505" } });
    await uploadVoiceNote(supabase, { ...note, createInspection: true });
    expect(calls.map((c) => c.table)).toEqual(["inspections", "voice_notes"]);
  });

  it("altro errore sul sopralluogo: si ferma e il vocale resta in coda", async () => {
    const { supabase, calls } = fakeSupabase({ inspections: { code: "42501" } });
    await expect(uploadVoiceNote(supabase, { ...note, createInspection: true })).rejects.toBeTruthy();
    expect(calls.map((c) => c.table)).toEqual(["inspections"]);
  });

  it("vocale normale: nessun sopralluogo creato", async () => {
    const { supabase, calls } = fakeSupabase();
    await uploadVoiceNote(supabase, note);
    expect(calls.map((c) => c.table)).toEqual(["voice_notes"]);
  });
});
