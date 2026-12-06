import { describe, expect, it } from "vitest";
import { filterClients, filterSites, toPickSites } from "./pick";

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

describe("ricerca", () => {
  it("cantieri per cliente o indirizzo, senza accenti", () => {
    const s = toPickSites(rows);
    expect(filterSites(s, "lucia").map((x) => x.id)).toEqual(["s2"]);
    expect(filterSites(s, "olona").map((x) => x.id)).toEqual(["s1"]);
    expect(filterSites(s, " ")).toHaveLength(2);
  });
  it("clienti per nome", () => {
    expect(filterClients([{ id: "c1", name: "Anna" }, { id: "c2", name: "Lucìa" }], "LUCIA")).toEqual([{ id: "c2", name: "Lucìa" }]);
  });
});
