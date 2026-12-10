import { describe, expect, it } from "vitest";
import { advancesOn, nextStep, stepNumber, toGuideStep, viewOf, type GuideStep } from "./steps";

const on = (...present: string[]) => (s: string) => present.some((p) => s.includes(`"${p}"`));
const scr = (has: (s: string) => boolean, onInspection = false, micError = false, notesIdle = false) => ({ has, onInspection, micError, notesIdle });

describe("guida", () => {
  it("valori sconosciuti: guida finita (mai bloccare l'app)", () => {
    expect(toGuideStep("boh")).toBe("finished");
    expect(toGuideStep("item")).toBe("item");
  });

  it("i passi in ordine, poi la fine", () => {
    expect(nextStep("record")).toBe("stop");
    expect(nextStep("save")).toBe("more");
    expect(nextStep("more")).toBe("preview");
    expect(nextStep("preview")).toBe("send");
    expect(nextStep("send")).toBe("done");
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

  it("mentre legge il vocale non accende voci ne' cliente: niente salti avanti e indietro", () => {
    expect(viewOf("item", scr(on("context", "item", "client", "place"), true))).toMatchObject({ step: "context" });
    // Un pannello aperto da completare (es. indirizzo) resta acceso anche mentre legge.
    const g = (n: string) => `[data-guide="${n}"]`;
    expect(viewOf("item", scr((s) => s === g("context") || s === `${g("address")} [type="submit"]`, true))).toMatchObject({ step: "addressSave" });
  });

  it("cliente e indirizzo presi dal vocale: lo dice con Avanti, poi le voci", () => {
    const v = viewOf("item", scr(on("heard", "item"), true));
    expect(v).toMatchObject({ kind: "tap", step: "heard" });
    expect(advancesOn("item", v)).toBeNull();
    expect(viewOf("item", { ...scr(on("heard", "item"), true), heardDone: true })).toMatchObject({ step: "item" });
    // Mentre legge il vocale, o con qualcosa da completare, prima quello.
    expect(viewOf("item", scr(on("heard", "context"), true))).toMatchObject({ step: "context" });
    expect(viewOf("item", scr(on("heard", "place"), true))).toMatchObject({ step: "place" });
    expect(stepNumber("heard")).toBe(4);
  });

  it("prima il prezzo, poi Avanti accende Salva", () => {
    const v = viewOf("save", scr(on("save", "price")));
    expect(v).toMatchObject({ kind: "tap", step: "price" });
    expect(advancesOn("save", v)).toBeNull();
    expect(viewOf("save", { ...scr(on("save", "price")), priceDone: true })).toMatchObject({ kind: "tap", step: "save" });
  });

  it("prima delle voci il cliente e poi il luogo dei lavori, senza andare avanti", () => {
    const g = (n: string) => `[data-guide="${n}"]`;
    const sel = (...p: string[]) => (s: string) => p.includes(s);
    const c = viewOf("item", scr(sel(g("client"), g("place"), g("item")), true));
    expect(c).toMatchObject({ kind: "tap", step: "client", hint: { title: "Scegli il cliente" } });
    expect(advancesOn("item", c)).toBeNull();
    expect(viewOf("item", scr(sel(g("client"), `${g("client")}[data-kind="new"]`), true))).toMatchObject({ hint: { title: "Crea il cliente" } });
    expect(viewOf("item", scr(sel(g("new-client"), g("client")), true))).toMatchObject({ step: "newClient" });
    expect(viewOf("item", scr(sel(g("client-save")), false))).toMatchObject({ step: "clientSave" });
    expect(viewOf("item", scr(sel(g("place"), g("item")), true))).toMatchObject({ step: "place", hint: { title: "Dove sono i lavori?" } });
    expect(viewOf("item", scr(sel(`${g("address")} [type="submit"]`, g("place")), true))).toMatchObject({ step: "addressSave" });
    expect(viewOf("item", scr(sel(g("item")), true))).toMatchObject({ step: "item" });
    expect(stepNumber("place")).toBe(4);
  });

  it("dopo Salva: si puo' registrare un altro vocale, con Avanti", () => {
    const v = viewOf("more", scr(on("again", "preview"), true));
    expect(v).toMatchObject({ kind: "tap", step: "more" });
    expect(advancesOn("more", v)).toBe("more");
    expect(viewOf("more", scr(on("again"), false))).toBeNull();
    // Registra davvero: si accende Fine, anche al passo dopo, senza andare avanti.
    expect(viewOf("preview", scr(on("stop", "preview"), true))).toMatchObject({ step: "stop" });
    expect(advancesOn("preview", viewOf("preview", scr(on("stop", "preview"), true)))).toBeNull();
  });

  it("Invia solo spiegato: Fatto nel fumetto, il tocco su Invia va avanti lo stesso", () => {
    const v = viewOf("send", scr(on("send"), true));
    expect(v).toMatchObject({ kind: "tap", step: "send" });
    expect(advancesOn("send", v)).toBe("send");
    expect(viewOf("send", scr(on("send", "stop"), true))).toMatchObject({ step: "stop" });
    expect(stepNumber("send")).toBe(9);
  });

  it("mentre registra il fumetto sta in alto", () => {
    expect(viewOf("stop", scr(on("stop")))).toMatchObject({ top: true });
  });

  it("benvenuto, fine e guida finita non accendono nulla", () => {
    for (const s of ["welcome", "done", "finished"] as GuideStep[]) expect(viewOf(s, scr(on("record", "item"), true, false))).toBeNull();
  });
});
