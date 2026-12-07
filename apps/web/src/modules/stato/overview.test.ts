import { describe, expect, it } from "vitest";
import { computeStats, type Job } from "./overview";

const from = new Date("2026-01-01T00:00:00Z");
const base: Job = {
  inspectionId: "i", clientId: "c", siteId: null, unassigned: false, clientName: "Anna", phone: null, address: "Via Roma 1", startedAt: "2026-11-01T10:00:00Z",
  status: "draft", sentAt: null, decidedAt: null, lostReason: null, total: null, margin: 0, itemCount: 0,
  processing: false, followUp: false, daysSinceSent: 0,
};
const job = (o: Partial<Job>): Job => ({ ...base, ...o });

describe("statistiche", () => {
  it("senza preventivi non inventa numeri", () => {
    const s = computeStats([], from);
    expect(s).toMatchObject({ won: 0, accepted: 0, lost: 0, rate: null, pending: 0, pendingCount: 0, avgResponseDays: null, avgJob: null });
    expect(s.lostReasons).toEqual([]);
  });

  it("lavori presi, margine, percentuale e lavoro medio contano solo gli accettati del periodo", () => {
    const jobs = [
      job({ status: "accepted", total: 1000, margin: 300, sentAt: "2026-03-01T00:00:00Z", decidedAt: "2026-03-05T00:00:00Z" }),
      job({ status: "accepted", total: 3000, margin: 900, sentAt: "2026-04-01T00:00:00Z", decidedAt: "2026-04-11T00:00:00Z" }),
      job({ status: "lost", total: 500, lostReason: "price", sentAt: "2026-05-01T00:00:00Z", decidedAt: "2026-05-03T00:00:00Z" }),
      job({ status: "accepted", total: 9999, decidedAt: "2025-12-31T00:00:00Z" }),
    ];
    const s = computeStats(jobs, from);
    expect(s.won).toBe(4000);
    expect(s.wonMargin).toBe(1200);
    expect(s.accepted).toBe(2);
    expect(s.lost).toBe(1);
    expect(s.rate).toBeCloseTo(2 / 3);
    expect(s.avgJob).toBe(2000);
    expect(s.avgResponseDays).toBe(5.3);
  });

  it("in attesa: tutti gli inviati senza risposta, anche di prima del periodo", () => {
    const jobs = [
      job({ status: "sent", total: 1480, sentAt: "2025-11-01T00:00:00Z" }),
      job({ status: "sent", total: 200 }),
      job({ status: "sent", total: null }),
      job({ status: "draft", total: 700 }),
    ];
    const s = computeStats(jobs, from);
    expect(s.pending).toBe(1680);
    expect(s.pendingCount).toBe(3);
  });

  it("motivi dei persi: contati e ordinati, senza motivo = unknown", () => {
    const d = "2026-06-01T00:00:00Z";
    const jobs = [
      job({ status: "lost", lostReason: "price", decidedAt: d }),
      job({ status: "lost", lostReason: "price", decidedAt: d }),
      job({ status: "lost", lostReason: "no_reply", decidedAt: d }),
      job({ status: "lost", lostReason: null, decidedAt: d }),
    ];
    expect(computeStats(jobs, from).lostReasons).toEqual([
      { reason: "price", count: 2 },
      { reason: "no_reply", count: 1 },
      { reason: "unknown", count: 1 },
    ]);
  });

  it("date di risposta prima dell'invio non danno tempi negativi", () => {
    const jobs = [job({ status: "accepted", total: 1, sentAt: "2026-06-10T00:00:00Z", decidedAt: "2026-06-01T00:00:00Z" })];
    expect(computeStats(jobs, from).avgResponseDays).toBeNull();
  });
});
