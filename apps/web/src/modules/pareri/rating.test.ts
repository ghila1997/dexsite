import { describe, expect, it } from "vitest";
import { showRating } from "./rating";

describe("voto in Home", () => {
  it("compare dal 3° preventivo inviato", () => {
    expect(showRating(2, false)).toBe(false);
    expect(showRating(3, false)).toBe(true);
    expect(showRating(10, false)).toBe(true);
  });

  it("una volta risposto (anche Non ora) non torna", () => {
    expect(showRating(3, true)).toBe(false);
  });
});
