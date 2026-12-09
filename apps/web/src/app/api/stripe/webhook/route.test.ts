import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const handleEvent = vi.fn(async () => "saved");
vi.mock("@/modules/abbonamento/webhook", () => ({ handleEvent: (...a: unknown[]) => handleEvent(...(a as [])) }));
vi.mock("@/modules/abbonamento/server", () => ({ webhookDeps: () => ({}) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));

import { POST } from "./route";

const SECRET = "whsec_test_segreto";
const body = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_1" } } });
const signed = (payload: string, secret = SECRET) => new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload, secret });
const req = (payload: string, signature?: string) =>
  new Request("http://x/api/stripe/webhook", { method: "POST", body: payload, headers: signature ? { "stripe-signature": signature } : {} });

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("STRIPE_PRICE_ID", "price_x");
  vi.stubEnv("STRIPE_PRICE_ID_ANNUAL", "price_y");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
});
afterEach(() => {
  vi.unstubAllEnvs();
  handleEvent.mockClear();
});

describe("POST /api/stripe/webhook", () => {
  it("senza firma o con la firma sbagliata: 400, niente salvato", async () => {
    expect((await POST(req(body))).status).toBe(400);
    expect((await POST(req(body, signed(body, "whsec_altro")))).status).toBe(400);
    // Corpo cambiato dopo la firma.
    expect((await POST(req(body.replace("sub_1", "sub_2"), signed(body)))).status).toBe(400);
    expect(handleEvent).not.toHaveBeenCalled();
  });

  it("con la firma giusta: elabora l'avviso", async () => {
    const res = await POST(req(body, signed(body)));
    expect(res.status).toBe(200);
    expect(handleEvent).toHaveBeenCalledTimes(1);
  });

  it("errore nel salvataggio: 500, cosi' Stripe lo rimanda", async () => {
    handleEvent.mockRejectedValueOnce(new Error("db"));
    expect((await POST(req(body, signed(body)))).status).toBe(500);
  });

  it("senza chiavi: 503", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect((await POST(req(body, signed(body)))).status).toBe(503);
  });
});
