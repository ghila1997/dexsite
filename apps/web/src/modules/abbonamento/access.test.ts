import { describe, expect, it } from "vitest";
import { accessOf, bannerOf, billingOn, statusText, trialEndForCheckout, withSwitch, type BillingRow } from "./access";

const now = new Date("2026-12-10T12:00:00Z");
const later = "2026-12-20T12:00:00Z";
const earlier = "2026-12-01T12:00:00Z";
const base: BillingRow = {
  free: false,
  trial_ends_at: later,
  status: null,
  cancel_at_period_end: false,
  cancel_at: null,
  current_period_end: null,
};

describe("accessOf", () => {
  it("nessuna riga: bloccato (mai aperto per sbaglio)", () => {
    expect(accessOf(null, now)).toEqual({ kind: "expired", active: false, until: null });
  });

  it("gratis: sempre attivo", () => {
    expect(accessOf({ ...base, free: true, trial_ends_at: earlier }, now).active).toBe(true);
  });

  it("prova in corso e prova finita", () => {
    expect(accessOf(base, now)).toEqual({ kind: "trial", active: true, until: new Date(later) });
    expect(accessOf({ ...base, trial_ends_at: earlier }, now)).toEqual({ kind: "expired", active: false, until: null });
  });

  it("active e trialing di Stripe: attivo fino al rinnovo", () => {
    for (const status of ["active", "trialing"]) {
      expect(accessOf({ ...base, trial_ends_at: earlier, status, current_period_end: later }, now)).toEqual({
        kind: "active",
        active: true,
        until: new Date(later),
      });
    }
  });

  it("disdetto: attivo fino a fine periodo, poi scaduto", () => {
    const row = { ...base, trial_ends_at: earlier, status: "active", cancel_at_period_end: true, current_period_end: later };
    expect(accessOf(row, now)).toEqual({ kind: "ending", active: true, until: new Date(later) });
    expect(accessOf(row, new Date("2026-12-21T00:00:00Z")).active).toBe(false);
    // Il portale di Stripe puo' usare cancel_at invece di cancel_at_period_end.
    const at = { ...base, trial_ends_at: earlier, status: "active", cancel_at: later, current_period_end: "2027-01-10T00:00:00Z" };
    expect(accessOf(at, now)).toEqual({ kind: "ending", active: true, until: new Date(later) });
  });

  it("carta rifiutata: attivo mentre Stripe riprova, con l'avviso", () => {
    expect(accessOf({ ...base, trial_ends_at: earlier, status: "past_due", current_period_end: earlier }, now)).toEqual({
      kind: "past_due",
      active: true,
      until: null,
    });
  });

  it("unpaid, canceled, incomplete: scaduto, ma la prova non ancora finita resta", () => {
    for (const status of ["unpaid", "canceled", "incomplete", "incomplete_expired", "paused"]) {
      expect(accessOf({ ...base, trial_ends_at: earlier, status }, now).active).toBe(false);
      expect(accessOf({ ...base, status }, now).kind).toBe("trial");
    }
  });
});

describe("statusText", () => {
  it("in italiano, con la data", () => {
    expect(statusText(accessOf(base, now), now)).toBe("In prova fino al 20 dicembre");
    expect(statusText(accessOf({ ...base, trial_ends_at: earlier }, now))).toBe("Scaduto");
    expect(statusText(accessOf({ ...base, free: true }, now))).toBe("Gratuito");
  });

  it("l'anno compare solo se non e' quello in corso", () => {
    const annual = { ...base, trial_ends_at: earlier, status: "active", current_period_end: "2027-12-09T17:36:37Z" };
    expect(statusText(accessOf(annual, now), now)).toBe("Attivo, prossimo addebito il 9 dicembre 2027");
    expect(statusText(accessOf({ ...annual, cancel_at: "2027-12-09T17:36:37Z" }, now), now)).toBe("Disdetto, attivo fino al 9 dicembre 2027");
    // 31 dicembre sera a Roma e' gia' 1 gennaio: conta l'anno italiano.
    const newYearEve = new Date("2026-12-31T23:30:00Z");
    expect(statusText(accessOf({ ...base, trial_ends_at: "2027-01-05T12:00:00Z" }, newYearEve), newYearEve)).toBe("In prova fino al 5 gennaio");
  });
});

