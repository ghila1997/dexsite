import { describe, expect, it } from "vitest";
import type { Job } from "@/modules/stato/overview";
import { clientTotals, matchesQuery, summarizeClients, workAddresses } from "./summary";
import { clientInitials, telNumber, whatsappNumber } from "./contact";

function job(p: Partial<Job>): Job {
  return {
    inspectionId: "i",
    clientId: "c1",
    unassigned: false,
    clientName: "Anna",
    phone: null,
    address: "Via Olona 13",
    startedAt: "2026-12-01T10:00:00Z",
    title: null,
    titleProvisional: false,
    open: true,
    empty: false,
    status: "draft",
    quoteId: null,
    hasSentCopy: false,
    sentAt: null,
    decidedAt: null,
    lostReason: null,
    total: null,
    margin: 0,
    itemCount: 0,
    processing: false,
    followUp: false,
    daysSinceSent: 0,
    ...p,
  };
}

const clients = [
  { id: "c1", name: "Anna Bianchi", created_at: "2026-11-01T00:00:00Z", address: "Via Olona 13" },
  { id: "c2", name: "Lucia Verdi", created_at: "2026-11-20T00:00:00Z", address: null },
  { id: "c3", name: "Giulia Fontana", created_at: "2026-11-25T00:00:00Z", address: null },
];

describe("summarizeClients", () => {
  it("ordina per ultimo sopralluogo, altrimenti per creazione", () => {
    const s = summarizeClients(clients, [
      job({ inspectionId: "a", clientId: "c1", startedAt: "2026-12-05T00:00:00Z" }),
      job({ inspectionId: "b", clientId: "c2", startedAt: "2026-11-21T00:00:00Z" }),
    ]);
    expect(s.map((c) => c.id)).toEqual(["c1", "c3", "c2"]);
  });

  it("ultimo lavoro, conteggi e attesa", () => {
    const s = summarizeClients(clients, [
      job({ inspectionId: "a", startedAt: "2026-12-01T00:00:00Z", status: "sent", total: 100 }),
      job({ inspectionId: "b", startedAt: "2026-12-03T00:00:00Z", status: "draft" }),
    ]);
    const anna = s.find((c) => c.id === "c1")!;
    expect(anna.last?.inspectionId).toBe("b");
    expect(anna.jobCount).toBe(2);
    expect(anna.waiting).toBe(true);
    expect(s.find((c) => c.id === "c3")!.last).toBeNull();
  });
});

describe("matchesQuery", () => {
  it("nome, indirizzo del cliente o dei suoi lavori, senza maiuscole e accenti", () => {
    const s = summarizeClients(clients, [job({ inspectionId: "a", clientId: "c2", address: "Corso Italia 22" })]);
    const anna = s.find((c) => c.id === "c1")!;
    const lucia = s.find((c) => c.id === "c2")!;
    expect(matchesQuery(anna, "bianchi")).toBe(true);
    expect(matchesQuery(anna, "olona")).toBe(true);
    expect(matchesQuery(lucia, "corso ITÀLIA")).toBe(true);
    expect(matchesQuery(anna, "roma")).toBe(false);
    expect(matchesQuery(anna, "  ")).toBe(true);
  });
});

describe("clientTotals", () => {
  it("in attesa = inviati, presi = accettati", () => {
    const t = clientTotals([
      job({ status: "sent", total: 1480 }),
      job({ status: "accepted", total: 2150 }),
      job({ status: "lost", total: 500 }),
      job({ status: "draft", total: null }),
    ]);
    expect(t).toEqual({ waiting: 1480, won: 2150, quotes: 3 });
  });
});

describe("contatti", () => {
  it("WhatsApp aggiunge il 39 ai numeri italiani", () => {
    expect(whatsappNumber("333 123 4567")).toBe("393331234567");
    expect(whatsappNumber("+44 7700 900123")).toBe("447700900123");
    expect(whatsappNumber("123")).toBeNull();
  });
  it("tel: solo cifre e +", () => {
    expect(telNumber("+39 333-123 4567")).toBe("+393331234567");
    expect(telNumber("12")).toBeNull();
  });
  it("iniziali", () => {
    expect(clientInitials("lucia verdi")).toBe("LV");
    expect(clientInitials("  ")).toBe("?");
  });
});

describe("workAddresses", () => {
  it("indirizzi dei lavori senza doppioni, con i sopralluoghi e il suo indirizzo", () => {
    const jobs = [
      { address: "Via Roma 12, Caserta", startedAt: "2026-10-10T10:00:00Z" },
      { address: "Viale Lincoln 40", startedAt: "2026-11-28T10:00:00Z" },
      { address: "via roma 12 caserta", startedAt: "2026-12-03T10:00:00Z" },
      { address: "", startedAt: "2026-12-04T10:00:00Z" },
    ];
    expect(workAddresses("Via Roma 12, Caserta", jobs)).toEqual([
      { address: "via roma 12 caserta", jobs: 2, ownAddress: true },
      { address: "Viale Lincoln 40", jobs: 1, ownAddress: false },
    ]);
  });
  it("senza lavori resta il suo indirizzo, con zero sopralluoghi", () => {
    expect(workAddresses("Via Po 1", [])).toEqual([{ address: "Via Po 1", jobs: 0, ownAddress: true }]);
    expect(workAddresses(null, [])).toEqual([]);
  });
});
