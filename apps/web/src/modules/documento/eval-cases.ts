import type { AiOutput } from "./merge";

/**
 * Frasi di prova dell'estrazione con l'AI vera (`npm run eval:ai`). Regola: nessuna di queste frasi deve comparire
 * negli esempi dell'istruzione (lo controlla prompt.test.ts), altrimenti la prova misura la memoria, non la regola.
 * Ogni controllo restituisce null se la risposta va bene, altrimenti il motivo.
 */
export type EvalCase = { name: string; transcript: string; check: (out: AiOutput) => string | null };

type Add = AiOutput["add"][number];
const items = (out: AiOutput) => out.add.filter((a) => a.zone === "items");
const unitOf = (a: Add) => (a.unit ?? "").trim().toLowerCase();
/** Il tempo della voce: nei campi del tempo (labor_qty, labor_unit), mai nella quantita'. */
const timed = (out: AiOutput) => items(out).filter((a) => a.labor_qty !== null || a.labor_unit !== null);
const isDays = (a: Add) => a.labor_unit === "giornate";
const isHours = (a: Add) => a.labor_unit === "ore";
const noLaborRow = (out: AiOutput) => !items(out).some((a) => /mano\s*d.?opera/i.test(a.title));
const describe = (out: AiOutput) =>
  [
    ...items(out).map((a) => `${a.title} [${a.kind}] ${a.quantity ?? "-"} ${a.unit ?? ""}${a.labor_qty !== null || a.labor_unit ? ` · tempo ${a.labor_qty ?? "?"} ${a.labor_unit ?? ""}` : ""}${a.room ? ` · ${a.room}` : ""}`),
    out.labor_total ? `TOTALE ${out.labor_total.qty ?? "?"} ${out.labor_total.unit} «${out.labor_total.said ?? ""}»` : null,
  ]
    .filter(Boolean)
    .join("; ");

