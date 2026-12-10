/**
 * Guida al primo accesso: l'artigiano fa davvero il suo primo preventivo, un tocco per passo.
 * Ogni passo accende un tasto vero dell'app (attributo `data-guide`); toccandolo si fa la cosa e si va avanti.
 */

export const GUIDE_STEPS = ["welcome", "record", "stop", "item", "save", "more", "preview", "send", "done", "finished"] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];

export function toGuideStep(v: unknown): GuideStep {
  return (GUIDE_STEPS as readonly unknown[]).includes(v) ? (v as GuideStep) : "finished";
}

/** I passi con un tasto da toccare, in ordine. */
export const TAP_STEPS = ["record", "stop", "item", "save", "more", "preview", "send"] as const;
export type TapStep = (typeof TAP_STEPS)[number];

/** Dopo il tocco sul tasto acceso del passo. */
export function nextStep(step: TapStep): GuideStep {
  const i = TAP_STEPS.indexOf(step);
  return i < TAP_STEPS.length - 1 ? TAP_STEPS[i + 1] : "done";
}

export type Hint = { title: string; text: string };

/**
 * Accesi senza far andare avanti (il passo salvato resta): riprova, lettura del vocale, cliente e luogo dei lavori
 * (finiscono quando il riquadro "Da completare" non li chiede piu'), prezzo prima di Salva, Invia prima di Condividi.
 */
export type AsideStep = "again" | "context" | "client" | "newClient" | "clientSave" | "place" | "addressSave" | "price" | "sendOpen";
type Lit = TapStep | AsideStep;

export const HINTS: Record<Lit | "processing" | "noMic" | "saveOnly" | "clientNew" | "clientKnown" | "placeSpoken" | "download" | "sendWait" | "sendStop", Hint> = {
  record: { title: "Tocca qui e racconta un lavoro", text: "Come lo spiegheresti a un collega: cliente, via, cosa c'è da fare e le misure." },
  stop: {
    title: "Sto registrando: parla adesso",
    text: "Per esempio: «Sopralluogo da Mario Rossi, via Roma 5. Tinteggiare il soggiorno, 40 metri quadri, due mani. Cambiare due prese in cucina.» Quando hai finito, tocca Fine.",
  },
  again: {
    title: "Non ho trovato lavori da preventivare",
    text: "Tocca il microfono e riprova: di' cosa c'è da fare, dove e le misure, per esempio «tinteggiare il soggiorno, 40 metri quadri».",
  },
  processing: { title: "Sto ascoltando il vocale", text: "Ci vogliono pochi secondi. Il passo dopo arriva da solo." },
  context: {
    title: "Sto ascoltando il vocale",
    text: "Qui compaiono il cliente e l'indirizzo che hai detto, sotto i lavori divisi in voci. Ci vogliono pochi secondi: il passo dopo arriva da solo.",
  },
  client: { title: "Scegli il cliente", text: "Tocca Scegli: se è un cliente nuovo, in fondo c'è Nuovo cliente." },
  newClient: { title: "Tocca Nuovo cliente", text: "Oppure scegline uno che hai già salvato." },
  clientSave: { title: "Scrivi il cliente e salva", text: "Bastano nome e indirizzo: telefono, email e P.IVA li aggiungi quando vuoi." },
  place: {
    title: "Dove sono i lavori?",
    text: "Se sei sul posto tocca Sono qui e l'indirizzo lo trova il telefono; se no tocca Scrivi e inseriscilo a mano.",
  },
  addressSave: { title: "Controlla l'indirizzo e tocca Salva", text: "Via e numero finiscono nel preventivo; dal sopralluogo lo apri sulla mappa." },
  item: { title: "Ecco i lavori che hai detto, divisi in voci", text: "Tocca una voce: si apre il suo pannello, dove la correggi e metti il prezzo." },
  price: { title: "Scrivi il prezzo", text: "Il conto lo fa l'app. Quando hai finito tocca Avanti." },
  save: {
    title: "Ricordalo nel listino e tocca Salva",
    text: "Spunta «Ricorda nel listino» in alto, sotto il nome: la prossima volta che dici questo lavoro il prezzo c'è già.",
  },
  clientNew: { title: "Crea il cliente", text: "L'ho sentito nel vocale: tocca Crea, nome e indirizzo sono già scritti." },
  clientKnown: { title: "Conferma il cliente", text: "L'ho riconosciuto dal vocale: tocca Conferma. Se non è lui, tocca il nome e scegline un altro." },
  placeSpoken: { title: "Il luogo dei lavori", text: "È quello che hai detto: tocca Conferma, o toccalo per correggerlo." },
  saveOnly: { title: "Tocca Salva", text: "La voce è aggiornata e il totale si ricalcola da solo." },
  more: {
    title: "Altro da aggiungere? Registra un altro vocale",
    text: "Le voci nuove si aggiungono a queste, anche tra qualche giorno quando riapri il sopralluogo. Se per ora hai finito, tocca Avanti.",
  },
  preview: { title: "Tocca Anteprima", text: "Vedi il preventivo in PDF come lo riceverà il cliente. Poi torna qui." },
  sendOpen: { title: "Tocca Invia", text: "Da qui il preventivo parte per il cliente. Prima controlli l'oggetto e come vede i prezzi." },
  send: {
    title: "Tocca Condividi e scegli l'app",
    text: "WhatsApp, email o un'altra app: si apre il menu del telefono con il PDF già allegato. Per provare, mandalo a te stesso.",
  },
  download: { title: "Tocca Scarica PDF", text: "Poi allegalo a un'email o a WhatsApp. Per provare, mandalo a te stesso." },
  sendWait: { title: "Preparo il PDF", text: "Pochi secondi, poi tocca Condividi." },
  sendStop: { title: "Prima di inviare", text: "Leggi cosa chiede il pannello e sistemalo, poi torna su Invia." },
  noMic: {
    title: "Serve il microfono",
    text: "Se il telefono lo chiede, tocca Consenti. Se l'hai negato: su iPhone Impostazioni › Safari › Microfono; su Android tocca il lucchetto accanto all'indirizzo › Autorizzazioni.",
  },
};

