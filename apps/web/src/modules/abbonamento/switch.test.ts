import { describe, expect, it } from "vitest";
import { pendingSwitchOf, switchPhases, toSwitchAction } from "./switch";

const prices = { month: "price_m", year: "price_y" };
const now = 1_000_000;

describe("cambio di piano a fine periodo", () => {
  it("prima si finisce il periodo pagato, poi un anno a prezzo pieno, senza conti a giorni", () => {
    const phases = switchPhases({ priceId: "price_m", quantity: 1, start: 900_000, periodEnd: 1_200_000 }, { priceId: "price_y", interval: "year" });
    expect(phases).toEqual([
      { items: [{ price: "price_m", quantity: 1 }], start_date: 900_000, end_date: 1_200_000, proration_behavior: "none" },
      { items: [{ price: "price_y", quantity: 1 }], duration: { interval: "year", interval_count: 1 }, proration_behavior: "none" },
    ]);
  });

  it("in prova: i giorni gratis restano fino alla fine, poi parte l'annuale", () => {
    const [first] = switchPhases({ priceId: "price_m", quantity: 1, start: 900_000, periodEnd: 1_200_000, trial: true }, { priceId: "price_y", interval: "year" });
    expect(first.trial_end).toBe(1_200_000);
  });

  it("periodo senza durata: errore invece di una schedule sbagliata", () => {
    expect(() => switchPhases({ priceId: "price_m", quantity: 1, start: 5, periodEnd: 5 }, { priceId: "price_y", interval: "year" })).toThrow();
  });
});

describe("cambio gia' prenotato", () => {
  const schedule = (phases: unknown[], status = "active") => ({ status, phases });

  it("la fase futura con l'altro prezzo dice piano e data", () => {
    const s = schedule([
      { start_date: 900_000, items: [{ price: "price_m" }] },
      { start_date: 1_200_000, items: [{ price: { id: "price_y" } }] },
    ]);
    expect(pendingSwitchOf(s, "price_m", prices, now)).toEqual({ interval: "year", from: new Date(1_200_000_000).toISOString() });
  });

  it("nessuna schedule, schedule finita o fase futura con lo stesso prezzo: niente", () => {
    expect(pendingSwitchOf(null, "price_m", prices, now)).toBeNull();
    expect(pendingSwitchOf(schedule([{ start_date: 1_200_000, items: [{ price: "price_y" }] }], "released"), "price_m", prices, now)).toBeNull();
    expect(pendingSwitchOf(schedule([{ start_date: 1_200_000, items: [{ price: "price_m" }] }]), "price_m", prices, now)).toBeNull();
  });

  it("prezzo che non e' dei nostri piani: niente", () => {
    expect(pendingSwitchOf(schedule([{ start_date: 1_200_000, items: [{ price: "price_altro" }] }]), "price_m", prices, now)).toBeNull();
  });
});

describe("azione dal form", () => {
  it("solo prenota o annulla", () => {
    expect(toSwitchAction("schedule")).toBe("schedule");
    expect(toSwitchAction("undo")).toBe("undo");
    expect(toSwitchAction("now")).toBeNull();
    expect(toSwitchAction(null)).toBeNull();
  });
});
