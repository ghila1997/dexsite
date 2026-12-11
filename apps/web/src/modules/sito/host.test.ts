import { describe, expect, it } from "vitest";
import { siteRoute } from "./host";

describe("siteRoute", () => {
  it("dexsite.it/ mostra la pagina di presentazione", () => {
    expect(siteRoute("dexsite.it", "/", "")).toEqual({ rewrite: "/sito" });
  });

  it("anche con www", () => {
    expect(siteRoute("www.dexsite.it", "/", "")).toEqual({ rewrite: "/sito" });
  });

  it("l'indirizzo dell'app non cambia: decide l'accesso come prima", () => {
    expect(siteRoute("app.dexsite.it", "/", "")).toBeNull();
    expect(siteRoute("app.dexsite.it", "/login", "")).toBeNull();
    expect(siteRoute("localhost:3200", "/", "")).toBeNull();
  });

  it("le pagine dell'app aperte sul dominio del sito vanno sull'app, con la stessa pagina", () => {
    expect(siteRoute("dexsite.it", "/login", "")).toEqual({ redirect: "https://app.dexsite.it/login" });
    expect(siteRoute("dexsite.it", "/registrati", "?invito=abc")).toEqual({
      redirect: "https://app.dexsite.it/registrati?invito=abc",
    });
    expect(siteRoute("dexsite.it", "/app/clienti", "")).toEqual({ redirect: "https://app.dexsite.it/app/clienti" });
  });

  it("privacy, condizioni, assistenza e i file del sito restano sul sito", () => {
    for (const p of ["/privacy", "/condizioni", "/supporto", "/robots.txt", "/sitemap.xml", "/sito/opengraph-image"]) {
      expect(siteRoute("dexsite.it", p, "")).toBeNull();
    }
  });

  it("il percorso interno /sito sul dominio del sito torna all'indirizzo pulito", () => {
    expect(siteRoute("dexsite.it", "/sito", "")).toEqual({ redirect: "https://dexsite.it/" });
  });

  it("maiuscole e porta nel nome non ingannano", () => {
    expect(siteRoute("DEXSITE.IT", "/", "")).toEqual({ rewrite: "/sito" });
    expect(siteRoute("dexsite.it:443", "/", "")).toEqual({ rewrite: "/sito" });
  });
});
