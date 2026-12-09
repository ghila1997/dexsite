import { describe, expect, it } from "vitest";
import { annualSaving, parseBillingEnv, priceIdFor, toInterval } from "./stripe";

const ok = {
  STRIPE_SECRET_KEY: "sk_test_x",
  STRIPE_WEBHOOK_SECRET: "whsec_x",
  STRIPE_PRICE_ID: "price_m",
  STRIPE_PRICE_ID_ANNUAL: "price_a",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

describe("cadenza dell'abbonamento", () => {
  it("solo 'year' sceglie l'annuale, tutto il resto il mensile", () => {
    expect(toInterval("year")).toBe("year");
    expect(toInterval("month")).toBe("month");
    expect(toInterval("price_a")).toBe("month");
    expect(toInterval(null)).toBe("month");
  });

  it("sceglie il prezzo dal server in base alla cadenza", () => {
    const env = parseBillingEnv(ok);
    expect(priceIdFor(env, "month")).toBe("price_m");
    expect(priceIdFor(env, "year")).toBe("price_a");
  });

  it("senza il prezzo annuale l'abbonamento non e' configurato e l'errore lo nomina", () => {
    expect(() => parseBillingEnv({ ...ok, STRIPE_PRICE_ID_ANNUAL: undefined })).toThrow(/STRIPE_PRICE_ID_ANNUAL/);
  });

  it("calcola il risparmio dell'annuale su dodici mesi", () => {
    expect(annualSaving({ month: 29, year: 290 })).toBe(17);
    expect(annualSaving({ month: 29, year: 348 })).toBe(0);
    expect(annualSaving({ month: 29, year: 400 })).toBe(0);
  });
});
