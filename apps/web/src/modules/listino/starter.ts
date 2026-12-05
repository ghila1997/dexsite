import { normalizeName } from "./synonyms";

/** Voce di partenza: senza prezzo, lo mette l'artigiano. */
export type StarterEntry = { name: string; unit: string; synonyms: string[] };
export type StarterTrade = { id: string; label: string; entries: StarterEntry[] };

/**
 * Elenchi tipo per partire senza listino vuoto. Sono un punto di partenza da rivedere,
 * scritti da conoscenze generali: si aggiunge un mestiere solo quando qualcuno del mestiere lo ha controllato.
 */
export const STARTER_TRADES: StarterTrade[] = [
  {
    id: "elettricista",
    label: "Elettricista",
    entries: [
      { name: "Punto luce semplice", unit: "pz", synonyms: ["punto luce"] },
      { name: "Punto luce deviato", unit: "pz", synonyms: ["luce deviata"] },
      { name: "Punto luce invertito", unit: "pz", synonyms: [] },
      { name: "Presa schuko", unit: "pz", synonyms: ["presa tedesca", "schuko"] },
      { name: "Presa bipasso", unit: "pz", synonyms: ["bipasso", "presa 10/16"] },
      { name: "Punto presa", unit: "pz", synonyms: ["presa"] },
      { name: "Interruttore", unit: "pz", synonyms: [] },
      { name: "Deviatore", unit: "pz", synonyms: [] },
      { name: "Invertitore", unit: "pz", synonyms: [] },
      { name: "Pulsante", unit: "pz", synonyms: [] },
      { name: "Faretto a incasso", unit: "pz", synonyms: ["faretto", "spot"] },
      { name: "Plafoniera", unit: "pz", synonyms: [] },
      { name: "Punto TV/SAT", unit: "pz", synonyms: ["presa tv", "presa antenna"] },
      { name: "Punto rete dati", unit: "pz", synonyms: ["presa rete", "rj45"] },
      { name: "Quadro elettrico", unit: "pz", synonyms: ["quadro"] },
      { name: "Interruttore differenziale", unit: "pz", synonyms: ["salvavita", "differenziale"] },
      { name: "Interruttore magnetotermico", unit: "pz", synonyms: ["magnetotermico"] },
      { name: "Linea dedicata", unit: "pz", synonyms: [] },
      { name: "Scatola di derivazione", unit: "pz", synonyms: ["scatola"] },
      { name: "Videocitofono", unit: "pz", synonyms: [] },
      { name: "Citofono", unit: "pz", synonyms: [] },
      { name: "Impianto di terra", unit: "a corpo", synonyms: ["messa a terra"] },
      { name: "Tracce e ripristino", unit: "ml", synonyms: ["tracce"] },
      { name: "Dichiarazione di conformità", unit: "a corpo", synonyms: ["dico", "certificazione"] },
      { name: "Manodopera", unit: "ore", synonyms: ["ore di lavoro"] },
    ],
  },
  {
    id: "imbianchino",
    label: "Imbianchino",
    entries: [
      { name: "Tinteggiatura pareti", unit: "mq", synonyms: ["imbiancatura pareti", "pittura pareti"] },
      { name: "Tinteggiatura soffitto", unit: "mq", synonyms: ["imbiancatura soffitto", "pittura soffitto"] },
      { name: "Pittura lavabile", unit: "mq", synonyms: ["lavabile"] },
      { name: "Pittura antimuffa", unit: "mq", synonyms: ["antimuffa"] },
      { name: "Fissativo", unit: "mq", synonyms: ["isolante"] },
      { name: "Rasatura", unit: "mq", synonyms: ["rasare"] },
      { name: "Stuccatura crepe", unit: "ml", synonyms: ["stuccatura", "crepe"] },
      { name: "Carteggiatura", unit: "mq", synonyms: [] },
      { name: "Smaltatura porte", unit: "pz", synonyms: ["verniciatura porte"] },
      { name: "Smaltatura termosifoni", unit: "pz", synonyms: ["verniciatura termosifoni"] },
      { name: "Verniciatura ringhiera", unit: "ml", synonyms: ["ringhiera"] },
      { name: "Carta da parati", unit: "mq", synonyms: [] },
      { name: "Protezione e copertura", unit: "a corpo", synonyms: ["copertura mobili"] },
      { name: "Pulizia finale", unit: "a corpo", synonyms: [] },
      { name: "Trabattello", unit: "a corpo", synonyms: ["ponteggio"] },
      { name: "Manodopera", unit: "ore", synonyms: ["ore di lavoro"] },
    ],
  },
];

/** Voci dell'elenco tipo che non sono gia' nel listino (stesso nome, maiuscole e spazi a parte). */
export function starterEntriesFor(tradeId: string, existingNames: string[]): StarterEntry[] {
  const trade = STARTER_TRADES.find((t) => t.id === tradeId);
  if (!trade) return [];
  const existing = new Set(existingNames.map(normalizeName));
  return trade.entries.filter((e) => !existing.has(normalizeName(e.name)));
}
