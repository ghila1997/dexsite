import { afterEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser } }),
}));

import { POST } from "./route";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const VALID = "11111111-1111-4111-8111-111111111111";

afterEach(() => {
  vi.unstubAllEnvs();
  getUser.mockReset();
});

describe("POST /api/voice-notes/[id]/process", () => {
  it("400 se l'id non e' un uuid", async () => {
    const res = await POST(new Request("http://x", { method: "POST" }), ctx("non-uuid"));
    expect(res.status).toBe(400);
  });

  it("401 senza utente loggato", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(401);
  });

  it("503 con errore di configurazione se mancano le chiavi dei provider", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    vi.stubEnv("DEEPGRAM_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "config" });
  });
});
