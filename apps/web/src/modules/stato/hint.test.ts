import { describe, expect, it } from "vitest";
import { addressKey, autoAssign, matchHint, parseHint, type ClientRef } from "./hint";

const clients: ClientRef[] = [
  { id: "c1", name: "Anna Bianchi", address: "Via Olona, 13", used: [] },
  { id: "c2", name: "Lucia Verdi", address: null, used: ["Corso Italia 22"] },
  { id: "c3", name: "Anna Neri", address: "Via Dante 5", used: ["Via Dante 5"] },
  { id: "c4", name: "Marco Gallo", address: "Via Po 1", used: ["Via Roma 8", "Via Po 1"] },
];

describe("parseHint", () => {
  it("legge nome e indirizzo, vuoto se manca tutto o e' rotto", () => {
    expect(parseHint({ name: " Anna ", address: null })).toEqual({ name: "Anna", address: null });
    expect(parseHint({ name: "", address: "" })).toBeNull();
    expect(parseHint("ciao")).toBeNull();
    expect(parseHint(null)).toBeNull();
  });
});

describe("addressKey", () => {
  it("toglie via, punteggiatura, accenti", () => {
    expect(addressKey("Via Olona, 13")).toBe("olona 13");
    expect(addressKey("v. olona 13")).toBe("olona 13");
    expect(addressKey("C.so Italia 22")).toBe("italia 22");
  });
});

describe("matchHint", () => {
  it("indirizzo di un solo cliente (suo o di un suo sopralluogo): quel cliente, con l'indirizzo detto", () => {
    expect(matchHint({ name: null, address: "via olona 13" }, clients)).toEqual({ kind: "client", clientId: "c1", clientName: "Anna Bianchi", address: "via olona 13" });
    expect(matchHint({ name: null, address: "corso Italia" }, clients)).toMatchObject({ kind: "client", clientId: "c2" });
  });
  it("nome unico senza indirizzo: l'ultimo indirizzo usato con lui", () => {
    expect(matchHint({ name: "Marco Gallo", address: null }, clients)).toMatchObject({ kind: "client", clientId: "c4", address: "Via Roma 8" });
  });
  it("nome unico, mai usato: l'indirizzo del cliente", () => {
    expect(matchHint({ name: "Bianchi", address: null }, clients)).toMatchObject({ kind: "client", clientId: "c1", address: "Via Olona, 13" });
  });
  it("cliente noto con un indirizzo nuovo: quel cliente con l'indirizzo nuovo", () => {
    expect(matchHint({ name: "Lucia", address: "via Garibaldi 8" }, clients)).toMatchObject({ kind: "client", clientId: "c2", address: "via Garibaldi 8" });
  });
  it("due Anna: non propone nulla, sceglie l'artigiano", () => {
    expect(matchHint({ name: "Anna", address: null }, clients)).toBeNull();
  });
  it("due Anna ma con l'indirizzo: quella giusta", () => {
    expect(matchHint({ name: "Anna", address: "via Dante 5" }, clients)).toMatchObject({ kind: "client", clientId: "c3" });
  });
  it("stesso indirizzo per due clienti e nessun nome: nulla", () => {
    const twins: ClientRef[] = [...clients, { id: "c5", name: "Carla Rossi", address: "Via Olona 13", used: [] }];
    expect(matchHint({ name: null, address: "Via Olona 13" }, twins)).toBeNull();
    expect(matchHint({ name: "Carla", address: "Via Olona 13" }, twins)).toMatchObject({ clientId: "c5" });
  });
  it("nessuna corrispondenza: cliente nuovo con quello che e' stato detto", () => {
    expect(matchHint({ name: "Giulia Fontana", address: "Via Verdi 3" }, clients)).toEqual({ kind: "new", name: "Giulia Fontana", address: "Via Verdi 3" });
  });
  it("senza suggerimento: nulla", () => {
    expect(matchHint(null, clients)).toBeNull();
  });
});

describe("autoAssign", () => {
  it("assegna da solo solo con un cliente unico", () => {
    expect(autoAssign({ name: "Lucia", address: null }, clients)).toEqual({ clientId: "c2", address: "Corso Italia 22" });
    expect(autoAssign({ name: "Anna", address: null }, clients)).toBeNull();
    expect(autoAssign({ name: "Giulia Fontana", address: null }, clients)).toBeNull();
  });
  it("cliente senza nessun indirizzo: assegnato senza indirizzo", () => {
    expect(autoAssign({ name: "Bruno" , address: null }, [{ id: "b", name: "Bruno Neri", address: null, used: [] }])).toEqual({ clientId: "b", address: null });
  });
});
