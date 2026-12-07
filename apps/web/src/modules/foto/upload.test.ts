import { describe, expect, it } from "vitest";
import { photoPath, uploadPhoto } from "./upload";
import type { PendingPhoto } from "./types";

const photo: PendingPhoto = { id: "p1", ownerId: "u1", inspectionId: "i1", itemId: "v1", blob: new Blob(["x"]), createdAt: 1, attempts: 0 };

function fake(errors: ({ code: string } | null)[], fileError: { statusCode?: string; message?: string } | null = null) {
  const rows: Record<string, unknown>[] = [];
  const supabase = {
    storage: { from: () => ({ upload: async () => ({ error: fileError }) }) },
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        rows.push(row);
        return { error: errors.shift() ?? null };
      },
    }),
  };
  return { supabase: supabase as unknown as Parameters<typeof uploadPhoto>[0], rows };
}

describe("foto: invio", () => {
  it("percorso nella cartella dell'utente", () => {
    expect(photoPath(photo)).toBe("u1/i1/p1.jpg");
  });
  it("registra la foto sulla sua voce", async () => {
    const f = fake([]);
    await uploadPhoto(f.supabase, photo);
    expect(f.rows).toEqual([{ id: "p1", inspection_id: "i1", item_id: "v1", storage_path: "u1/i1/p1.jpg", size_bytes: 1 }]);
  });
  it("voce eliminata nel frattempo: la foto resta del sopralluogo", async () => {
    const f = fake([{ code: "23503" }, null]);
    await uploadPhoto(f.supabase, photo);
    expect(f.rows.map((r) => r.item_id)).toEqual(["v1", null]);
  });
  it("gia' inviata (file e riga): non e' un errore", async () => {
    const f = fake([{ code: "23505" }], { statusCode: "409" });
    await expect(uploadPhoto(f.supabase, photo)).resolves.toBeUndefined();
  });
  it("altri errori: resta in coda", async () => {
    const f = fake([{ code: "42501" }]);
    await expect(uploadPhoto(f.supabase, photo)).rejects.toMatchObject({ code: "42501" });
  });
});
