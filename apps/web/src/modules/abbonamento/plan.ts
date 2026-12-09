/** Testi e formati condivisi dalle pagine dell'abbonamento. */

export const INCLUDED = ["Vocali letti dall'AI, senza limiti", "Preventivi in PDF da inviare al cliente", "Listino, attività e statistiche"] as const;

export const euro = (n: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n);

/** Quanto costa al mese l'annuale, arrotondato al centesimo (350 € -> 29,17 €). */
export const perMonth = (year: number) => Math.round((year / 12) * 100) / 100;
