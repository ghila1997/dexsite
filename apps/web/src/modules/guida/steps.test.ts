import { describe, expect, it } from "vitest";
import { advancesOn, nextStep, toGuideStep, viewOf, type GuideStep } from "./steps";

const on = (...present: string[]) => (s: string) => present.some((p) => s.includes(`"${p}"`));
const scr = (has: (s: string) => boolean, onInspection = false, micError = false, notesIdle = false) => ({ has, onInspection, micError, notesIdle });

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
    expect(viewOf("record", scr(on("record"), false, false))).toMatchObject({ kind: "tap", step: "record" });
    expect(viewOf("record", scr(on(), false, false))).toBeNull();
  });

  it("in attesa delle voci: fumetto senza tasto, solo nella scheda del sopralluogo", () => {
    expect(viewOf("item", scr(on(), true, false))).toMatchObject({ kind: "info" });
    expect(viewOf("item", scr(on(), false, false))).toBeNull();
  });

  it("pannello chiuso senza Salva: si riaccendono le voci, senza andare avanti", () => {
    const step: GuideStep = "save";
    const v = viewOf(step, scr(on("item"), true, false));
    expect(v).toMatchObject({ kind: "tap", step: "item" });
    expect(advancesOn(step, v)).toBeNull();
    expect(advancesOn(step, viewOf(step, scr(on("save", "item"), true, false)))).toBe("save");
  });

  it("microfono negato: spiega come attivarlo", () => {
    expect(viewOf("stop", scr(on("record"), false, true))).toMatchObject({ kind: "info", hint: { title: "Serve il microfono" } });
    expect(viewOf("stop", scr(on("record"), false, false))).toMatchObject({ kind: "tap", step: "record" });
  });

  it("vocale senza voci: riaccende il microfono della scheda, senza andare avanti", () => {
    const v = viewOf("item", scr(on("again"), true, false, true));
    expect(v).toMatchObject({ kind: "tap", step: "again" });
    expect(advancesOn("item", v)).toBeNull();
    expect(viewOf("item", scr(on("again"), true, false, false))).toMatchObject({ kind: "info" });
    expect(viewOf("item", scr(on("again", "stop"), true, false, true))).toMatchObject({ kind: "tap", step: "stop" });
  });

  it("mentre legge il vocale accende il riquadro di cliente e indirizzo", () => {
    const v = viewOf("item", scr(on("context"), true));
    expect(v).toMatchObject({ kind: "tap", step: "context" });
    expect(advancesOn("item", v)).toBeNull();
  });

  it("Salva fuori schermo: prima il prezzo, poi Salva", () => {
    const off = { ...scr(on("save", "price")), inView: (s: string) => !s.includes('"save"') };
    const v = viewOf("save", off);
    expect(v).toMatchObject({ kind: "tap", step: "price" });
    expect(advancesOn("save", v)).toBeNull();
    expect(viewOf("save", scr(on("save", "price")))).toMatchObject({ kind: "tap", step: "save" });
  });

  it("mentre registra il fumetto sta in alto", () => {
    expect(viewOf("stop", scr(on("stop")))).toMatchObject({ top: true });
  });

  it("benvenuto, fine e guida finita non accendono nulla", () => {
    for (const s of ["welcome", "done", "finished"] as GuideStep[]) expect(viewOf(s, scr(on("record", "item"), true, false))).toBeNull();
  });
});
