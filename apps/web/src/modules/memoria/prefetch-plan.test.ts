import { describe, expect, it } from "vitest";
import { prefetchPlan } from "./prefetch-plan";

describe("prefetchPlan", () => {
  const none = () => undefined;

  it("prende le prime dell'elenco, fino al numero dato", () => {
    expect(prefetchPlan(["a", "b", "c"], none, 1000, 2)).toEqual(["a", "b"]);
  });

  it("salta quelle gia' in memoria e fresche, e prende le successive", () => {
    const at = (id: string) => (id === "a" ? 900 : undefined);
    expect(prefetchPlan(["a", "b", "c"], at, 1000, 2, 500)).toEqual(["b", "c"]);
  });

  it("richiede quelle in memoria da troppo", () => {
    const at = () => 100;
    expect(prefetchPlan(["a"], at, 1000, 2, 500)).toEqual(["a"]);
  });

  it("niente doppioni", () => {
    expect(prefetchPlan(["a", "a", "b"], none, 1000, 5)).toEqual(["a", "b"]);
  });

  it("elenco vuoto: niente", () => {
    expect(prefetchPlan([], none, 1000)).toEqual([]);
  });
});
