import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getServerEnv } from "@/lib/env-server";
import { extractClient } from "@/lib/openai";
import { buildClientMessages, parseClientOutput } from "./client-prompt";

/** `npm run eval:ai`: il riconoscimento del cliente con l'AI vera (3 prove per frase, ne bastano 2). */
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const CASES: { name: string; transcript: string; check: (h: ReturnType<typeof parseClientOutput>) => string | null }[] = [
  {
    name: "cliente e indirizzo nominati",
    transcript: "Sono da Anna Bianchi in via Olona 13, vuole imbiancare il soggiorno, circa quaranta metri quadri.",
    check: (h) => (!h?.name?.toLowerCase().includes("anna") || !h.address?.toLowerCase().includes("olona") ? JSON.stringify(h) : null),
  },
  {
    name: "solo il cognome",
    transcript: "Allora, a casa del signor Gallo bisogna rifare il bagno.",
    check: (h) => (!h?.name?.toLowerCase().includes("gallo") ? JSON.stringify(h) : null),
  },
  {
    name: "nessun cliente: niente inventato",
    transcript: "Il cliente non ha ancora scelto il colore delle pareti, poi c'è il soffitto del bagno da stuccare.",
    check: (h) => (h ? `inventato: ${JSON.stringify(h)}` : null),
  },
];

describe("cliente nominato con l'AI vera", () => {
  const env = getServerEnv();
  for (const c of CASES) {
    it(c.name, async () => {
      const results = await Promise.all(
        Array.from({ length: 3 }, async () => c.check(parseClientOutput(await extractClient(env, buildClientMessages(c.transcript))))),
      );
      const failures = results.filter((r): r is string => r !== null);
      expect(3 - failures.length, failures.join(" | ")).toBeGreaterThanOrEqual(2);
    });
  }
});
