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
const isTime = (a: Add) => /^(ore|ora|h|giornat[ae]|giorn[oi]|gg)$/.test(unitOf(a));
const isDays = (a: Add) => /^(giornat[ae]|giorn[oi]|gg)$/.test(unitOf(a));
const isHours = (a: Add) => /^(ore|ora|h)$/.test(unitOf(a));
const describe = (out: AiOutput) => items(out).map((a) => `${a.title} ${a.quantity ?? "-"} ${a.unit ?? ""}`).join("; ");

export const EVAL_CASES: EvalCase[] = [
  {
    name: "più persone: niente conto sbagliato",
    transcript: "Per tinteggiare il salone servono due giorni in due.",
    check: (out) => {
      const timed = items(out).filter(isTime);
      if (timed.length !== 1) return `attesa 1 voce a tempo: ${describe(out)}`;
      const q = timed[0].quantity;
      return q === null || q === 4 ? null : `quantità ${q} (attesa vuota o 4): ${describe(out)}`;
    },
  },
  {
    name: "settimana: non convertita",
    transcript: "L'imbiancatura delle tre camere la faccio in una settimana.",
    check: (out) => {
      const timed = items(out).filter(isTime);
      if (timed.length !== 1) return `attesa 1 voce a tempo: ${describe(out)}`;
      return timed[0].quantity === null ? null : `settimana convertita in ${timed[0].quantity}: ${describe(out)}`;
    },
  },
  {
    name: "lavoro con misura e tempo: una voce sola",
    transcript: "In camera da letto posa del parquet, venti metri quadri, tre giornate.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      return isDays(v[0]) && v[0].quantity === 3 ? null : `attese 3 giornate: ${describe(out)}`;
    },
  },
  {
    name: "pezzi e tempo: vince il tempo",
    transcript: "In sala vanno montati due lampadari, circa tre ore.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      return isHours(v[0]) && v[0].quantity === 3 ? null : `attese 3 ore: ${describe(out)}`;
    },
  },
  {
    name: "un tempo per lavoro: niente somma, niente Manodopera",
    transcript: "La porta del bagno da sistemare, un'ora e mezza; la presa della cucina, mezz'ora.",
    check: (out) => {
      const v = items(out);
      if (v.some((a) => /manodopera/i.test(a.title))) return `Manodopera in più: ${describe(out)}`;
      const qs = v.filter(isHours).map((a) => a.quantity).sort();
      return JSON.stringify(qs) === JSON.stringify([0.5, 1.5]) ? null : `attese 1,5 e 0,5 ore: ${describe(out)}`;
    },
  },
  {
    // Conta che il tempo sia su UNA sola voce (pagato una volta); il titolo puo' essere "Manodopera" o "Rifacimento bagno".
    name: "tempo per tutto: contato una volta sola",
    transcript: "Rifacciamo il bagno: sanitari, piastrelle e rubinetteria, in tutto quattro giorni.",
    check: (out) => {
      const timed = items(out).filter(isTime);
      if (timed.length !== 1) return `attesa 1 sola voce a tempo: ${describe(out)}`;
      return isDays(timed[0]) && timed[0].quantity === 4 ? null : `attese 4 giornate: ${describe(out)}`;
    },
  },
  {
    name: "tempo per un lavoro piccolo",
    transcript: "Tre ore per sistemare la tapparella della cucina.",
    check: (out) => {
      const v = items(out);
      if (v.length !== 1) return `attesa 1 voce: ${describe(out)}`;
      return isHours(v[0]) && v[0].quantity === 3 ? null : `attese 3 ore: ${describe(out)}`;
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
      if (!task || !task.linked_to) return "manca l'attività che blocca il prezzo";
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
