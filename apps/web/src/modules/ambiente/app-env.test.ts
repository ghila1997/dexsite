import { describe, expect, it } from "vitest";
import { envBadge } from "./app-env";

describe("envBadge", () => {
  it("produzione: nessuna striscia", () => {
    expect(envBadge({ appEnv: undefined, vercelEnv: "production" })).toBeNull();
  });

  it("sul telefono in locale senza variabili: nessuna striscia", () => {
    expect(envBadge({ appEnv: undefined, vercelEnv: undefined })).toBeNull();
  });

  it("anteprima collegata al database di prova: PROVA", () => {
    expect(envBadge({ appEnv: "prova", vercelEnv: "preview" })).toBe("prova");
  });

  it("in locale sul database di prova: PROVA", () => {
    expect(envBadge({ appEnv: "prova", vercelEnv: undefined })).toBe("prova");
  });

  it("anteprima senza la variabile: avvisa che i dati sono quelli veri", () => {
    expect(envBadge({ appEnv: undefined, vercelEnv: "preview" })).toBe("preview-on-production");
    expect(envBadge({ appEnv: "", vercelEnv: "preview" })).toBe("preview-on-production");
  });

  it("un valore diverso da 'prova' non conta come prova", () => {
    expect(envBadge({ appEnv: "staging", vercelEnv: "preview" })).toBe("preview-on-production");
    expect(envBadge({ appEnv: "PROVA ", vercelEnv: "preview" })).toBe("prova");
  });

  it("produzione con la variabile di prova: PROVA (meglio vederla che non vederla)", () => {
    expect(envBadge({ appEnv: "prova", vercelEnv: "production" })).toBe("prova");
  });
});
