import { describe, expect, it } from "vitest";
import { todoState } from "./todo";

const base = { hasClient: false, address: null, closed: false, processing: false, noteError: false, hint: null, suggestion: null };

describe("todoState", () => {
  it("niente da completare con cliente e indirizzo", () => {
    expect(todoState({ ...base, hasClient: true, address: "Via Roma 1" })).toBeNull();
  });

  it("mentre legge il vocale: in lettura, anche se poi arrivera' il cliente", () => {
    const s = todoState({ ...base, processing: true });
    expect(s?.loading).toBe(true);
    expect(s?.client).toEqual({ kind: "none" });
  });

  it("letto il cliente, non aspetta gli altri vocali", () => {
    const hint = { name: "Milena Corzo", address: "Via Roma 12, Bergamo" };
    const s = todoState({ ...base, processing: true, hint, suggestion: { kind: "new", name: hint.name, address: hint.address } });
    expect(s).toEqual({ loading: false, failed: false, client: { kind: "new", name: "Milena Corzo" }, place: { spoken: "Via Roma 12, Bergamo" } });
  });

  it("cliente in rubrica: Conferma, e l'indirizzo proposto vale come luogo", () => {
    const s = todoState({
      ...base,
      hint: { name: "Fusaro", address: null },
      suggestion: { kind: "client", clientId: "c1", clientName: "Antonio Fusaro", address: "Via dei Tulipani 17" },
    });
    expect(s?.client).toEqual({ kind: "known", clientId: "c1", name: "Antonio Fusaro", address: "Via dei Tulipani 17" });
    expect(s?.place).toEqual({ spoken: "Via dei Tulipani 17" });
  });

  it("solo l'indirizzo detto: cliente da scegliere", () => {
    const s = todoState({ ...base, hint: { name: null, address: "Via Olona 13" }, suggestion: { kind: "new", name: null, address: "Via Olona 13" } });
    expect(s?.client).toEqual({ kind: "none" });
    expect(s?.place).toEqual({ spoken: "Via Olona 13" });
  });

  it("vocale in errore e niente letto: a mano, con l'avviso", () => {
    expect(todoState({ ...base, noteError: true })?.failed).toBe(true);
    expect(todoState({ ...base, noteError: true, processing: true })?.failed).toBe(false);
  });

  it("assegnato senza indirizzo: solo il luogo; chiuso: niente luogo", () => {
    expect(todoState({ ...base, hasClient: true })).toEqual({ loading: false, failed: false, client: null, place: { spoken: null } });
    expect(todoState({ ...base, hasClient: true, closed: true })).toBeNull();
    expect(todoState({ ...base, closed: true })?.place).toBeNull();
  });
});
