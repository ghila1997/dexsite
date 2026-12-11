import { afterEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const billing = vi.fn();
const noteUpdate = vi.fn();
const todayCount = vi.fn((): { count: number | null; error: unknown } => ({ count: 0, error: null }));
const countFilters = vi.fn();
const errorInsert = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from: (table: string) => {
      if (table === "billing") return { select: () => ({ maybeSingle: async () => ({ data: billing() }) }) };
      if (table === "app_errors") return { insert: async (v: unknown) => errorInsert(v) };
      return {
        update: (v: unknown) => ({ eq: () => ({ in: async () => noteUpdate(v) }) }),
        select: () => ({
          gte: (col: string, since: string) => ({
            neq: async (c2: string, id: string) => {
              countFilters({ col, since, c2, id });
              return todayCount();
            },
          }),
        }),
      };
    },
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
  todayCount.mockReset();
  todayCount.mockReturnValue({ count: 0, error: null });
  countFilters.mockReset();
  errorInsert.mockReset();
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

  it("429 oltre i vocali di oggi: il vocale resta salvato con il motivo e si registra in app_errors", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    billing.mockReturnValue(FREE);
    todayCount.mockReturnValue({ count: 40, error: null });
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(429);
    expect(noteUpdate).toHaveBeenCalledWith({
      status: "error",
      error: "Hai fatto 40 vocali oggi: da domani riparte. Il vocale è salvato, tocca Riprova.",
    });
    expect(errorInsert).toHaveBeenCalledWith(expect.objectContaining({ source: "request" }));
    // Conta da inizio giornata e senza il vocale stesso: un Riprova non conta due volte.
    expect(countFilters).toHaveBeenCalledWith(expect.objectContaining({ col: "claimed_at", c2: "id", id: VALID }));
  });

  it("sotto il limite si va avanti (qui fino all'errore di configurazione)", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    billing.mockReturnValue(FREE);
    todayCount.mockReturnValue({ count: 39, error: null });
    vi.stubEnv("DEEPGRAM_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(503);
    expect(noteUpdate).not.toHaveBeenCalled();
  });

  it("se il conteggio non riesce non blocca", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    billing.mockReturnValue(FREE);
    todayCount.mockReturnValue({ count: null, error: new Error("db") });
    vi.stubEnv("DEEPGRAM_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(503);
  });

  it("il tetto si abbassa con VOICE_DAILY_LIMIT (anteprime)", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    billing.mockReturnValue(FREE);
    vi.stubEnv("VOICE_DAILY_LIMIT", "2");
    todayCount.mockReturnValue({ count: 2, error: null });
    const res = await POST(new Request("http://x", { method: "POST" }), ctx(VALID));
    expect(res.status).toBe(429);
  });
});
