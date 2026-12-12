import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getServerEnv } from "@/lib/env-server";
import { extractDocument } from "@/lib/openai";
import type { CatalogEntry } from "@/modules/listino/types";
import { buildClientQuote } from "@/modules/preventivo/build";
import { DEFAULT_SETTINGS, type ClientLine, type ClientQuote } from "@/modules/preventivo/types";
import { NO_LABOR_TOTAL, type LaborTotal } from "@/modules/prezzi/labor";
import { planMerge, parseAiOutput, type MergePlan } from "./merge";
import { buildMessages } from "./prompt";
import type { DocItem } from "./types";

/**
 * Prove da cantiere con l'AI vera (`npm run eval:ai`): uno o piu' vocali uno dopo l'altro, come li manda l'artigiano,
 * fino al preventivo. Si controlla quello che vede lui: le righe, il tempo e la riga Manodopera (tariffa 30 €/ora).
 * Passa con 2 risposte giuste su 3. Le frasi non compaiono negli esempi del prompt.
 */
const RUNS = 3;
const RATE = 30;

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Il listino di un elettricista, come quello vero: i pezzi sono materiali.
const CATALOG: CatalogEntry[] = [
  { id: "cat-faretto", name: "Faretto", kind: "material", unit: "pz", price: null, materialCost: 12, includedMaterial: null, materialIncluded: false, synonyms: [] },
  { id: "cat-presa", name: "Presa Schuko", kind: "material", unit: "pz", price: null, materialCost: 8, includedMaterial: null, materialIncluded: false, synonyms: [] },
  { id: "cat-punto", name: "Punto luce", kind: "material", unit: "pz", price: null, materialCost: 15, includedMaterial: null, materialIncluded: false, synonyms: [] },
  { id: "cat-interr", name: "Interruttore", kind: "material", unit: "pz", price: null, materialCost: 6, includedMaterial: null, materialIncluded: false, synonyms: [] },
];

type State = { items: DocItem[]; total: LaborTotal; plans: MergePlan[] };
type Result = { items: DocItem[]; voci: DocItem[]; total: LaborTotal; quote: ClientQuote; labor: ClientLine | undefined; plans: MergePlan[] };
type Case = { name: string; vocali: string[]; check: (r: Result) => string | null };

let seq = 0;

/** Applica il piano come fa il server: righe nuove, modifiche, manodopera generale detta nel vocale. */
function apply(state: State, plan: MergePlan): State {
  const items = state.items.map((i) => {
    const p = plan.updates.find((u) => u.id === i.id)?.patch;
    return p ? { ...i, ...p } : i;
  });
  for (const ins of plan.inserts) {
    items.push({
      id: `i${++seq}`,
      zone: ins.zone,
      title: ins.title,
      spokenTitle: ins.spokenTitle,
      kind: ins.kind ?? "work",
      detail: ins.detail,
      includedMaterial: ins.includedMaterial,
      materialIncluded: ins.materialIncluded,
      room: ins.room,
      quantity: ins.quantity,
      unit: ins.unit,
      visibility: ins.visibility,
      excluded: false,
      touched: false,
      done: false,
      blocksPrice: ins.blocksPrice,
      linkedItemId: null,
      sortOrder: ins.sortOrder,
      catalogItemId: ins.catalogItemId,
      catalogGuessId: ins.catalogGuessId,
      unitPrice: ins.unitPrice,
      materialCost: ins.materialCost,
      spokenPrice: ins.spokenPrice,
      laborQty: ins.laborQty,
      laborUnit: ins.laborUnit,
      laborIncluded: false,
    });
  }
  const total = plan.laborTotal
    ? { qty: plan.laborTotal.qty, unit: plan.laborTotal.unit, price: plan.laborTotal.price, seenHours: plan.laborTotal.seenHours }
    : state.total;
  return { items, total, plans: [...state.plans, plan] };
}

async function run(vocali: string[]): Promise<Result> {
  const env = getServerEnv();
  let state: State = { items: [], total: NO_LABOR_TOTAL, plans: [] };
  for (const [n, transcript] of vocali.entries()) {
    const hint = { qty: state.total.qty, unit: state.total.unit, price: state.total.price };
    const out = parseAiOutput(await extractDocument(env, buildMessages(transcript, state.items, CATALOG, hint)));
    state = apply(state, planMerge(state.items, out, `n${n}`, CATALOG));
  }
  const quote = buildClientQuote(state.items, { ...DEFAULT_SETTINGS, hourlyRate: RATE }, state.total);
  const labor = quote.groups.flatMap((g) => g.lines).find((l) => l.labor);
  return { items: state.items, voci: state.items.filter((i) => i.zone === "items"), total: state.total, quote, labor, plans: state.plans };
}

