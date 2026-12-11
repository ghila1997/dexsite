import { OFFER, PRICING } from "./links";

/**
 * Le frasi della pagina che dipendono da cosa si offre oggi:
 * - "prova": versione di prova, gratis per tutti, niente abbonamenti (abbonamento spento nell'app, BILLING_ENABLED assente);
 * - "abbonamento": prova di PRICING.trialDays giorni, poi abbonamento mensile o annuale, fattura, disdetta dall'app.
 * Si cambia OFFER in links.ts nello stesso passaggio in cui si accendono gli abbonamenti (tappa 11).
 */
export type Offer = "prova" | "abbonamento";

export type OfferCopy = {
  cta: string;
  fine: string;
  /** Meta descrizione: la frase finale, dopo cosa fa e per chi. */
  meta: string;
  priceName: string;
  priceBig: { strong: string; span: string };
  /** Frase sotto il prezzo: la parte in grassetto a parte, per non scrivere HTML nei testi. */
  priceAlt: { before: string; bold: string; after: string };
  priceList: string[];
  faq: { q: string; a: string };
};

export const OFFER_COPY: Record<Offer, OfferCopy> = {
  prova: {
    cta: "Prova gratis",
    fine: "Gratis durante la prova. Senza carta, senza impegno.",
    meta: "Gratis durante la prova.",
    priceName: "Versione di prova, tutto incluso",
    priceBig: { strong: "Gratis", span: "durante la prova" },
    priceAlt: {
      before: "Quando arriveranno gli abbonamenti ",
      bold: "ti avvisiamo almeno due settimane prima",
      after: ": decidi tu se continuare.",
    },
    priceList: [
      "Senza carta, niente da pagare",
      "Vocali, righe, attività, foto e PDF",
      "Problemi e idee li scrivi dall'app, ti rispondiamo noi",
      "Nessun impegno: smetti quando vuoi",
    ],
    faq: {
      q: "Quanto costa?",
      a: "Adesso niente: Dexsite è in versione di prova, gratis e senza carta. Quando arriveranno gli abbonamenti ti avvisiamo con almeno due settimane di anticipo, e decidi tu se continuare.",
    },
  },
  abbonamento: {
    cta: `Prova gratis ${PRICING.trialDays} giorni`,
    fine: "Senza carta, senza impegno. Disdici quando vuoi.",
    meta: `${PRICING.trialDays} giorni gratis.`,
    priceName: "Prova gratuita, tutto incluso",
    priceBig: { strong: String(PRICING.trialDays), span: "giorni gratis" },
    priceAlt: {
      before: "Poi ",
      bold: "un abbonamento unico",
      after: ", mensile o annuale: lo scegli tu dall'app, solo se ti è servito.",
    },
    priceList: [
      "Senza carta per iniziare",
      "Vocali, righe, attività, foto e PDF",
      "Fattura a ogni pagamento",
      "Disdici quando vuoi, dall'app",
    ],
    faq: {
      q: "Come si disdice?",
      a: "Da Impostazioni › Abbonamento, in due tocchi. Resti attivo fino alla fine del periodo pagato e i tuoi dati non spariscono.",
    },
  },
};

/** Le frasi di oggi. */
export const OFFER_TEXT: OfferCopy = OFFER_COPY[OFFER];
