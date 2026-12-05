/** Una voce del listino dell'artigiano. */
export type CatalogEntry = {
  id: string;
  name: string;
  unit: string | null;
  /** Prezzo di vendita per unita'. */
  price: number;
  /** Costo del materiale per unita' (facoltativo). */
  materialCost: number | null;
  /** Ore di lavoro per unita' (facoltative). */
  laborHours: number | null;
};
