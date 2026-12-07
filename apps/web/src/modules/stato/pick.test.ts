import { describe, expect, it } from "vitest";
import { filterPickClients, toPickClients, toPickSites } from "./pick";

const rows = [
  { id: "s1", address: "Via Olona 13", created_at: "2026-11-01T00:00:00Z", clients: { id: "c1", name: "Anna" }, inspections: [{ started_at: "2026-12-05T00:00:00Z" }] },
  { id: "s2", address: "Corso Italia 22", created_at: "2026-11-20T00:00:00Z", clients: { id: "c2", name: "Lucìa" }, inspections: [] },
  { id: "s3", address: "Senza cliente", created_at: "2026-12-06T00:00:00Z", clients: null, inspections: [] },
];

describe("toPickSites", () => {
  it("una riga per cantiere, dal piu' usato di recente; senza cliente si scarta", () => {
    expect(toPickSites(rows).map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(toPickSites(rows)[0]).toMatchObject({ clientName: "Anna", lastUsed: "2026-12-05T00:00:00Z" });
  });
});

describe("prima il cliente", () => {
  const sites = toPickSites([
    ...rows,
    { id: "s4", address: "Via Roma 1", created_at: "2026-10-01T00:00:00Z", clients: { id: "c1", name: "Anna" }, inspections: [] },
  ]);
  const clients = toPickClients(sites, [
    { id: "c3", name: "Zeno" },
    { id: "c2", name: "Lucìa" },
    { id: "c1", name: "Anna" },
    { id: "c4", name: "Bruno" },
  ]);
  it("clienti dal piu' usato, con i loro cantieri; senza cantieri in fondo per nome", () => {
    expect(clients.map((c) => c.id)).toEqual(["c1", "c2", "c4", "c3"]);
    expect(clients[0].sites.map((s) => s.id)).toEqual(["s1", "s4"]);
  });
  it("ricerca per nome o per indirizzo di un cantiere", () => {
    expect(filterPickClients(clients, "roma").map((c) => c.id)).toEqual(["c1"]);
    expect(filterPickClients(clients, "lucia").map((c) => c.id)).toEqual(["c2"]);
    expect(filterPickClients(clients, "")).toHaveLength(4);
    expect(filterPickClients(clients, "LUCIA").map((c) => c.id)).toEqual(["c2"]);
  });
});
