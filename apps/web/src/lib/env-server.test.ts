import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env-server";

describe("parseServerEnv", () => {
  it("accetta le chiavi e mette i valori predefiniti dei modelli", () => {
    const env = parseServerEnv({ DEEPGRAM_API_KEY: "dg", OPENAI_API_KEY: "oa" });
    expect(env).toEqual({
      deepgramApiKey: "dg",
      deepgramModel: "nova-3",
      openaiApiKey: "oa",
      openaiModel: "gpt-5.4-mini",
    });
  });
  it("rispetta i modelli scelti", () => {
    const env = parseServerEnv({
      DEEPGRAM_API_KEY: "dg",
      OPENAI_API_KEY: "oa",
      DEEPGRAM_MODEL: "nova-2",
      OPENAI_MODEL: "altro",
    });
    expect(env.deepgramModel).toBe("nova-2");
    expect(env.openaiModel).toBe("altro");
  });
  it("se mancano le chiavi, l'errore le nomina senza mostrare valori", () => {
    expect(() => parseServerEnv({})).toThrowError(/DEEPGRAM_API_KEY/);
    expect(() => parseServerEnv({})).toThrowError(/OPENAI_API_KEY/);
  });
  it("una chiave vuota e' come mancante", () => {
    expect(() => parseServerEnv({ DEEPGRAM_API_KEY: "", OPENAI_API_KEY: "oa" })).toThrowError(/DEEPGRAM_API_KEY/);
  });
});
