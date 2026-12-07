import { describe, expect, it } from "vitest";
import { addressKey, autoSiteId, matchHint, parseHint, type SiteRef } from "./hint";

const sites: SiteRef[] = [
  { id: "s1", address: "Via Olona, 13", clientId: "c1", clientName: "Anna Bianchi" },
  { id: "s2", address: "Corso Italia 22", clientId: "c2", clientName: "Lucia Verdi" },
  { id: "s3", address: "Via Dante 5", clientId: "c3", clientName: "Anna Neri" },
  { id: "s4", address: "Via Roma 8", clientId: "c4", clientName: "Marco Gallo" },
  { id: "s5", address: "Via Po 1", clientId: "c4", clientName: "Marco Gallo" },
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
  it("indirizzo unico: propone quel cantiere", () => {
    expect(matchHint({ name: null, address: "via olona 13" }, sites)).toMatchObject({ kind: "site", siteId: "s1" });
  });
  it("indirizzo senza numero ma unico", () => {
    expect(matchHint({ name: null, address: "corso Italia" }, sites)).toMatchObject({ kind: "site", siteId: "s2" });
  });
  it("nome unico con un solo cantiere", () => {
    expect(matchHint({ name: "Lucia", address: null }, sites)).toMatchObject({ kind: "site", siteId: "s2" });
  });
  it("due Anna: non propone nulla, sceglie l'artigiano", () => {
    expect(matchHint({ name: "Anna", address: null }, sites)).toBeNull();
  });
  it("due Anna ma con l'indirizzo: quella giusta", () => {
    expect(matchHint({ name: "Anna", address: "via Dante 5" }, sites)).toMatchObject({ kind: "site", siteId: "s3" });
  });
  it("cliente noto con piu' cantieri e senza indirizzo: il cliente, il cantiere lo sceglie l'artigiano", () => {
    expect(matchHint({ name: "Marco Gallo", address: null }, sites)).toMatchObject({ kind: "client", clientName: "Marco Gallo", address: null });
    expect(autoSiteId({ name: "Marco Gallo", address: null }, sites)).toBeNull();
  });
  it("cliente noto ma un indirizzo detto che non e' suo: il cliente con quell'indirizzo, mai il cantiere vecchio", () => {
    expect(matchHint({ name: "Lucia", address: "via Garibaldi 8" }, sites)).toMatchObject({ kind: "client", clientName: expect.stringContaining("Luc"), address: "via Garibaldi 8" });
    expect(autoSiteId({ name: "Lucia", address: "via Garibaldi 8" }, sites)).toBeNull();
  });
  it("assegna da solo solo con un cantiere unico", () => {
    expect(autoSiteId({ name: "Lucia", address: null }, sites)).toBe("s2");
    expect(autoSiteId({ name: "Anna", address: null }, sites)).toBeNull();
    expect(autoSiteId({ name: "Giulia Fontana", address: null }, sites)).toBeNull();
  });
  it("nessuna corrispondenza: cliente nuovo con quello che e' stato detto", () => {
    expect(matchHint({ name: "Giulia Fontana", address: "Via Verdi 3" }, sites)).toEqual({ kind: "new", name: "Giulia Fontana", address: "Via Verdi 3" });
  });
  it("senza suggerimento: nulla", () => {
    expect(matchHint(null, sites)).toBeNull();
  });
});