const show = (r: Result) =>
  `${r.voci
    .map(
      (v) =>
        `${v.title} [${v.kind}${v.quantity !== null ? ` · ${v.quantity} ${v.unit ?? ""}` : ""}${v.laborQty !== null && v.laborQty !== undefined ? ` · tempo ${v.laborQty} ${v.laborUnit ?? ""}` : ""}${v.catalogItemId ? ` · ${v.catalogItemId}` : v.catalogGuessId ? ` · forse ${v.catalogGuessId}` : ""}${v.materialIncluded ? " · con materiale" : ""}]`,
    )
    .join("; ")} || totale ${r.total.price !== null ? `${r.total.price} €` : `${r.total.qty ?? "-"} ${r.total.unit ?? ""}`} || manodopera ${r.labor ? `${r.labor.quantity} ore = ${r.labor.amount} €` : "nessuna"}`;

const find = (r: Result, re: RegExp) => r.voci.find((v) => re.test(v.title.toLowerCase()));
const linked = (v: DocItem | undefined, id: string) => !!v && (v.catalogItemId === id || v.catalogGuessId === id);
const noLaborRow = (r: Result) => (r.voci.some((v) => /mano\s*d.?opera/i.test(v.title) || v.kind === "labor") ? `voce Manodopera creata: ${show(r)}` : null);
const laborHours = (r: Result, hours: number) => (r.labor?.quantity === hours && r.labor.amount === hours * RATE ? null : `manodopera attesa ${hours} ore: ${show(r)}`);