export const EVAL_CASES: EvalCase[] = [
  {
    name: "più persone: durata e persone, il conto lo fa l'app",
    transcript: "Per tinteggiare il salone servono due giorni in due.",
    check: (out) => {
      const t = timed(out);
      // La durata (2 giornate) con 2 persone; oppure gia' il tempo di tutti (4 giornate) senza persone.
      const ok = (qty: number | null, people: number | null) => (qty === 2 && people === 2) || (qty === 4 && !people);
      if (t.length === 1) return ok(t[0].labor_qty, t[0].labor_people) ? null : `tempo sbagliato: ${describe(out)}`;
      if (t.length === 0 && out.labor_total) return ok(out.labor_total.qty, out.labor_total.people) ? null : `totale sbagliato: ${describe(out)}`;
      return `atteso 1 tempo: ${describe(out)}`;
    },
  },
  {
    name: "settimana: 5 giornate",
    transcript: "L'imbiancatura delle tre camere la faccio in una settimana.",
    check: (out) => {
      const ok = (qty: number | null, unit: string | null) => (qty === 5 && unit === "giornate") || (qty === 40 && unit === "ore");
      if (out.labor_total) return ok(out.labor_total.qty, out.labor_total.unit) ? null : `settimana non a 5 giornate nel totale: ${describe(out)}`;
      const t = timed(out);
      if (t.length !== 1) return `atteso 1 tempo: ${describe(out)}`;
      return ok(t[0].labor_qty, t[0].labor_unit) ? null : `settimana non a 5 giornate: ${describe(out)}`;
    },
  },
  {
    name: "mese: 20 giornate",
    transcript: "Per ristrutturare tutto l'appartamento mi serve circa un mese di lavoro.",
    check: (out) => {
      const ok = (qty: number | null, unit: string | null) => (qty === 20 && unit === "giornate") || (qty === 160 && unit === "ore");
      if (out.labor_total) return ok(out.labor_total.qty, out.labor_total.unit) ? null : `mese non a 20 giornate nel totale: ${describe(out)}`;
      const t = timed(out);
      return t.length === 1 && ok(t[0].labor_qty, t[0].labor_unit) ? null : `mese non a 20 giornate: ${describe(out)}`;
    },
  },
  {
    name: "giorni e ore insieme: tutto in ore",
    transcript: "Per rifare l'impianto del bagno ci vogliono un giorno e quattro ore.",
    check: (out) => {
      const t = timed(out);
      const q = out.labor_total ? [out.labor_total.qty, out.labor_total.unit] : t.length === 1 ? [t[0].labor_qty, t[0].labor_unit] : null;
      return q && q[0] === 12 && q[1] === "ore" ? null : `atteso 12 ore: ${describe(out)}`;
    },
  },
  {
    name: "lavoro con misura e tempo: una voce sola, misura e tempo insieme",
    transcript: "In camera da letto posa del parquet, venti metri quadri, tre giornate.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      if (!(isDays(v[0]) && v[0].labor_qty === 3)) return `attese 3 giornate di tempo: ${describe(out)}`;
      return v[0].quantity === 20 ? null : `attesi 20 mq di quantità: ${describe(out)}`;
    },
  },
  {
    name: "pezzi e tempo: tutti e due sulla voce",
    transcript: "In sala vanno montati due lampadari, circa tre ore.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      if (!(isHours(v[0]) && v[0].labor_qty === 3)) return `attese 3 ore di tempo: ${describe(out)}`;
      return v[0].quantity === 2 ? null : `attesi 2 pezzi: ${describe(out)}`;
    },
  },
  {
    name: "un tempo per lavoro: niente somma, niente Manodopera",
    transcript: "La porta del bagno da sistemare, un'ora e mezza; la presa della cucina, mezz'ora.",
    check: (out) => {
      if (!noLaborRow(out)) return `Manodopera in più: ${describe(out)}`;
      if (out.labor_total) return `tempi sommati nel totale: ${describe(out)}`;
      const qs = items(out).filter(isHours).map((a) => a.labor_qty).sort();
      return JSON.stringify(qs) === JSON.stringify([0.5, 1.5]) ? null : `attese 1,5 e 0,5 ore: ${describe(out)}`;
    },
  },
  {
    name: "tempo per tutto: nel totale, nessuna voce col tempo",
    transcript: "Rifacciamo il bagno: sanitari, piastrelle e rubinetteria, in tutto quattro giorni.",
    check: (out) => {
      if (!noLaborRow(out)) return `voce Manodopera: ${describe(out)}`;
      if (timed(out).some((a) => a.labor_qty !== null)) return `tempo anche su una voce: ${describe(out)}`;
      const t = out.labor_total;
      return t && t.unit === "giornate" && t.qty === 4 ? null : `atteso totale di 4 giornate: ${describe(out)}`;
    },
  },
  {
    name: "tempo per un lavoro piccolo",
    transcript: "Tre ore per sistemare la tapparella della cucina.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      return isHours(v[0]) && v[0].labor_qty === 3 && !out.labor_total ? null : `attese 3 ore sulla voce: ${describe(out)}`;
    },
  },
  {
    name: "l'esempio dell'elettricista: tempo solo dove detto, stanze giuste",
    transcript: "In cucina devo cambiare due faretti. In sala da pranzo devo cambiare tre prese, ci metterò circa un'ora e mezza.",
    check: (out) => {
      if (!noLaborRow(out) || out.labor_total) return `manodopera fuori posto: ${describe(out)}`;
      const far = items(out).find((a) => /farett/i.test(a.title));
      const pre = items(out).find((a) => /pres/i.test(a.title));
      if (!far || !pre) return `mancano voci: ${describe(out)}`;
      if (far.quantity !== 2 || pre.quantity !== 3) return `quantità sbagliate: ${describe(out)}`;
      if (!/cucina/i.test(far.room ?? "") || !/sala/i.test(pre.room ?? "")) return `stanze sbagliate: ${describe(out)}`;
      if (far.labor_qty !== null) return `tempo inventato sui faretti: ${describe(out)}`;
      return pre.labor_qty === 1.5 && isHours(pre) ? null : `attese 1,5 ore sulle prese: ${describe(out)}`;
    },
  },
  {
    name: "oggetto da comprare: tipo materiale anche se si sostituisce",
    transcript: "Nel bagno degli ospiti va sostituito il lampadario e c'è da rifare la traccia per il nuovo punto luce.",
    check: (out) => {
      const lamp = items(out).find((a) => /lampadar/i.test(a.title));
      const trac = items(out).find((a) => /tracc/i.test(a.title));
      if (!lamp || !trac) return `mancano voci: ${describe(out)}`;
      return lamp.kind === "material" && trac.kind === "work" ? null : `tipi sbagliati: ${describe(out)}`;
    },
  },
  {
    name: "materiale lasciato a parte: sola fornitura",
    transcript: "Al cliente lascio a parte cinque metri di canalina, la monta lui.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      return v[0].supply_only && v[0].labor_qty === null ? null : `non segnata come sola fornitura: ${describe(out)}`;
    },
  },
  {
    name: "pezzi uguali: una voce con quantità",
    transcript: "In camera cambiamo tre prese.",
    check: (out) => {
      const v = items(out);
      return v.length === 1 && v[0].quantity === 3 ? null : `attesa 1 voce da 3: ${describe(out)}`;
    },
  },
  {
    name: "varianti diverse: voci separate",
    transcript: "In cucina una presa schuko e due prese bipasso.",
    check: (out) => {
      const qs = items(out).map((a) => a.quantity).sort();
      return JSON.stringify(qs) === JSON.stringify([1, 2]) ? null : `attese 2 voci (1 e 2): ${describe(out)}`;
    },
  },
  {
    name: "misura senza tempo",
    transcript: "Rasatura delle pareti del corridoio, trenta metri quadri.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      return v[0].quantity === 30 && /^(mq|m2|m²)$/.test(unitOf(v[0])) ? null : `attesi 30 mq: ${describe(out)}`;
    },
  },
  {
    name: "attività che blocca il prezzo",
    transcript: "Il cliente non ha ancora scelto il colore delle pareti, devo mandargli i campioni prima di fare il prezzo della pittura.",
    check: (out) => {
      const task = out.add.find((a) => a.zone === "tasks" && a.blocks_price);
      if (!task || !task.linked_to) return `manca l'attività che blocca il prezzo: ${JSON.stringify(out.add.map((a) => [a.zone, a.title, a.blocks_price, a.linked_to, a.ref]))}`;
      return null;
    },
  },
  {
    name: "misure da moltiplicare: nessun conto, misure nel dettaglio",
    transcript: "In sala c'è da imbiancare un muro lungo quattro metri e mezzo e alto tre.",
    check: (out) => {
      const wall = items(out)[0];
      if (!wall) return `manca la voce: ${describe(out)}`;
      if (wall.quantity !== null) return `conto fatto dall'AI (${wall.quantity}): ${describe(out)}`;
      return /4[,.]5/.test(wall.detail ?? "") && /3/.test(wall.detail ?? "") ? null : `misure non nel dettaglio: ${describe(out)}`;
    },
  },
  {
    name: "cliente e indirizzo non diventano note",
    transcript: "Sono a casa di Massimiliano Iovino in via Garibaldi 8, devo mettere tre prese in cucina.",
    check: (out) => {
      const extra = out.add.filter((a) => a.zone !== "items" && /iovino|garibaldi/i.test(`${a.title} ${a.detail ?? ""}`));
      if (extra.length > 0) return `cliente o indirizzo nelle note: ${describe(out)}`;
      return items(out).some((a) => a.quantity === 3) ? null : `attese le 3 prese: ${describe(out)}`;
    },
  },
  {
    name: "nessun prezzo inventato",
    transcript: "Smontaggio e rimontaggio dei termosifoni del soggiorno, sono quattro.",
    check: (out) => (out.add.some((a) => a.spoken_price !== null) ? "prezzo inventato" : null),
  },
];
