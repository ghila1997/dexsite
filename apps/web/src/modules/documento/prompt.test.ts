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
  it("senza righe esistenti lo dice", () => {
    const empty = buildMessages("Ciao", []).find((m) => m.role === "user")?.content ?? "";
    expect(empty).toMatch(/vuoto|nessuna/i);
  });
});