const CASES: Case[] = [
  {
    name: "l'esempio dell'elettricista: faretti senza tempo, prese con il loro tempo",
    vocali: ["Allora, in cucina devo sostituire due faretti. In sala da pranzo invece cambio tre prese, ci metto un'ora e mezza."],
    check: (r) => {
      const faretti = find(r, /farett/);
      const prese = find(r, /pres/);
      if (!faretti || !prese) return `mancano voci: ${show(r)}`;
      if (!linked(faretti, "cat-faretto") || !linked(prese, "cat-presa")) return `non abbinate al listino: ${show(r)}`;
      if (faretti.quantity !== 2 || prese.quantity !== 3) return `pezzi sbagliati: ${show(r)}`;
      if (faretti.laborQty !== null || prese.laborQty !== 1.5) return `tempi sulle voci sbagliati: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 1.5);
    },
  },
  {
    name: "due vocali, due tempi: si sommano in una sola Manodopera",
    vocali: ["In bagno tolgo il vecchio lampadario e ne monto uno nuovo, un'oretta.", "Poi in camera aggiungo due punti luce sopra il letto, mezza giornata."],
    check: (r) => {
      if (r.voci.length !== 2) return `attese 2 voci: ${show(r)}`;
      const punti = find(r, /punt/);
      if (!linked(punti, "cat-punto")) return `punti luce non abbinati: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 5);
    },
  },
  {
    name: "tempo per tutto il lavoro: totale, le voci senza tempo",
    vocali: ["Tre faretti nel corridoio, due prese in camera e l'interruttore del bagno. Per fare tutto calcola una giornata."],
    check: (r) => {
      if (r.voci.length < 3) return `mancano voci: ${show(r)}`;
      if (r.voci.some((v) => v.laborQty !== null && v.laborQty !== undefined)) return `tempo messo su una voce: ${show(r)}`;
      if (r.total.qty !== 1 || r.total.unit !== "giornate") return `totale atteso 1 giornata: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 8);
    },
  },
  {
    name: "settimane: due settimane = 10 giornate",
    vocali: ["Rifacimento completo dell'impianto elettrico dell'appartamento, ci vogliono due settimane."],
    check: (r) => {
      const v = r.voci[0];
      const days = r.total.qty !== null ? (r.total.unit === "giornate" ? r.total.qty : r.total.qty / 8) : v?.laborUnit === "giornate" ? v.laborQty : (v?.laborQty ?? 0) / 8;
      if (days !== 10) return `attese 10 giornate: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 80);
    },
  },
  {
    name: "un mese per tutta la ristrutturazione: 20 giornate, lavori con le misure",
    vocali: ["Ristrutturazione del bagno: demolizione delle piastrelle, rifacimento dell'impianto idraulico e posa delle piastrelle nuove, trenta metri quadri. In tutto un mese di lavoro."],
    check: (r) => {
      const posa = find(r, /pos|piastrel/);
      if (!posa || r.voci.length < 3) return `mancano voci: ${show(r)}`;
      if (!r.voci.some((v) => v.quantity === 30 && /mq|m²/.test(v.unit ?? ""))) return `30 mq persi: ${show(r)}`;
      if (r.total.qty !== 20 || r.total.unit !== "giornate") return `totale atteso 20 giornate: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 160);
    },
  },
  {
    name: "sola fornitura: tempo 0, niente manodopera",
    vocali: ["Al cliente lascio dieci metri di canalina bianca, la monta lui."],
    check: (r) => {
      const v = r.voci[0];
      if (!v || r.voci.length !== 1) return `attesa 1 voce: ${show(r)}`;
      if (v.kind !== "material" || v.quantity !== 10) return `tipo o quantità sbagliati: ${show(r)}`;
      return v.laborQty === 0 && !r.labor ? null : `attesa sola fornitura: ${show(r)}`;
    },
  },
  {
    name: "il secondo vocale dà il tempo a una voce che c'è già",
    vocali: ["Sostituzione del quadro elettrico in cantina.", "Per il quadro della cantina mi servono quattro ore."],
    check: (r) => {
      if (r.voci.length !== 1) return `voce doppia: ${show(r)}`;
      const v = r.voci[0];
      return v.laborQty === 4 && v.laborUnit === "ore" ? (noLaborRow(r) ?? laborHours(r, 4)) : `tempo non sulla voce: ${show(r)}`;
    },
  },
  {
    name: "ore aggiunte dopo il totale: il totale resta, l'app avvisa",
    vocali: ["Per tutto il lavoro ci metto sei ore: sostituisco due prese e un faretto in cucina.", "Aggiungo anche una presa in garage, ci vuole un'ora."],
    check: (r) => {
      if (r.total.qty !== 6 || r.total.unit !== "ore") return `totale cambiato: ${show(r)}`;
      if (r.quote.warnings.laborAdded !== 1) return `avviso ore aggiunte mancante (${r.quote.warnings.laborAdded}): ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 6);
    },
  },
  {
    name: "più persone: il tempo di tutti, con il conto scritto",
    vocali: ["Il cappotto della facciata lo facciamo in due, ci vogliono tre giorni."],
    check: (r) => {
      const v = r.voci[0];
      if (!v || r.voci.length !== 1) return `attesa 1 voce: ${show(r)}`;
      const onRow = v.laborQty === 6 && v.laborUnit === "giornate";
      const inTotal = r.total.qty === 6 && r.total.unit === "giornate";
      if (!onRow && !inTotal) return `attese 6 giornate (3 × 2 persone): ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 48);
    },
  },
  {
    name: "parlato disordinato con correzione: vale l'ultima cosa detta",
    vocali: ["Ehm allora, in cucina... no aspetta, in soggiorno, cambio quattro faretti e ci metto due ore, anzi diciamo due ore e mezza."],
    check: (r) => {
      const v = find(r, /farett/);
      if (!v || r.voci.length !== 1) return `attesa 1 voce: ${show(r)}`;
      if (!/soggiorno/i.test(v.room ?? "")) return `ambiente sbagliato: ${show(r)}`;
      return v.quantity === 4 && v.laborQty === 2.5 ? (noLaborRow(r) ?? laborHours(r, 2.5)) : `attesi 4 pezzi e 2,5 ore: ${show(r)}`;
    },
  },
  {
    name: "lavoro con materiale compreso e mezza giornata",
    vocali: ["Sostituzione dello scaldabagno elettrico, materiale compreso, mezza giornata."],
    check: (r) => {
      const v = r.voci[0];
      if (!v || r.voci.length !== 1) return `attesa 1 voce: ${show(r)}`;
      if (v.kind !== "work" || !v.materialIncluded) return `atteso lavoro con materiale compreso: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 4);
    },
  },
  {
    name: "giornate sulle voci e ore su altre: tutto in ore in una riga",
    vocali: ["Passaggio dei cavi nuovi in tutta la casa, due giorni. Poi il montaggio di sei punti luce in taverna, tre ore."],
    check: (r) => {
      if (r.voci.length !== 2) return `attese 2 voci: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 19);
    },
  },
  {
    name: "tempo a pezzo: mai il tempo di un pezzo solo come se fosse di tutti",
    vocali: ["In camera cambio tre prese, mezz'ora l'una."],
    check: (r) => {
      const v = find(r, /pres/);
      if (!v || v.quantity !== 3) return `attese 3 prese: ${show(r)}`;
      if (v.laborQty === 0.5) return `mezz'ora per tutte e tre: ${show(r)}`;
      if (v.laborQty === 1.5) return null;
      return v.laborQty === null && /mezz|0[,.]5|l.una|ciascun/i.test(v.detail ?? "") ? null : `tempo a pezzo perso: ${show(r)}`;
    },
  },
  {
    name: "prezzo della manodopera detto a voce: diventa la Manodopera in euro, non il prezzo del pezzo",
    vocali: ["Sostituisco il citofono all'ingresso. Per la manodopera al cliente chiedo centocinquanta euro."],
    check: (r) => {
      const bad = noLaborRow(r);
      if (bad) return bad;
      if (r.voci.some((v) => v.spokenPrice === 150)) return `150 euro come prezzo del pezzo: ${show(r)}`;
      return r.total.price === 150 && r.labor?.amount === 150 ? null : `manodopera in euro attesa 150: ${show(r)}`;
    },
  },
  {
    name: "un orario non è tempo di lavoro",
    vocali: ["Torno domani mattina alle nove a prendere le misure del quadro. Il quadro va sostituito."],
    check: (r) => {
      if (r.voci.some((v) => v.laborQty !== null && v.laborQty !== undefined) || r.total.qty !== null) return `orario preso come tempo: ${show(r)}`;
      return r.items.some((i) => i.zone === "tasks") ? null : `manca l'attività: ${show(r)}`;
    },
  },
  {
    name: "ogni lavoro col suo tempo nella stessa frase: non sommati in un totale",
    vocali: ["Per la presa del forno due ore, per il faretto della cappa un'altra ora."],
    check: (r) => {
      if (r.total.qty !== null) return `messi nel totale: ${show(r)}`;
      const presa = find(r, /pres/);
      const faretto = find(r, /farett/);
      if (presa?.laborQty !== 2 || faretto?.laborQty !== 1) return `tempi non sulle voci: ${show(r)}`;
      return laborHours(r, 3);
    },
  },
  {
    name: "il totale corretto nel vocale dopo: vale l'ultimo",
    vocali: ["Impianto della mansarda: sei punti luce e quattro prese. Per fare tutto due giorni.", "Ho sbagliato prima: per fare tutto in mansarda ci vogliono tre giorni."],
    check: (r) => {
      if (r.total.qty !== 3 || r.total.unit !== "giornate") return `totale atteso 3 giornate: ${show(r)}`;
      if (r.voci.length !== 2) return `voci doppie o perse: ${show(r)}`;
      return laborHours(r, 24);
    },
  },
  {
    name: "materiale da comprare detto come lavoro con il verbo 'montare'",
    vocali: ["In sala monto un lampadario nuovo e due applique a parete, il tutto in un paio d'ore."],
    check: (r) => {
      if (r.voci.length < 2) return `mancano voci: ${show(r)}`;
      const inTotal = r.total.qty === 2 && r.total.unit === "ore";
      const onRows = r.voci.reduce((s, v) => s + (v.laborQty ?? 0), 0) === 2;
      if (!inTotal && !onRows) return `2 ore perse o duplicate: ${show(r)}`;
      return noLaborRow(r) ?? laborHours(r, 2);
    },
  },
];

describe("vocali da cantiere fino al preventivo, con l'AI vera", () => {
  for (const c of CASES) {
    it(c.name, async () => {
      const results = await Promise.all(Array.from({ length: RUNS }, () => run(c.vocali)));
      const fails = results.flatMap((r) => {
        const f = c.check(r);
        return f ? [f] : [];
      });
      const passed = RUNS - fails.length;
      console.log(`${passed === RUNS ? "OK " : passed >= 2 ? "~  " : "NO "} ${passed}/${RUNS}  ${c.name}\n     ${results.map(show).join("\n     ")}`);
      expect(passed, fails.join(" | ")).toBeGreaterThanOrEqual(2);
    });
  }
});
