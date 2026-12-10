import { describe, expect, it, vi } from "vitest";
import { handleEvent, snapshotOf, subscriptionIdOf, type SubSnapshot, type WebhookDeps, withLive } from "./webhook";

const snap: SubSnapshot = {
  ownerId: "u1",
  customerId: "cus_1",
  subscriptionId: "sub_1",
  status: "active",
  cancelAtPeriodEnd: false,
  cancelAt: null,
  currentPeriodEnd: "2027-01-08T00:00:00.000Z",
};

function deps(over: Partial<WebhookDeps> = {}) {
  const handled = new Set<string>();
  const d = {
    alreadyHandled: vi.fn(async (id: string) => handled.has(id)),
    markHandled: vi.fn(async (id: string) => void handled.add(id)),
    fetchSubscription: vi.fn(async () => snap),
    save: vi.fn(async () => true),
    ...over,
  };
  return d;
}

const subEvent = (id: string, type = "customer.subscription.updated") => ({ id, type, data: { object: { id: "sub_1", object: "subscription" } } });

describe("handleEvent", () => {
  it("salva lo stato riletto da Stripe", async () => {
    const d = deps();
    expect(await handleEvent(subEvent("evt_1"), d)).toBe("saved");
    expect(d.fetchSubscription).toHaveBeenCalledWith("sub_1");
    expect(d.save).toHaveBeenCalledWith(snap);
  });

  it("lo stesso avviso due volte: elaborato una volta sola", async () => {
    const d = deps();
    await handleEvent(subEvent("evt_1"), d);
    expect(await handleEvent(subEvent("evt_1"), d)).toBe("duplicate");
    expect(d.save).toHaveBeenCalledTimes(1);
  });

  it("se il salvataggio fallisce non lo segna: Stripe lo rimanda e si riprova", async () => {
    const d = deps({ save: vi.fn(async () => Promise.reject(new Error("db"))) });
    await expect(handleEvent(subEvent("evt_1"), d)).rejects.toThrow("db");
    expect(d.markHandled).not.toHaveBeenCalled();
  });

  it("avvisi che non riguardano l'abbonamento: ignorati senza chiamare Stripe", async () => {
    const d = deps();
    expect(await handleEvent({ id: "evt_x", type: "charge.refunded", data: { object: {} } }, d)).toBe("ignored");
    expect(d.fetchSubscription).not.toHaveBeenCalled();
  });

  it("in ordine sbagliato non fa danni: salva sempre lo stato attuale, non quello dell'avviso", async () => {
    const d = deps();
    await handleEvent(subEvent("evt_new", "customer.subscription.deleted"), d);
    await handleEvent(subEvent("evt_old", "customer.subscription.created"), d);
    expect(d.save).toHaveBeenNthCalledWith(2, snap);
  });
});

describe("subscriptionIdOf", () => {
  it("dal pagamento, dalla fattura (API nuova e vecchia) e dall'abbonamento", () => {
    expect(subscriptionIdOf({ id: "e", type: "checkout.session.completed", data: { object: { mode: "subscription", subscription: "sub_9" } } })).toBe("sub_9");
    expect(subscriptionIdOf({ id: "e", type: "checkout.session.completed", data: { object: { mode: "payment", subscription: null } } })).toBeNull();
    expect(
      subscriptionIdOf({ id: "e", type: "invoice.paid", data: { object: { parent: { subscription_details: { subscription: "sub_8" } } } } }),
    ).toBe("sub_8");
    expect(subscriptionIdOf({ id: "e", type: "invoice.payment_failed", data: { object: { subscription: "sub_7" } } })).toBe("sub_7");
    expect(subscriptionIdOf(subEvent("e"))).toBe("sub_1");
  });
});

describe("snapshotOf", () => {
  it("legge proprietario, stato, disdetta e fine del periodo dalla voce", () => {
    expect(
      snapshotOf({
        id: "sub_1",
        customer: "cus_1",
        status: "active",
        cancel_at_period_end: true,
        cancel_at: 1799452800,
        metadata: { owner_id: "u1" },
        items: { data: [{ current_period_end: 1799452800 }] },
      }),
    ).toEqual({
      ownerId: "u1",
      customerId: "cus_1",
      subscriptionId: "sub_1",
      status: "active",
      cancelAtPeriodEnd: true,
      cancelAt: "2027-01-09T00:00:00.000Z",
      currentPeriodEnd: "2027-01-09T00:00:00.000Z",
    });
  });
});

describe("stato di Stripe letto dalla pagina (withLive)", () => {
  const row = { free: false, status: "trialing", cancel_at_period_end: false, cancel_at: "2026-12-22T19:51:00.000Z", current_period_end: "2026-12-22T19:51:00Z" };
  const snap = { ownerId: "u1", customerId: "cus_1", subscriptionId: "sub_1", status: "trialing", cancelAtPeriodEnd: false, cancelAt: null, currentPeriodEnd: "2026-12-22T19:51:00.000Z" };

  it("riattivato su Stripe: la disdetta sparisce subito", () => {
    const r = withLive(row, snap);
    expect(r.changed).toBe(true);
    expect(r.row.cancel_at).toBeNull();
    expect(r.row.free).toBe(false);
  });

  it("stessa data scritta in modo diverso: nessun cambio", () => {
    const r = withLive({ ...row, cancel_at: null }, snap);
    expect(r.changed).toBe(false);
  });
});
