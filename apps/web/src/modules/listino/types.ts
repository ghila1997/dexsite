/** Una voce del listino dell'artigiano. */
export type CatalogEntry = {
  id: string;
  name: string;
  unit: string | null;
  /** Prezzo di vendita per unita' (null = da prezzare, es. voce dell'elenco tipo). */
  price: number | null;
  /** Costo del materiale per unita' (facoltativo). */
  materialCost: number | null;
  /** Ore di lavoro per unita' (facoltative). */
  laborHours: number | null;
  /** Altri nomi con cui l'artigiano chiama questa voce. */
  synonyms: string[];
};
