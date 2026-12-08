import { describe, expect, it } from "vitest";
import { addressChoices, defaultAddress, filterPickClients, toPickClients, uniqueAddresses } from "./pick";

const rows = [
  {
    id: "c1",
    name: "Anna",
    address: "Via Verdi 3",
    created_at: "2026-11-01T00:00:00Z",
    inspections: [
      { address: "Via Roma 1", started_at: "2026-11-10T00:00:00Z" },
      { address: "Via Olona 13", started_at: "2026-12-05T00:00:00Z" },
      { address: "via olona 13", started_at: "2026-12-01T00:00:00Z" },
      { address: null, started_at: "2026-12-06T00:00:00Z" },
    ],
  },
  { id: "c2", name: "Lucìa", address: null, created_at: "2026-11-20T00:00:00Z", inspections: [{ address: "Corso Italia 22", started_at: "2026-11-21T00:00:00Z" }] },
  { id: "c3", name: "Zeno", address: "Piazza Duomo 1", created_at: "2026-11-25T00:00:00Z", inspections: [] },
  { id: "c4", name: "Bruno", address: null, created_at: "2026-11-25T00:00:00Z", inspections: null },
];

describe("toPickClients", () => {
  const clients = toPickClients(rows);
  it("dal piu' usato di recente (ultimo sopralluogo o creazione), a parita' per nome", () => {
    expect(clients.map((c) => c.id)).toEqual(["c1", "c4", "c3", "c2"]);
  });
  it("indirizzi usati dal piu' recente, senza doppioni ne' vuoti", () => {
    expect(clients[0].used).toEqual(["Via Olona 13", "Via Roma 1"]);
  });
  it("ricerca per nome o per uno dei suoi indirizzi, senza accenti", () => {
    expect(filterPickClients(clients, "roma").map((c) => c.id)).toEqual(["c1"]);
    expect(filterPickClients(clients, "verdi").map((c) => c.id)).toEqual(["c1"]);
    expect(filterPickClients(clients, "LUCIA").map((c) => c.id)).toEqual(["c2"]);
    expect(filterPickClients(clients, "")).toHaveLength(4);
  });
});

describe("indirizzo proposto", () => {
  it("l'ultimo usato, altrimenti quello del cliente, altrimenti vuoto", () => {
    expect(defaultAddress({ address: "Via Verdi 3", used: ["Via Olona 13"] })).toBe("Via Olona 13");
    expect(defaultAddress({ address: "Via Verdi 3", used: [] })).toBe("Via Verdi 3");
    expect(defaultAddress({ address: null, used: [] })).toBe("");
  });
  it("le scelte: gli usati e il suo, senza doppioni, al massimo 6", () => {
    expect(addressChoices({ address: "via olona, 13", used: ["Via Olona 13", "Via Roma 1"] })).toEqual(["Via Olona 13", "Via Roma 1"]);
    expect(addressChoices({ address: null, used: ["a1", "a2", "a3", "a4", "a5", "a6", "a7"] })).toHaveLength(6);
  });
  it("uniqueAddresses ignora maiuscole, punteggiatura e spazi", () => {
    expect(uniqueAddresses(["Via Roma 1", " via roma, 1 ", "", null, "Via Roma 2"])).toEqual(["Via Roma 1", "Via Roma 2"]);
  });
});
