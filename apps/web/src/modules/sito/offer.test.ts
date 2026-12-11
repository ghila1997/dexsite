import { describe, expect, it } from "vitest";
import { OFFER_COPY } from "./offer";

const all = (c: (typeof OFFER_COPY)["prova"]) =>
  [c.cta, c.fine, c.meta, c.priceName, c.priceBig.strong, c.priceBig.span, ...Object.values(c.priceAlt), ...c.priceList, c.faq.q, c.faq.a].join(" ");

describe("frasi della pagina", () => {
  it("in prova non si promette niente che oggi non c'e': fatture, disdetta, giorni contati", () => {
    const text = all(OFFER_COPY.prova).toLowerCase();
    for (const word of ["fattura", "disdic", "giorni gratis", "mensile", "annuale"]) expect(text).not.toContain(word);
  });

  it("con gli abbonamenti tornano prova a giorni, fattura e disdetta", () => {
    const text = all(OFFER_COPY.abbonamento).toLowerCase();
    expect(text).toContain("giorni gratis");
    expect(text).toContain("fattura");
    expect(text).toContain("disdic");
  });
});
