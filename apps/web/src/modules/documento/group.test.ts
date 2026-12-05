import { describe, expect, it } from "vitest";
import { GENERAL_LABEL, groupByRoom, roomKey, roomsOf, shouldGroup } from "./group";

type Row = { id: string; room: string | null; sortOrder: number };
const r = (id: string, room: string | null, sortOrder: number): Row => ({ id, room, sortOrder });

describe("groupByRoom", () => {
  it("raggruppa per ambiente, nell'ordine in cui compaiono", () => {
    const groups = groupByRoom([r("a", "Cucina", 1000), r("b", "Soggiorno", 2000), r("c", "Cucina", 3000)]);
    expect(groups.map((g) => g.label)).toEqual(["Cucina", "Soggiorno"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["a", "c"]);
  });
  it("le righe senza ambiente vanno in 'Generale', sempre in fondo", () => {
    const groups = groupByRoom([r("a", null, 500), r("b", "Cucina", 1000)]);
    expect(groups.map((g) => g.label)).toEqual(["Cucina", GENERAL_LABEL]);
    expect(groups[1].room).toBeNull();
  });
  it("ambienti scritti diversamente (maiuscole, spazi) sono lo stesso gruppo", () => {
    const groups = groupByRoom([r("a", "cucina", 1000), r("b", " Cucina ", 2000), r("c", "CUCINA", 3000)]);
    expect(groups).toHaveLength(1);
    expect(groups[0].items).toHaveLength(3);
  });
  it("il nome mostrato e' quello della prima riga", () => {
    expect(groupByRoom([r("a", "Camera da letto", 1000), r("b", "camera da letto", 2000)])[0].label).toBe("Camera da letto");
  });
  it("dentro ogni gruppo le righe sono ordinate", () => {
    const groups = groupByRoom([r("b", "Cucina", 3000), r("a", "Cucina", 1000)]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["a", "b"]);
  });
  it("nessuna riga: nessun gruppo", () => {
    expect(groupByRoom([])).toEqual([]);
  });
});

describe("roomsOf", () => {
  it("elenca gli ambienti distinti, senza doppioni di maiuscole", () => {
    expect(roomsOf([r("a", "Cucina", 1), r("b", "cucina", 2), r("c", null, 3), r("d", "Bagno", 4)])).toEqual(["Cucina", "Bagno"]);
  });
});

describe("shouldGroup", () => {
  it("raggruppa solo se almeno una riga ha un ambiente", () => {
    expect(shouldGroup([r("a", null, 1), r("b", "  ", 2)])).toBe(false);
    expect(shouldGroup([r("a", null, 1), r("b", "Cucina", 2)])).toBe(true);
    expect(shouldGroup([])).toBe(false);
  });
});

describe("roomKey", () => {
  it("chiave uguale per scritture diverse dello stesso ambiente; vuota senza ambiente", () => {
    expect(roomKey(" Cucina ")).toBe(roomKey("cucina"));
    expect(roomKey(null)).toBe("");
    expect(roomKey("   ")).toBe("");
  });
});
