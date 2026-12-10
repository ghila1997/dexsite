import { describe, expect, it } from "vitest";
import { feedbackMail, MAX_BODY, parseFeedback, screenshotError } from "./feedback";

describe("parseFeedback", () => {
  it("accetta problema e idea con testo", () => {
    const r = parseFeedback("problem", "  il totale non cambia  ", "{}");
    expect(r).toMatchObject({ kind: "problem", body: "il totale non cambia" });
  });

  it("rifiuta tipo sconosciuto, testo vuoto o troppo lungo", () => {
    expect(parseFeedback("rating", "x", "{}")).toHaveProperty("error");
    expect(parseFeedback("idea", "   ", "{}")).toHaveProperty("error");
    expect(parseFeedback("idea", "x".repeat(MAX_BODY + 1), "{}")).toHaveProperty("error");
  });

  it("un contesto rovinato si perde, il messaggio no", () => {
    const bad = parseFeedback("idea", "ciao", "{non json");
    expect(bad).toMatchObject({ body: "ciao", context: { pages: [], errors: [] } });
    const tooMany = parseFeedback("idea", "ciao", JSON.stringify({ pages: Array.from({ length: 50 }, () => ({ path: "/app", at: "x" })) }));
    expect(tooMany).toMatchObject({ context: { pages: [] } });
  });

  it("tiene il contesto valido", () => {
    const ctx = { pages: [{ path: "/app", at: "2026-12-10T10:00:00.000Z" }], from: "error", digest: "abc", device: { platform: "ios" } };
    const r = parseFeedback("problem", "x", JSON.stringify(ctx));
    expect(r).toMatchObject({ context: ctx });
  });
});

describe("screenshot", () => {
  it("solo immagini e fino a 3 MB", () => {
    expect(screenshotError({ size: 1000, type: "image/jpeg" })).toBeNull();
    expect(screenshotError({ size: 1000, type: "application/pdf" })).not.toBeNull();
    expect(screenshotError({ size: 4 * 1024 * 1024, type: "image/png" })).not.toBeNull();
  });
});

describe("mail del parere", () => {
  it("oggetto con tipo e inizio del testo, contesto leggibile", () => {
    const parsed = parseFeedback(
      "problem",
      "Il totale non cambia dopo lo sconto e non capisco perché succede ogni volta",
      JSON.stringify({
        pages: [
          { path: "/app", at: "2026-12-10T10:00:00.000Z" },
          { path: "/app/sopralluoghi/1", at: "2026-12-10T10:01:00.000Z" },
        ],
        errors: [{ source: "request", message: "POST /api/quotes/1 → 500", at: "2026-12-10T10:01:30.000Z" }],
        device: { platform: "ios", screen: "390x844", ua: "Safari" },
        from: "error",
      }),
    );
    if ("error" in parsed) throw new Error("non valido");
    const m = feedbackMail({ ...parsed, email: "a@b.it", businessName: "Rossi Pitture", version: "abc1234", hasScreenshot: true });
    expect(m.subject).toBe("[Dexsite] Problema: Il totale non cambia dopo lo sconto e non capisco perché suc…");
    expect(m.text).toContain("Da: Rossi Pitture (a@b.it)");
    expect(m.text).toContain("Home › Sopralluogo");
    expect(m.text).toContain("[request] POST /api/quotes/1 → 500");
    expect(m.text).toContain("app iPhone · 390x844");
    expect(m.text).toContain("Aperto da: pagina di errore");
    expect(m.text).toContain("Screenshot: in allegato");
  });
});
