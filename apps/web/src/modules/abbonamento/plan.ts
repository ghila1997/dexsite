/** Testi e formati condivisi dalle pagine dell'abbonamento. */

export const INCLUDED = ["Vocali letti dall'AI, senza limiti", "Preventivi in PDF da inviare al cliente", "Listino, attività e statistiche"] as const;

export const euro = (n: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n);

/** Importo esatto, sempre con i centesimi (pagamenti e fatture): 35,00 €. */
export const euroCents = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** Regime forfettario: niente IVA sui prezzi. La frase va sotto i prezzi prima di pagare. */
export const VAT_NOTE = "Prezzi senza IVA: operazione in regime forfettario.";

/** Quanto costa al mese l'annuale, arrotondato al centesimo (350 € -> 29,17 €). */
export const perMonth = (year: number) => Math.round((year / 12) * 100) / 100;
