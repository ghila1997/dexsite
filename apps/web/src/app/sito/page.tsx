import type { Metadata } from "next";
import { SITE_URL } from "@/modules/sito/links";
import { OFFER_TEXT } from "@/modules/sito/offer";
import { FAQ, SitePage } from "@/modules/sito/site-page";
import { jsonLdScript, siteJsonLd } from "@/modules/sito/structured-data";

/** Per Google e le anteprime: chi e', cosa fa, per chi, l'invito. Parole che gli artigiani cercano davvero (notes/sito-seo.md). */
const DESCRIPTION =
  `Un vocale durante il sopralluogo e Dexsite prepara il preventivo con i tuoi prezzi, in PDF pronto da inviare. Per imbianchini e ristrutturatori. ${OFFER_TEXT.meta}`;

export const metadata: Metadata = {
  title: "Dexsite · L'app per i preventivi in cantiere, a voce",
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "it_IT",
    url: "/",
    siteName: "Dexsite",
    title: "Un vocale in cantiere. Il preventivo è pronto.",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

/** dexsite.it: il proxy mostra questa pagina sull'indirizzo "/" del dominio del sito. */
export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(siteJsonLd(DESCRIPTION, FAQ)) }} />
      <SitePage />
    </>
  );
}
