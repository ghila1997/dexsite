import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getServerEnv } from "@/lib/env-server";
import { extractDocument } from "@/lib/openai";
import type { CatalogEntry } from "@/modules/listino/types";
import { planMerge, parseAiOutput, type MergePlan, type PlannedInsert } from "./merge";
import { buildMessages } from "./prompt";

/**
 * Prova con l'AI vera di tipo di voce e abbinamento al listino (`npm run eval:ai`): passa con 2 risposte giuste su 3.
 * Si controlla il risultato dopo il merge, cioe' quello che l'artigiano vede.
 */
const RUNS = 3;

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const CATALOG: CatalogEntry[] = [
  { id: "cat-presa", name: "Presa Schuko", kind: "work", unit: "pz", price: 55, materialCost: null, includedMaterial: null, materialIncluded: false, synonyms: [] },
  { id: "cat-tinta", name: "Tinteggio pareti", kind: "work", unit: "mq", price: 9, materialCost: null, includedMaterial: null, materialIncluded: false, synonyms: [] },
  { id: "cat-pittura", name: "Pittura lavabile", kind: "material", unit: "l", price: null, materialCost: 10, includedMaterial: null, materialIncluded: false, synonyms: [] },
  { id: "cat-faretto", name: "Faretto LED", kind: "material", unit: "pz", price: null, materialCost: 12, includedMaterial: null, materialIncluded: false, synonyms: [] },
];

type Case = { name: string; transcript: string; check: (rows: PlannedInsert[], plan: MergePlan) => string | null };
const voci = (rows: PlannedInsert[]) => rows.filter((r) => r.zone === "items");
const show = (rows: PlannedInsert[]) =>
  voci(rows)
    .map((r) => `${r.title} [${r.kind}${r.laborQty !== null ? ` · tempo ${r.laborQty} ${r.laborUnit ?? ""}` : ""}${r.catalogItemId ? ` · ${r.catalogItemId}` : r.catalogGuessId ? ` · forse ${r.catalogGuessId}` : ""}${r.spokenTitle ? ` · detto «${r.spokenTitle}»` : ""}${r.materialIncluded ? ` · con materiale${r.includedMaterial ? ` «${r.includedMaterial}»` : ""}` : ""}]`)
    .join("; ");
const find = (rows: PlannedInsert[], re: RegExp) => voci(rows).find((r) => re.test(r.title.toLowerCase()));

