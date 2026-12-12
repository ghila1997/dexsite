import { describe, expect, it } from "vitest";
import { serviceWorkerSource, strategyFor } from "./offline";

const O = "https://app.dexsite.it";
const s = (path: string, o: { method?: string; mode?: string; rsc?: string; prefetch?: string; origin?: string } = {}) =>
  strategyFor(o.method ?? "GET", (o.origin ?? O) + path, O, o.mode ?? "cors", o.rsc ?? null, o.prefetch ?? null);

describe("apertura senza rete: cosa si salva sul telefono", () => {
  it("file dell'app: dal telefono", () => {
    expect(s("/_next/static/chunks/abc.js").kind).toBe("static");
    expect(s("/icon").kind).toBe("static");
  });

  it("schermate dell'app: rete prima, copia se manca", () => {
    expect(s("/app", { mode: "navigate" })).toEqual({ kind: "page", key: "/__dexsite/page/app" });
    expect(s("/app/sopralluoghi/x/", { mode: "navigate" })).toEqual({ kind: "page", key: "/__dexsite/page/app/sopralluoghi/x" });
  });

  it("dati di navigazione: chiave senza il parametro _rsc che cambia; i pre-caricamenti mai", () => {
    expect(s("/app/clienti?_rsc=1a2b", { rsc: "1" })).toEqual({ kind: "data", key: "/__dexsite/data/app/clienti" });
    expect(s("/app/clienti?_rsc=9z", { rsc: "1", prefetch: "1" }).kind).toBe("pass");
    expect(s("/app/clienti?_rsc=9z", { rsc: "1", prefetch: "/_tree" }).kind).toBe("pass");
  });

  it("mai salvati: api, Supabase, accesso, abbonamento, scritture", () => {
    expect(s("/api/quotes/1/pdf", { mode: "navigate" }).kind).toBe("pass");
    expect(s("/rest/v1/inspections", { origin: "https://xyz.supabase.co" }).kind).toBe("pass");
    expect(s("/login", { mode: "navigate" }).kind).toBe("pass");
    expect(s("/app/tu/abbonamento", { mode: "navigate" }).kind).toBe("pass");
    expect(s("/app", { method: "POST", mode: "navigate" }).kind).toBe("pass");
    expect(s("/application", { mode: "navigate" }).kind).toBe("pass");
  });

  it("il service worker e' JavaScript valido e contiene le stesse regole", () => {
    const src = serviceWorkerSource();
    const strategy = new Function(`${src.replace(/self\.addEventListener[\s\S]*?\}\);\n/g, "")}; return strategyFor;`)() as typeof strategyFor;
    expect(strategy("GET", `${O}/app`, O, "navigate", null, null)).toEqual({ kind: "page", key: "/__dexsite/page/app" });
    expect(strategy("GET", `${O}/_next/static/x.js`, O, "no-cors", null, null)).toEqual({ kind: "static" });
  });
});