export type View =
  | { kind: "tap"; step: Lit; hint: Hint; selector: string; top?: boolean; below?: boolean; light?: boolean }
  | { kind: "info"; hint: Hint; number: number }
  | null;

const SELECTORS: Partial<Record<Lit, string>> = {
  newClient: '[data-guide="new-client"]',
  clientSave: '[data-guide="client-save"]',
  addressSave: '[data-guide="address"] [type="submit"]',
  sendOpen: '[data-guide="send"]',
  send: '[data-guide="share"]',
};
const sel = (s: Lit) => SELECTORS[s] ?? `[data-guide="${s}"]`;
const kindIs = (s: Lit, kind: string) => `${sel(s)}[data-kind="${kind}"]`;

/**
 * Cosa c'e' sullo schermo, letto dagli attributi `data-guide`. `priceDone`: toccato Avanti sul prezzo;
 * `notesIdle`: vocali elaborati senza voci, e non solo quelli di prima del "riprova".
 */
export type Screen = {
  has: (selector: string) => boolean;
  /** Toccato Avanti nel fumetto del prezzo (finche' il pannello resta aperto). */
  priceDone?: boolean;
  onInspection: boolean;
  micError: boolean;
  notesIdle: boolean;
};

/**
 * Cosa mostrare adesso, dato il passo salvato e quello che c'e' sullo schermo (`has` dice se un tasto esiste).
 * Se il tasto del passo non c'e', si ripiega su quello che lo precede (es. pannello della voce chiuso senza Salva:
 * si torna ad accendere le voci), senza cambiare il passo salvato.
 */
