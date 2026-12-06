import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Tutti i colori dell'interfaccia vivono in theme.ts: altrove si usano solo le variabili.
 * Un colore scritto a mano non cambierebbe con il fondo e l'accento scelti dall'artigiano.
 */
const SRC = path.resolve(__dirname, "../..");
const ALLOWED = new Set([path.join(SRC, "modules", "aspetto", "theme.ts")]);
const COLOR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\brgba?\(|\bhsla?\(|\b(?:white|black)\b(?=\s*[;,)}"'])/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(css|tsx?)$/.test(name) && !/\.(test|eval)\.ts$/.test(name) ? [p] : [];
  });
}

describe("niente colori scritti a mano", () => {
  it("solo theme.ts contiene colori", () => {
    const offenders: string[] = [];
    for (const f of files(SRC)) {
      if (ALLOWED.has(f) || f.endsWith("database.types.ts")) continue;
      readFileSync(f, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (COLOR.test(line)) offenders.push(`${path.relative(SRC, f)}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
  });
});
