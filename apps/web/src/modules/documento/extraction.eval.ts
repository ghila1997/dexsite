import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getServerEnv } from "@/lib/env-server";
import { extractDocument } from "@/lib/openai";
import { EVAL_CASES } from "./eval-cases";
import { parseAiOutput } from "./merge";
import { buildMessages } from "./prompt";

/**
 * Prova dell'estrazione con l'AI vera: `npm run eval:ai` (usa OPENAI_API_KEY di .env.local, costa pochi centesimi).
 * Non gira con `npm test` ne' in CI. Ogni frase si prova RUNS volte: passa se almeno 2 risposte su 3 sono giuste.
 */
const RUNS = 3;

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

describe("estrazione con l'AI vera", () => {
  const env = getServerEnv();

  for (const c of EVAL_CASES) {
    it(c.name, async () => {
      const results = await Promise.all(
        Array.from({ length: RUNS }, async () => c.check(parseAiOutput(await extractDocument(env, buildMessages(c.transcript, []))))),
      );
      const failures = results.filter((r): r is string => r !== null);
      const passed = RUNS - failures.length;
      console.log(`${passed === RUNS ? "OK " : passed >= 2 ? "~  " : "NO "} ${passed}/${RUNS}  ${c.name}${failures.length ? "\n     " + failures.join("\n     ") : ""}`);
      expect(passed, failures.join(" | ")).toBeGreaterThanOrEqual(2);
    });
  }
});
