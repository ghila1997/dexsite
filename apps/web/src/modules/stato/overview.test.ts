import { describe, expect, it } from "vitest";
import { buildOverview, computeStats, type Job, type RawInspection } from "./overview";

const from = new Date("2026-01-01T00:00:00Z");
const base: Job = {
  inspectionId: "i", clientId: "c", unassigned: false, clientName: "Anna", phone: null, address: "Via Roma 1", startedAt: "2026-11-01T10:00:00Z",
  title: null, titleProvisional: false, open: true, empty: false,
  status: "draft", quoteId: null, hasSentCopy: false, sentAt: null, decidedAt: null, lostReason: null, total: null, margin: 0, itemCount: 0,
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

describe("righe della Home", () => {
  const insp = (o: Partial<RawInspection>): RawInspection => ({
    id: "i1", status: "open", started_at: "2026-11-01T10:00:00Z", title: null,
    address: "Via Roma 1", clients: { id: "c", name: "Anna", phone: null },
    inspection_items: [], voice_notes: [], ...o,
  });
  const row = (o: Partial<RawInspection>) => buildOverview([insp(o)], [], null, new Date("2026-11-02T10:00:00Z")).jobs[0];

  it("titolo salvato: mostrato così com'è, non provvisorio", () => {
    expect(row({ title: "Rifacimento bagno" })).toMatchObject({ title: "Rifacimento bagno", titleProvisional: false });
  });

  it("senza titolo e senza voci: niente titolo inventato", () => {
    expect(row({})).toMatchObject({ title: null, titleProvisional: false });
  });

  it("vuoto solo se non ha né voci né vocali", () => {
    expect(row({}).empty).toBe(true);
    expect(row({ voice_notes: [{ status: "transcribing" }] }).empty).toBe(false);
  });

  it("aperto e chiuso", () => {
    expect(row({}).open).toBe(true);
    expect(row({ status: "closed" }).open).toBe(false);
  });

  it("da assegnare: il nome dice da assegnare", () => {
    expect(row({ clients: null, address: null })).toMatchObject({ unassigned: true, clientName: "Da assegnare", address: "" });
  });

  it("l'indirizzo e' quello del sopralluogo", () => {
    expect(row({ address: "Via Milano 4" })).toMatchObject({ address: "Via Milano 4", clientId: "c" });
  });
});

describe("attività", () => {
  const raw = (o: Record<string, unknown>) =>
    ({
      id: "t", owner_id: "u", inspection_id: null, zone: "tasks", title: "Comprare stucco", detail: null, room: null, quantity: null, unit: null,
      visibility: "internal", excluded: false, touched: true, done: false, blocks_price: false, linked_item_id: null, source_note_id: null,
      sort_order: 0, created_at: "2026-12-08T10:00:00Z", updated_at: "2026-12-08T10:00:00Z", client_id: null, due_date: null, due_time: null,
      clients: null, ...o,
    }) as never;

  it("le attività libere arrivano con il loro cliente e la data", () => {
    const { tasks } = buildOverview([], [], null, new Date(), [
      raw({ id: "a", client_id: "c1", clients: { id: "c1", name: "Bianchi" }, due_date: "2026-12-08", due_time: "17:00:00" }),
      raw({ id: "b" }),
    ]);
    expect(tasks).toMatchObject([
      { id: "a", inspectionId: null, clientId: "c1", clientName: "Bianchi", dueDate: "2026-12-08", dueTime: "17:00:00" },
      { id: "b", inspectionId: null, clientId: null, clientName: null, dueDate: null },
    ]);
  });

  it("quelle del sopralluogo prendono cliente e data dal sopralluogo e dalla riga", () => {
    const insp: RawInspection = {
      id: "i1", status: "open", started_at: "2026-12-01T10:00:00Z", title: "Bagno", address: "Via Roma 1",
      clients: { id: "c2", name: "Rossi", phone: null }, voice_notes: [],
      inspection_items: [raw({ id: "x", inspection_id: "i1", due_date: "2026-12-09" })],
    };
    const { tasks } = buildOverview([insp], [], null, new Date());
    expect(tasks).toMatchObject([{ id: "x", inspectionId: "i1", clientId: "c2", clientName: "Rossi", jobTitle: "Bagno", dueDate: "2026-12-09" }]);
  });
});
