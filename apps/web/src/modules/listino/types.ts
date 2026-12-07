import type { ItemKind } from "./kind";

/** Una voce del listino dell'artigiano. */
export type CatalogEntry = {
  id: string;
  name: string;
  kind: ItemKind;
  unit: string | null;
  /** Prezzo di vendita per unita', facoltativo: se c'e' e' fisso, altrimenti si calcola dall'acquisto. */
  price: number | null;
  /** Prezzo d'acquisto per unita' (facoltativo): con il ricarico del preventivo da' il prezzo. */
  materialCost: number | null;
  /** Solo lavorazioni: il materiale compreso nel prezzo, copiato sulle righe abbinate che non ne hanno uno detto. */
  includedMaterial: string | null;
  /** Solo manodopera: "con materiale" acceso, copiato sulle righe abbinate. */
  materialIncluded: boolean;
  /** Altri nomi con cui l'artigiano chiama questa voce. */
  synonyms: string[];
};
