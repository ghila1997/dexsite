import { afterEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const billing = vi.fn();
const noteUpdate = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from: (table: string) =>
      table === "billing"
        ? { select: () => ({ maybeSingle: async () => ({ data: billing() }) }) }
        : { update: (v: unknown) => ({ eq: () => ({ in: async () => noteUpdate(v) }) }) },
  }),
}));

const FREE = { free: true, trial_ends_at: "2000-01-01T00:00:00Z", status: null, cancel_at_period_end: false, cancel_at: null, current_period_end: null };
const EXPIRED = { ...FREE, free: false };

import { POST } from "./route";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const VALID = "11111111-1111-4111-8111-111111111111";

afterEach(() => {
  vi.unstubAllEnvs();
  getUser.mockReset();
  billing.mockReset();
  noteUpdate.mockReset();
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

  it("402 con la prova scaduta: il vocale non va all'AI e mostra il motivo", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    vi.stubEnv("BILLING_ENABLED", "true");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("STRIPE_PRICE_ID", "price_x");
    vi.stubEnv("STRIPE_PRICE_ID_ANNUAL", "price_y");
    billing.mockReturnValue(EXPIRED);
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(402);
    expect(noteUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "error" }));
  });

  it("senza Stripe configurato la prova scaduta non blocca", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("STRIPE_PRICE_ID", "");
    vi.stubEnv("STRIPE_PRICE_ID_ANNUAL", "");
    vi.stubEnv("DEEPGRAM_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    billing.mockReturnValue(EXPIRED);
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).not.toBe(402);
    expect(noteUpdate).not.toHaveBeenCalled();
  });

  it("503 con errore di configurazione se mancano le chiavi dei provider", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    billing.mockReturnValue(FREE);
    vi.stubEnv("DEEPGRAM_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "config" });
  });
});
