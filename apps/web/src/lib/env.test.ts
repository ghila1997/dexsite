import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("accetta URL e chiave anon valide", () => {
    const env = parseEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    });
    expect(env).toEqual({
      supabaseUrl: "https://abc.supabase.co",
      supabaseAnonKey: "anon-key",
    });
  });

  it("fallisce con messaggio chiaro se mancano le variabili", () => {
    expect(() => parseEnv({})).toThrowError(/NEXT_PUBLIC_SUPABASE_URL/);
    expect(() => parseEnv({})).toThrowError(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it("rifiuta un URL non valido", () => {
    expect(() =>
      parseEnv({
        NEXT_PUBLIC_SUPABASE_URL: "non-un-url",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "k",
      }),
    ).toThrowError(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});
