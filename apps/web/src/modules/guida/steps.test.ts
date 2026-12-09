import { describe, expect, it } from "vitest";
import { advancesOn, nextStep, toGuideStep, viewOf, type GuideStep } from "./steps";

const on = (...present: string[]) => (s: string) => present.some((p) => s.includes(`"${p}"`));

describe("guida", () => {
  it("valori sconosciuti: guida finita (mai bloccare l'app)", () => {
    expect(toGuideStep("boh")).toBe("finished");
    expect(toGuideStep("item")).toBe("item");
  });

  it("i passi in ordine, poi la fine", () => {
    expect(nextStep("record")).toBe("stop");
    expect(nextStep("save")).toBe("preview");
    expect(nextStep("preview")).toBe("done");
  });

  it("accende il tasto del passo se c'e'", () => {
    expect(viewOf("record", on("record"), false, false)).toMatchObject({ kind: "tap", step: "record" });
    expect(viewOf("record", on(), false, false)).toBeNull();
  });

  it("in attesa delle voci: fumetto senza tasto, solo nella scheda del sopralluogo", () => {
    expect(viewOf("item", on(), true, false)).toMatchObject({ kind: "info" });
    expect(viewOf("item", on(), false, false)).toBeNull();
  });

  it("pannello chiuso senza Salva: si riaccendono le voci, senza andare avanti", () => {
    const step: GuideStep = "save";
    const v = viewOf(step, on("item"), true, false);
    expect(v).toMatchObject({ kind: "tap", step: "item" });
    expect(advancesOn(step, v)).toBeNull();
    expect(advancesOn(step, viewOf(step, on("save", "item"), true, false))).toBe("save");
  });

  it("microfono negato: spiega come attivarlo", () => {
    expect(viewOf("stop", on("record"), false, true)).toMatchObject({ kind: "info", hint: { title: "Serve il microfono" } });
    expect(viewOf("stop", on("record"), false, false)).toMatchObject({ kind: "tap", step: "record" });
  });

  it("benvenuto, fine e guida finita non accendono nulla", () => {
    for (const s of ["welcome", "done", "finished"] as GuideStep[]) expect(viewOf(s, on("record", "item"), true, false)).toBeNull();
  });
});
