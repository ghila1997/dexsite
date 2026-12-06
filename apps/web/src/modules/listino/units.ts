/** Unita' scritte in modi diversi ma uguali: "mq", "m2", "metri quadri"... Unico elenco dell'app (anche per ore e giornate). */
const ALIASES: Record<string, string> = {
  m2: "mq", "m²": "mq", "metri quadri": "mq", "metro quadro": "mq", "metri quadrati": "mq",
  m: "ml", "metri lineari": "ml", "metro lineare": "ml", mt: "ml", metri: "ml",
  lt: "l", litri: "l", litro: "l",
  pezzi: "pz", pezzo: "pz", n: "pz", "n.": "pz", cad: "pz", "cad.": "pz",
  h: "ore", ora: "ore",
  gg: "giornate", giorno: "giornate", giorni: "giornate", giornata: "giornate",
  chili: "kg", chilo: "kg",
};

export function normalizeUnit(unit: string | null | undefined): string | null {
  const u = (unit ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!u) return null;
  return ALIASES[u] ?? u;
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
