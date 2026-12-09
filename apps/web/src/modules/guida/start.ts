/** Il riquadro "Per iniziare" in Home: le quattro cose che servono per mandare preventivi veri. */

export type StartFacts = {
  hasInspection: boolean;
  businessName: string | null;
  vatNumber: string | null;
  hourlyRate: number | null;
  dailyRate: number | null;
  hasSentQuote: boolean;
};

export type StartItem = { key: string; title: string; sub: string; done: boolean; href: string | null };

export function startItems(f: StartFacts): StartItem[] {
  return [
    { key: "inspection", title: "Primo sopralluogo registrato", sub: "Dal microfono in basso", done: f.hasInspection, href: null },
    {
      key: "business",
      title: "Dati dell'impresa e logo",
      sub: "Vanno in testa al PDF",
      done: !!f.businessName?.trim() && !!f.vatNumber?.trim(),
      href: "/app/tu/impresa",
    },
    { key: "rates", title: "Tariffe e ricarichi", sub: "Così i prezzi si mettono da soli", done: f.hourlyRate != null || f.dailyRate != null, href: "/app/tu/tariffe" },
    { key: "sent", title: "Primo preventivo inviato", sub: "Su WhatsApp o per email", done: f.hasSentQuote, href: null },
  ];
}

/** Si vede a guida finita, finche' l'artigiano non lo chiude e finche' resta qualcosa da fare. */
export function showStart(guideFinished: boolean, hidden: boolean, items: StartItem[]): boolean {
  return guideFinished && !hidden && items.some((i) => !i.done);
}
