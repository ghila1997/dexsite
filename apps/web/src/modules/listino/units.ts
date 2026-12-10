/**
 * Le unita' dell'app: una lista chiusa, uguale per righe, listino e AI (DECISIONS 2026-12-10).
 * Si scelgono da un menu, mai scritte a mano. Ore e giornate sono della manodopera a tempo (tasti "A ore", "A giornate").
 * "A corpo" non e' un'unita': e' una riga senza quantita' e senza unita'.
 */
export const MEASURE_UNITS = ["mq", "ml", "mc", "pz", "kg", "l"] as const;
export const UNITS = [...MEASURE_UNITS, "ore", "giornate"] as const;
export type Unit = (typeof UNITS)[number];

/** Nel menu, accanto alla sigla. */
export const UNIT_NAME: Record<Unit, string> = {
  mq: "metri quadri",
  ml: "metri lineari",
  mc: "metri cubi",
  pz: "pezzi",
  kg: "chili",
  l: "litri",
  ore: "ore",
  giornate: "giornate",
};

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

/** Dopo il prezzo: "/mq", "/pz", "/ora", "/giorno"; vuoto a corpo. Il prezzo e' sempre per unita'. */
export function perUnit(unit: string | null | undefined): string {
  const u = normalizeUnit(unit);
  if (!u) return "";
  return u === "ore" ? "/ora" : u === "giornate" ? "/giorno" : `/${u}`;
}

/** L'etichetta del campo prezzo: "€/mq", "€/pz"; "€ a corpo" senza unita'. */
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