describe("trialEndForCheckout", () => {
  it("abbonandosi in prova il primo addebito parte a fine prova", () => {
    expect(trialEndForCheckout(accessOf(base, now), now)).toBe(Date.parse(later) / 1000);
  });

  it("a meno di 49 ore dalla fine, o fuori dalla prova, si addebita subito", () => {
    expect(trialEndForCheckout(accessOf({ ...base, trial_ends_at: "2026-12-12T13:00:00Z" }, now), now)).toBe(Date.parse("2026-12-12T13:00:00Z") / 1000);
    expect(trialEndForCheckout(accessOf({ ...base, trial_ends_at: "2026-12-12T12:00:00Z" }, now), now)).toBeNull();
    expect(trialEndForCheckout(accessOf({ ...base, trial_ends_at: earlier }, now), now)).toBeNull();
    expect(trialEndForCheckout(accessOf({ ...base, free: true }, now), now)).toBeNull();
  });
});

describe("trialDaysLeft", () => {
  it("giorni di prova rimasti, per eccesso; null fuori dalla prova", async () => {
    const { trialDaysLeft } = await import("./access");
    expect(trialDaysLeft(accessOf({ ...base, trial_ends_at: "2026-12-12T11:00:00Z" }, now), now)).toBe(2);
    expect(trialDaysLeft(accessOf({ ...base, free: true }, now), now)).toBeNull();
  });
});

describe("interruttore dell'abbonamento", () => {
  const expired = { kind: "expired", active: false, until: null } as const;

  it("e' acceso solo se acceso apposta, con chiave di Stripe e i due prezzi", () => {
    const on = { BILLING_ENABLED: "true", STRIPE_SECRET_KEY: "sk_test_x", STRIPE_PRICE_ID: "price_x", STRIPE_PRICE_ID_ANNUAL: "price_y" };
    expect(billingOn(on)).toBe(true);
    expect(billingOn({ ...on, BILLING_ENABLED: undefined })).toBe(false);
    expect(billingOn({ ...on, BILLING_ENABLED: "false" })).toBe(false);
    expect(billingOn({ ...on, STRIPE_PRICE_ID_ANNUAL: "" })).toBe(false);
    expect(billingOn({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_PRICE_ID: "price_x" })).toBe(false);
    expect(billingOn({ STRIPE_SECRET_KEY: "sk_test_x" })).toBe(false);
    expect(billingOn({ STRIPE_PRICE_ID: "price_x", STRIPE_PRICE_ID_ANNUAL: "price_y" })).toBe(false);
    expect(billingOn({ STRIPE_SECRET_KEY: "", STRIPE_PRICE_ID: "", STRIPE_PRICE_ID_ANNUAL: "" })).toBe(false);
  });

  it("spento: nessuno e' bloccato, nemmeno a prova finita", () => {
    expect(withSwitch(expired, false)).toEqual({ kind: "free", active: true, until: null, beta: true });
  });

  it("acceso: lo stato resta quello vero", () => {
    expect(withSwitch(expired, true)).toEqual(expired);
  });
});

describe("bannerOf", () => {
  const trial = (until: string) => accessOf({ ...base, trial_ends_at: until }, now);

  it("prova con tanti giorni: banner calmo con la barretta", () => {
    const b = bannerOf(trial(later), now);
    expect(b).toMatchObject({ tone: "calm", title: "Prova gratuita · 10 giorni", href: "/app/tu/abbonamento" });
    expect(b?.progress).toBeCloseTo(10 / 30);
  });

  it("ultimi 3 giorni: avviso che porta dritto ai piani", () => {
    expect(bannerOf(trial("2026-12-12T12:00:00Z"), now)).toMatchObject({ tone: "warn", title: "La prova finisce tra 2 giorni", href: "/app/tu/abbonamento/piano" });
    expect(bannerOf(trial("2026-12-11T10:00:00Z"), now)?.title).toBe("La prova finisce domani");
    expect(bannerOf(trial("2026-12-13T12:00:00Z"), now)?.tone).toBe("warn");
    expect(bannerOf(trial("2026-12-14T12:00:00Z"), now)?.tone).toBe("calm");
  });

  it("prova finita, abbonamento terminato, carta rifiutata", () => {
    expect(bannerOf(accessOf({ ...base, trial_ends_at: earlier }, now), now)?.title).toBe("La prova è finita");
    expect(bannerOf(accessOf({ ...base, trial_ends_at: earlier, status: "canceled" }, now), now)?.title).toBe("Abbonamento terminato");
    expect(bannerOf(accessOf({ ...base, status: "past_due" }, now), now)?.cta).toBe("Aggiorna");
  });

  it("attivo o gratuito: nessun banner", () => {
    expect(bannerOf(accessOf({ ...base, free: true }, now), now)).toBeNull();
    expect(bannerOf(accessOf({ ...base, status: "active", current_period_end: later }, now), now)).toBeNull();
  });
});
