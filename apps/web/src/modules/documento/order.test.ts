import { describe, expect, it } from "vitest";
import { moveItem } from "./order";

const rows = [
  { id: "a", sortOrder: 1000 },
  { id: "b", sortOrder: 2000 },
  { id: "c", sortOrder: 3000 },
];

describe("moveItem", () => {
  it("sale: scambia la posizione con la riga sopra", () => {
    expect(moveItem(rows, "b", "up")).toEqual([
      { id: "b", sortOrder: 1000 },
      { id: "a", sortOrder: 2000 },
    ]);
  });
  it("scende: scambia la posizione con la riga sotto", () => {
    expect(moveItem(rows, "b", "down")).toEqual([
      { id: "b", sortOrder: 3000 },
      { id: "c", sortOrder: 2000 },
    ]);
  });
  it("ai bordi non cambia nulla", () => {
    expect(moveItem(rows, "a", "up")).toEqual([]);
    expect(moveItem(rows, "c", "down")).toEqual([]);
  });
  it("riga sconosciuta: nulla", () => {
    expect(moveItem(rows, "x", "up")).toEqual([]);
  });
  it("funziona anche se l'elenco non e' ordinato", () => {
    expect(moveItem([rows[2], rows[0], rows[1]], "c", "up")[0]).toEqual({ id: "c", sortOrder: 2000 });
  });
});
