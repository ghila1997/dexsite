import { describe, expect, it } from "vitest";
import { FAQ } from "./site-page";
import { jsonLdScript, siteJsonLd } from "./structured-data";

describe("siteJsonLd", () => {
  const data = siteJsonLd("Descrizione", FAQ);
  const byType = (t: string) => data["@graph"].find((n) => n["@type"] === t) as Record<string, unknown>;

  it("le domande per Google sono tutte e sole quelle della pagina", () => {
    const faq = byType("FAQPage").mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    expect(faq.map((q) => q.name)).toEqual(FAQ.map((f) => f.q));
    expect(faq.map((q) => q.acceptedAnswer.text)).toEqual(FAQ.map((f) => f.a));
  });

  it("niente prezzi ne' valutazioni: la pagina non li mostra", () => {
    const app = byType("SoftwareApplication");
    expect(app.offers).toBeUndefined();
    expect(app.aggregateRating).toBeUndefined();
  });

  it("indirizzi assoluti sul dominio del sito", () => {
    expect(byType("Organization").url).toBe("https://dexsite.it/");
    expect(byType("Organization").logo).toBe("https://dexsite.it/icon");
  });
});

describe("jsonLdScript", () => {
  it("un testo con </script> non chiude il tag", () => {
    const out = jsonLdScript({ a: "</script><b>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out)).toEqual({ a: "</script><b>" });
  });
});
