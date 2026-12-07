import { describe, expect, it } from "vitest";
import { placePop } from "./pop-place";

describe("placePop", () => {
  it("apre sotto quando c'e' posto", () => {
    const p = placePop({ top: 100, bottom: 140, left: 20, width: 100 }, 390, 800);
    expect(p.top).toBe(148);
    expect(p.bottom).toBeUndefined();
    expect(p.from).toBe("56px 0px");
  });
  it("apre sopra quando il pulsante e' in fondo", () => {
    const p = placePop({ top: 700, bottom: 740, left: 200, width: 100 }, 390, 800);
    expect(p.bottom).toBe(108);
    expect(p.top).toBeUndefined();
    expect(p.from).toBe("236px 100%");
    expect(p.maxHeight).toBe(678);
  });
  it("tiene l'origine dentro il riquadro", () => {
    expect(placePop({ top: 10, bottom: 50, left: 380, width: 40 }, 390, 800).from).toBe("362px 0px");
    expect(placePop({ top: 10, bottom: 50, left: 0, width: 10 }, 390, 800).from).toBe("0px 0px");
  });
});
