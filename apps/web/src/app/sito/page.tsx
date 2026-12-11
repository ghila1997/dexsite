import type { Metadata } from "next";
import { SITE_URL } from "@/modules/sito/links";
import { SitePage } from "@/modules/sito/site-page";

const DESCRIPTION =
  "Durante il sopralluogo mandi un vocale: Dexsite lo divide in righe con i tuoi prezzi e prepara il PDF del preventivo da mandare al cliente.";

export const metadata: Metadata = {
  title: "Dexsite · Parli in cantiere. Il preventivo è già scritto.",
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "it_IT",
    url: "/",
    siteName: "Dexsite",
    title: "Parli in cantiere. Il preventivo è già scritto.",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

/** dexsite.it: il proxy mostra questa pagina sull'indirizzo "/" del dominio del sito. */
export default function Page() {
  return <SitePage />;
}
