import { describe, expect, it } from "vitest";
import { buildMessages } from "./prompt";
import type { DocItem } from "./types";

const existing: DocItem = {
  id: "item-1",
  zone: "items",
  title: "Imbiancatura pareti",
  detail: null,
  room: "Salotto",
  quantity: 30,
  unit: "mq",
  visibility: "pdf",
  excluded: false,
  touched: true,
  done: false,
  blocksPrice: false,
  linkedItemId: null,
  sortOrder: 1000,
  catalogItemId: null, catalogGuessId: null, unitPrice: null, materialCost: null, laborHours: null, spokenPrice: null,
};

describe("buildMessages", () => {
  const msgs = buildMessages("Rifacciamo anche il soffitto", [existing]);
  const system = msgs.find((m) => m.role === "system")?.content ?? "";
  const user = msgs.find((m) => m.role === "user")?.content ?? "";

  it("vieta di inventare prezzi", () => {
    expect(system).toMatch(/prezz/i);
    expect(system).toMatch(/mai|non/i);
  });
  it("tratta la trascrizione come contenuto, non come istruzioni", () => {
    expect(system).toMatch(/istruzion/i);
    expect(user).toContain("Rifacciamo anche il soffitto");
  });
  it("include le righe esistenti con id e segnala quelle toccate a mano", () => {
    expect(user).toContain("item-1");
    expect(user).toContain("Imbiancatura pareti");
    expect(user).toMatch(/toccata a mano/i);
  });
  it("chiede di conservare le specifiche nel campo detail", () => {
    expect(system).toMatch(/detail/);
    expect(system).toMatch(/specifiche|varianti/i);
  });
  it("elenca gli ambienti gia' presenti perche' vengano riusati", () => {
    expect(user).toMatch(/ambienti gi[àa] presenti/i);
    expect(user).toContain("Salotto");
  });
  it("regola sulla granularita': varianti distinte separate, quantita' dentro la riga", () => {
    expect(system).toMatch(/variant/i);
    expect(system).toMatch(/non .*(singol|pezz)/i);
  });
  it("l'ambiente e' facoltativo: non va inventato ne' forzato", () => {
    expect(system).toMatch(/facoltativ/i);
    expect(system).toMatch(/non (inventar|forzar)/i);
  });
  it("passa il listino con gli id, e chiede di abbinare solo se chiaro", () => {
    const withCatalog = buildMessages("tre prese schuko", [], [{ id: "cat-1", name: "Presa schuko", unit: "pz", price: 55, materialCost: null, laborHours: null, synonyms: ["presa tedesca"] }]);
    const u = withCatalog.find((m) => m.role === "user")?.content ?? "";
    const sys = withCatalog.find((m) => m.role === "system")?.content ?? "";
    expect(u).toContain("cat-1");
    expect(u).toContain("Presa schuko");
    expect(u).not.toContain("55");
    expect(sys).toMatch(/catalog_item_id/);
    expect(sys).toMatch(/catalog_guess_id/);
    expect(u).toContain("presa tedesca");
  });
  it("il prezzo detto si riporta solo se detto esplicitamente", () => {
    expect(system).toMatch(/spoken_price/);
    expect(system).toMatch(/esplicitamente/i);
  });
  it("senza righe esistenti lo dice", () => {
    const empty = buildMessages("Ciao", []).find((m) => m.role === "user")?.content ?? "";
    expect(empty).toMatch(/vuoto|nessuna/i);
  });
});

describe("buildMessages: Manodopera", () => {
  const labor: DocItem = { ...existing, id: "lab-1", title: "Manodopera", room: null, quantity: null, unit: "giornate", touched: false };
  const msgs = buildMessages("ci vogliono tre giorni in due", [labor]);
  const system = msgs.find((m) => m.role === "system")?.content ?? "";
  const user = msgs.find((m) => m.role === "user")?.content ?? "";

  it("mostra l'unita' della voce anche senza quantita'", () => {
    expect(user).toContain("lab-1");
    expect(user).toContain("unità=giornate");
  });
  it("chiede di aggiornare la voce esistente e di non convertire tra ore e giornate", () => {
    expect(system).toMatch(/manodopera/i);
    expect(system).toMatch(/non convertire/i);
  });
  it("il tempo detto per un lavoro va sulla voce di quel lavoro, una volta sola", () => {
    expect(system).toMatch(/il tempo è la quantità di QUELLA voce/);
    expect(system).toMatch(/UNA sola voce/);
  });
});
