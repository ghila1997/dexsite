import { describe, expect, it } from "vitest";
import { placeItem } from "./order";

const rows = [
  { id: "a", sortOrder: 1000 },
  { id: "b", sortOrder: 2000 },
  { id: "c", sortOrder: 3000 },
  { id: "d", sortOrder: 4000 },
];

/** Ordine dopo aver applicato gli spostamenti. */
function apply(list: typeof rows, moves: { id: string; sortOrder: number }[]) {
  return list
    .map((r) => ({ ...r, sortOrder: moves.find((m) => m.id === r.id)?.sortOrder ?? r.sortOrder }))
    .sort((x, y) => x.sortOrder - y.sortOrder)
    .map((r) => r.id)
    .join("");
}

describe("placeItem", () => {
  it("in mezzo: cambia solo la riga spostata, a meta' tra le vicine", () => {
    expect(placeItem(rows, "d", 1)).toEqual([{ id: "d", sortOrder: 1500 }]);
    expect(apply(rows, placeItem(rows, "d", 1))).toBe("adbc");
  });
  it("in cima e in fondo", () => {
    expect(apply(rows, placeItem(rows, "c", 0))).toBe("cabd");
    expect(apply(rows, placeItem(rows, "a", 3))).toBe("bcda");
  });
  it("verso il basso conta le posizioni senza la riga stessa", () => {
    expect(apply(rows, placeItem(rows, "a", 2))).toBe("bcad");
  });
  it("stessa posizione o riga sconosciuta: nulla", () => {
    expect(placeItem(rows, "b", 1)).toEqual([]);
    expect(placeItem(rows, "x", 0)).toEqual([]);
  });
  it("posizione fuori dall'elenco: si ferma ai bordi", () => {
    expect(apply(rows, placeItem(rows, "b", 99))).toBe("acdb");
    expect(apply(rows, placeItem(rows, "c", -3))).toBe("cabd");
  });
  it("funziona anche se l'elenco non e' ordinato", () => {
    const mixed = [rows[2], rows[0], rows[3], rows[1]];
    expect(apply(rows, placeItem(mixed, "d", 0))).toBe("dabc");
  });
  it("posizioni uguali: rinumera tutto e l'ordine e' quello voluto", () => {
    const same = [
      { id: "a", sortOrder: 0 },
      { id: "b", sortOrder: 0 },
      { id: "c", sortOrder: 0 },
    ];
    const moves = placeItem(same, "c", 1);
    expect(apply(same, moves)).toBe("acb");
  });
});
