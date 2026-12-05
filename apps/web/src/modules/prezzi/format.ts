/**
 * Numero scritto da un utente italiano: "12,50", "3.5", "1.250,50".
 * Vuoto -> null; non valido o negativo -> undefined.
 */
export function parseDecimal(text: string): number | null | undefined {
  let t = text.trim().replace(/\s/g, "");
  if (t === "") return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });

export function formatEuro(n: number): string {
  return euro.format(n);
}

export function formatPct(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}
