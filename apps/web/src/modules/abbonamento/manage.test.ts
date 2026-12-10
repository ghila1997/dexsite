import { describe, expect, it } from "vitest";
import { canCancel, canResume, toCancelReason, toManageAction } from "./manage";

describe("disdetta e riattivazione dall'app", () => {
  it("accetta solo le due azioni", () => {
    expect(toManageAction("cancel")).toBe("cancel");
    expect(toManageAction("resume")).toBe("resume");
    expect(toManageAction("delete")).toBeNull();
  });

  it("il motivo e' facoltativo e solo tra quelli offerti", () => {
    expect(toCancelReason("unused")).toBe("unused");
    expect(toCancelReason("")).toBeNull();
    expect(toCancelReason("customer_service")).toBeNull();
  });

  it("si disdice un abbonamento attivo o nei giorni gratis, non uno gia' disdetto", () => {
    expect(canCancel({ status: "trialing", cancel_at_period_end: false, cancel_at: null })).toBe(true);
    expect(canCancel({ status: "active", cancel_at_period_end: true, cancel_at: null })).toBe(false);
    expect(canCancel({ status: "active", cancel_at_period_end: false, cancel_at: 1_800_000_000 })).toBe(false);
    expect(canCancel({ status: "canceled", cancel_at_period_end: false, cancel_at: null })).toBe(false);
  });

  it("si riattiva solo un abbonamento disdetto e non ancora finito", () => {
    expect(canResume({ status: "trialing", cancel_at_period_end: false, cancel_at: 1_800_000_000 })).toBe(true);
    expect(canResume({ status: "active", cancel_at_period_end: true, cancel_at: null })).toBe(true);
    expect(canResume({ status: "active", cancel_at_period_end: false, cancel_at: null })).toBe(false);
    expect(canResume({ status: "canceled", cancel_at_period_end: true, cancel_at: null })).toBe(false);
  });
});