const CASES: Case[] = [
  {
    name: "parole diverse dal listino: abbinata (o proposta), il titolo resta quello detto",
    transcript: "In cucina mettiamo tre prese tedesche vicino al piano di lavoro.",
    check: (rows) => {
      const r = voci(rows).find((x) => x.catalogItemId === "cat-presa" || x.catalogGuessId === "cat-presa");
      if (!r) return `nessun abbinamento alla presa: ${show(rows)}`;
      if (!/tedesc/i.test(r.title)) return `titolo cambiato col nome del listino: ${show(rows)}`;
      return null;
    },
  },
  {
    name: "spese: smaltimento e noleggio",
    transcript: "Poi va calcolato lo smaltimento delle macerie, due viaggi in discarica, e il noleggio del trabattello.",
    check: (rows) => {
      const smalt = find(rows, /smalt|macer|discar/);
      const nolo = find(rows, /nolo|noleg|trabatt/);
      if (!smalt || !nolo) return `mancano voci: ${show(rows)}`;
      return smalt.kind === "expense" && nolo.kind === "expense" ? null : `tipi sbagliati: ${show(rows)}`;
    },
  },
  {
    name: "materiale e lavorazione nella stessa frase",
    transcript: "In soggiorno compro dodici litri di pittura lavabile bianca e tinteggio le pareti, quaranta metri quadri.",
    check: (rows) => {
      const pittura = find(rows, /pittur/);
      const tinta = find(rows, /tinteg|imbianc/);
      if (!pittura || !tinta) return `mancano voci: ${show(rows)}`;
      return pittura.kind === "material" && tinta.kind === "work" ? null : `tipi sbagliati: ${show(rows)}`;
    },
  },
  {
    name: "materiale nominato come caratteristica: resta nel lavoro, compreso",
    transcript: "In camera tinteggio le pareti, trenta metri quadri, con lavabile bianca antimuffa.",
    check: (rows) => {
      const tinta = find(rows, /tinteg|imbianc|pittura pareti/);
      if (!tinta) return `manca il tinteggio: ${show(rows)}`;
      if (voci(rows).some((r) => r.kind === "material")) return `materiale separato: ${show(rows)}`;
      return tinta.materialIncluded && /lavabile/i.test(tinta.includedMaterial ?? "") ? null : `materiale compreso perso: ${show(rows)}`;
    },
  },
  {
    name: "materiale detto a parte con la quantita': riga sua",
    transcript: "Tinteggio del corridoio, venti metri quadri; la pittura la conto a parte, otto litri di smalto all'acqua.",
    check: (rows) => {
      const tinta = find(rows, /tinteg|imbianc/);
      const mat = voci(rows).find((r) => r.kind === "material");
      if (!tinta || !mat) return `mancano voci: ${show(rows)}`;
      return !tinta.materialIncluded ? null : `materiale anche compreso nel lavoro: ${show(rows)}`;
    },
  },
  {
    name: "materiale compreso senza dire quale",
    transcript: "In bagno sostituisco il miscelatore del lavandino, materiale compreso.",
    check: (rows) => {
      const v = voci(rows);
      if (v.length !== 1) return `attesa 1 voce: ${show(rows)}`;
      return v[0].materialIncluded ? null : `con materiale non acceso: ${show(rows)}`;
    },
  },
  {
    name: "ore di lavoro dette da sole: tempo, mai una voce Manodopera",
    transcript: "Per sistemare il resto calcola sedici ore di lavoro.",
    check: (rows, plan) => {
      if (voci(rows).some((r) => /mano\s*d.?opera/i.test(r.title) || r.kind === "labor")) return `voce Manodopera: ${show(rows)}`;
      const onRow = voci(rows).some((r) => r.laborQty === 16 && r.laborUnit === "ore");
      const total = plan.laborTotal?.qty === 16 && plan.laborTotal.unit === "ore";
      return onRow || total ? null : `16 ore perse: ${show(rows)} · totale ${JSON.stringify(plan.laborTotal)}`;
    },
  },
  {
    name: "verbo diverso, stesso oggetto: abbinata al listino per l'oggetto",
    transcript: "Nel corridoio devo sostituire tre faretti, mezz'ora.",
    check: (rows) => {
      const r = voci(rows).find((x) => /farett/i.test(x.title));
      if (!r) return `manca la voce: ${show(rows)}`;
      if (r.catalogItemId !== "cat-faretto" && r.catalogGuessId !== "cat-faretto") return `non abbinata al faretto: ${show(rows)}`;
      if (r.catalogItemId === "cat-faretto" && r.kind !== "material") return `tipo non dal listino: ${show(rows)}`;
      return r.quantity === 3 && r.laborQty === 0.5 ? null : `attesi 3 pezzi e mezz'ora: ${show(rows)}`;
    },
  },
];

describe("tipo di voce e listino con l'AI vera", () => {
  const env = getServerEnv();
  for (const c of CASES) {
    it(c.name, async () => {
      const results = await Promise.all(
        Array.from({ length: RUNS }, async () => {
          const out = parseAiOutput(await extractDocument(env, buildMessages(c.transcript, [], CATALOG)));
          const plan = planMerge([], out, "n", CATALOG);
          return { fail: c.check(plan.inserts, plan), seen: show(plan.inserts) };
        }),
      );
      const failures = results.flatMap((r) => (r.fail ? [r.fail] : []));
      const passed = RUNS - failures.length;
      console.log(`${passed === RUNS ? "OK " : passed >= 2 ? "~  " : "NO "} ${passed}/${RUNS}  ${c.name}\n     ${results.map((r) => r.seen).join("\n     ")}`);
      expect(passed, failures.join(" | ")).toBeGreaterThanOrEqual(2);
    });
  }
});