export function viewOf(step: GuideStep, { has, priceDone = false, onInspection, micError, notesIdle }: Screen): View {
  // Mentre registra il fumetto sta in alto: sotto c'e' il riquadro con il tempo che scorre, deve restare visibile.
  const tap = (s: Lit): View => ({ kind: "tap", step: s, hint: HINTS[s], selector: sel(s), ...(s === "stop" ? { top: true } : {}) });
  switch (step) {
    case "record":
      return has(sel("record")) ? tap("record") : null;
    case "stop":
      if (has(sel("stop"))) return tap("stop");
      if (micError) return { kind: "info", hint: HINTS.noMic, number: 1 };
      return has(sel("record")) ? tap("record") : null;
    case "item": {
      // Pagina "Nuovo cliente" aperta dalla guida (cliente da assegnare al sopralluogo).
      // Senza scurire: i campi del cliente vanno scritti.
      if (has(sel("clientSave"))) return { ...tap("clientSave"), light: true } as View;
      if (!onInspection) return null;
      // Si sta riregistrando dalla scheda: si accende Fine (senza andare avanti).
      if (has(sel("stop"))) return tap("stop");
      // Prima cliente e luogo dei lavori, finche' il riquadro "Da completare" li chiede; i pannelli aperti per primi.
      if (has(sel("newClient"))) return tap("newClient");
      // Fumetto in alto: il pannello dell'indirizzo e' basso, sopra Salva c'e' il campo da scrivere.
      if (has(sel("addressSave"))) return { ...tap("addressSave"), top: true } as View;
      if (has(sel("client"))) {
        const hint = has(kindIs("client", "new")) ? HINTS.clientNew : has(kindIs("client", "known")) ? HINTS.clientKnown : HINTS.client;
        return { kind: "tap", step: "client", selector: sel("client"), hint };
      }
      if (has(sel("place"))) return { kind: "tap", step: "place", selector: sel("place"), hint: has(kindIs("place", "spoken")) ? HINTS.placeSpoken : HINTS.place };
      if (has(sel("item"))) return tap("item");
      // Vocali elaborati ma nessuna voce (detto poco o niente di lavori): si riprova dal microfono della scheda.
      if (notesIdle && has(sel("again"))) return tap("again");
      // Mentre legge il vocale si accende il riquadro dove arrivano cliente e indirizzo.
      if (has(sel("context"))) return tap("context");
      return { kind: "info", hint: HINTS.processing, number: 3 };
    }
    case "save":
      // Prima il prezzo, con Avanti nel fumetto; poi Salva, che sta sempre in fondo al pannello.
      if (has(sel("save")) && !priceDone && has(sel("price"))) return tap("price");
      // Salva sta in fondo: il fumetto sopra; «Ricorda nel listino» e' sotto il nome, in alto, e resta in vista.
      if (has(sel("save"))) return { kind: "tap", step: "save", selector: sel("save"), hint: has(`[data-guide="catalog"]`) ? HINTS.save : HINTS.saveOnly };
      return has(sel("item")) ? tap("item") : null;
    case "more":
      if (!onInspection) return null;
      if (has(sel("stop"))) return tap("stop");
      // Il microfono della scheda, con Avanti nel fumetto: registrare un altro vocale e' facoltativo.
      return has(sel("again")) ? tap("more") : null;
    case "preview":
      // Registra un altro vocale (dal passo prima): si accende Fine, senza andare avanti.
      if (has(sel("stop"))) return tap("stop");
      return has(sel("preview")) ? tap("preview") : null;
    case "send":
      if (has(sel("stop"))) return tap("stop");
      // Nel pannello di Invia: Condividi (o Scarica PDF dove il telefono non condivide file) fa andare avanti.
      if (has(sel("send"))) return { ...tap("send"), ...(has(kindIs("send", "download")) ? { hint: HINTS.download } : {}) } as View;
      // Il pannello chiede qualcosa (costi mancanti, abbonamento, PDF non riuscito) o sta preparando il PDF.
      if (has(`[data-guide="send-stop"]`)) return { kind: "info", hint: HINTS.sendStop, number: 9 };
      if (has(`[data-guide="send-sheet"]`)) return { kind: "info", hint: HINTS.sendWait, number: 9 };
      return has(sel("sendOpen")) ? tap("sendOpen") : null;
    default:
      return null;
  }
}

/** Numero nel fumetto, su 9: registra, Fine, cliente, luogo, voce, Salva, altri vocali, Anteprima, Invia. */
export const STEP_COUNT = 9;
const NUMBER: Record<Lit, number> = {
  record: 1,
  stop: 2,
  again: 2,
  context: 3,
  client: 3,
  newClient: 3,
  clientSave: 3,
  place: 4,
  addressSave: 4,
  item: 5,
  price: 6,
  save: 6,
  more: 7,
  preview: 8,
  sendOpen: 9,
  send: 9,
};
export const stepNumber = (s: Lit) => NUMBER[s];

/** Il passo da cui un tocco fa andare avanti: solo quando si mostra proprio il passo salvato. */
export function advancesOn(step: GuideStep, view: View): TapStep | null {
  return view?.kind === "tap" && view.step === step ? step : null;
}
