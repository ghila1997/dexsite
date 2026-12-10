/**
 * Le unita' dell'app: una lista chiusa, uguale per righe, listino e AI (DECISIONS 2026-12-10).
 * Si scelgono da un menu, mai scritte a mano. Ore e giornate: nella manodopera i tasti "A ore", "A giornate";
 * nel menu di materiale, spesa e listino (es. noleggio a giornata).
 * "A corpo" non e' un'unita': e' una riga senza quantita' e senza unita'.
 */
export const MEASURE_UNITS = ["mq", "ml", "mc", "pz", "kg", "l"] as const;
export const UNITS = [...MEASURE_UNITS, "ore", "giornate"] as const;
export type Unit = (typeof UNITS)[number];

/**
 * Un vocabolario unico, ma il menu offre per ogni tipo solo le unita' che hanno senso
 * (DECISIONS 2026-12-10): nessuno tinteggia al litro, un materiale non si compra a ore.
 * Nel dubbio un'unita' resta: se manca, la riga non si puo' scrivere. La spesa e' larga
 * (noleggi a giornate, smaltimenti a m³ o kg, ponteggio a m², viaggi a pz).
 */
const WORK_UNITS = ["mq", "ml", "mc", "pz"] as const satisfies readonly Unit[];
const TIME_UNITS = ["ore", "giornate"] as const satisfies readonly Unit[];
const MATERIAL_UNITS = ["mq", "ml", "mc", "pz", "kg", "l"] as const satisfies readonly Unit[];

/**
 * Le unita' del menu per un tipo di voce. `withTime`: anche ore e giornate per la manodopera
 * (nel listino; nelle righe la manodopera a tempo ha i tasti "A ore" e "A giornate").
 */
export function unitsFor(kind: "work" | "labor" | "material" | "expense" | null, withTime = false): readonly Unit[] {
  switch (kind) {
    case "work":
    case "labor":
      return withTime ? [...WORK_UNITS, ...TIME_UNITS] : WORK_UNITS;
    case "material":
      return MATERIAL_UNITS;
    default:
      return UNITS;
  }
}

/**
 * Come si scrive davanti all'artigiano e al cliente: le sigle ufficiali, che non si confondono
 * ("m" non e' "ml" dei millilitri, "L" non sembra un 1). Nel database restano le chiavi (mq, ml...).
 */
export const UNIT_SYMBOL: Record<Unit, string> = {
  mq: "m²",
  ml: "m",
  mc: "m³",
  pz: "pz",
  kg: "kg",
  l: "L",
  ore: "ore",
  giornate: "giornate",
};

/** La sigla da mostrare ("m²"); un'unita' fuori lista resta com'e'; vuoto senza unita'. */
export function unitSymbol(unit: string | null | undefined): string {
  const u = normalizeUnit(unit);
  return u ? UNIT_SYMBOL[u] : (unit ?? "").trim();
}

/** "40 m²", "3 pz", "1 ora", "2 giornate"; null senza quantita'. */
export function quantityLabel(quantity: number | null, unit: string | null | undefined): string | null {
  if (quantity === null) return null;
  const u = normalizeUnit(unit);
  const n = String(quantity).replace(".", ",");
  const word = quantity === 1 && u === "ore" ? "ora" : quantity === 1 && u === "giornate" ? "giornata" : unitSymbol(unit);
  return `${n}${word ? ` ${word}` : ""}`;
}

/** Le parole dette o scritte prima della lista: tutto cio' che si conta e' "pz". */
const ALIASES: Record<string, Unit> = {
  m2: "mq", "m²": "mq", "metri quadri": "mq", "metro quadro": "mq", "metri quadrati": "mq", "metro quadrato": "mq",
  m: "ml", "metri lineari": "ml", "metro lineare": "ml", mt: "ml", metri: "ml", metro: "ml",
  m3: "mc", "m³": "mc", "metri cubi": "mc", "metro cubo": "mc",
  lt: "l", litri: "l", litro: "l",
  chili: "kg", chilo: "kg", chilogrammi: "kg", chilogrammo: "kg",
  pezzi: "pz", pezzo: "pz", n: "pz", "n.": "pz", nr: "pz", cad: "pz", "cad.": "pz",
  sacco: "pz", sacchi: "pz", rotolo: "pz", rotoli: "pz", confezione: "pz", confezioni: "pz", conf: "pz", "conf.": "pz",
  secchio: "pz", secchi: "pz", latta: "pz", latte: "pz", barattolo: "pz", barattoli: "pz",
  punto: "pz", punti: "pz", "punto luce": "pz", "punti luce": "pz", vano: "pz", vani: "pz", viaggio: "pz", viaggi: "pz",
  h: "ore", ora: "ore",
  gg: "giornate", giorno: "giornate", giorni: "giornate", giornata: "giornate",
};

const isUnit = (u: string): u is Unit => (UNITS as readonly string[]).includes(u);

/** L'unita' della lista, da come e' scritta o detta ("Mq", "metri quadri", "sacchi"); null se vuota o sconosciuta. */
export function normalizeUnit(unit: string | null | undefined): Unit | null {
  const u = (unit ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!u) return null;
  if (isUnit(u)) return u;
  return ALIASES[u] ?? null;
}

/** Dopo il prezzo: "/m²", "/pz", "/ora", "/giornata" (come nel PDF); vuoto a corpo. Il prezzo e' sempre per unita'. */
export function perUnit(unit: string | null | undefined): string {
  const u = normalizeUnit(unit);
  if (!u) return "";
  return u === "ore" ? "/ora" : u === "giornate" ? "/giornata" : `/${UNIT_SYMBOL[u]}`;
}

/** L'etichetta del campo prezzo: "€/m²", "€/pz"; "€ a corpo" senza unita'. */
export function priceLabel(unit: string | null | undefined): string {
  const per = perUnit(unit);
  return per ? `€${per}` : "€ a corpo";
}

/**
 * La riga e la voce di listino parlano della stessa unita'? Se una delle due non ne ha, si'.
 * Serve a non prezzare "50 mq" con un prezzo al litro.
 */
export function sameUnit(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = normalizeUnit(a);
  const y = normalizeUnit(b);
  return x === null || y === null || x === y;
}
