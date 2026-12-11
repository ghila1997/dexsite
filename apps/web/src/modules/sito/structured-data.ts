import { CONTACT_EMAIL, SITE_URL, STORE_LINKS } from "./links";

type Faq = readonly { q: string; a: string }[];

/**
 * I dati per i motori di ricerca (schema.org, JSON-LD): chi siamo, cos'e' l'app, le domande della pagina.
 * Le domande arrivano dalla pagina stessa, cosi' quello che legge Google e' sempre quello che legge la persona.
 * Niente prezzi e niente valutazioni: la pagina non li mostra e Google li vuole uguali a quelli visibili.
 */
export function siteJsonLd(description: string, faq: Faq) {
  const org = `${SITE_URL}/#impresa`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": org,
        name: "Dexsite",
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/icon`,
        email: CONTACT_EMAIL,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#sito`,
        url: `${SITE_URL}/`,
        name: "Dexsite",
        inLanguage: "it-IT",
        publisher: { "@id": org },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#app`,
        name: "Dexsite",
        description,
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Preventivi per l'edilizia",
        operatingSystem: "iOS, Android, Web",
        inLanguage: "it-IT",
        url: `${SITE_URL}/`,
        installUrl: [STORE_LINKS.appStore, STORE_LINKS.googlePlay],
        audience: {
          "@type": "BusinessAudience",
          audienceType: "Artigiani e imprese edili: imbianchini, ristrutturatori, cartongessisti, piastrellisti",
        },
        featureList: [
          "Preventivo dal vocale registrato durante il sopralluogo",
          "Trascrizione in italiano e righe con i prezzi del proprio listino",
          "PDF del preventivo con il proprio logo, da inviare su WhatsApp o per email",
          "Attività e promemoria con la data",
          "Foto del sopralluogo",
          "Funziona anche senza campo",
        ],
        publisher: { "@id": org },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#domande`,
        inLanguage: "it-IT",
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

/** Il JSON dentro <script>: "<" scritto come <, cosi' nessun testo puo' chiudere il tag. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
