/**
 * Guida al primo accesso: l'artigiano fa davvero il suo primo preventivo, un tocco per passo.
 * Ogni passo accende un tasto vero dell'app (attributo `data-guide`); toccandolo si fa la cosa e si va avanti.
 */

export const GUIDE_STEPS = ["welcome", "record", "stop", "item", "save", "preview", "done", "finished"] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];

export function toGuideStep(v: unknown): GuideStep {
  return (GUIDE_STEPS as readonly unknown[]).includes(v) ? (v as GuideStep) : "finished";
}

/** I passi con un tasto da toccare, in ordine (numerati "Passo 1 di 5"). */
export const TAP_STEPS = ["record", "stop", "item", "save", "preview"] as const;
export type TapStep = (typeof TAP_STEPS)[number];

/** Dopo il tocco sul tasto acceso del passo. */
export function nextStep(step: TapStep): GuideStep {
  const i = TAP_STEPS.indexOf(step);
  return i < TAP_STEPS.length - 1 ? TAP_STEPS[i + 1] : "done";
}

export type Hint = { title: string; text: string };

/** Accesi senza far andare avanti: riprova, cliente e indirizzo in arrivo, prezzo prima di Salva. */
export type AsideStep = "again" | "context" | "price";
type Lit = TapStep | AsideStep;

export const HINTS: Record<Lit | "processing" | "noMic" | "saveOnly", Hint> = {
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
  item: { title: "Ecco i lavori che hai detto, divisi in voci", text: "Tocca una voce: si apre il suo pannello, dove la correggi e metti il prezzo." },
  price: { title: "Scrivi il prezzo", text: "Il conto lo fa l'app. Quando hai finito tocca Avanti." },
  save: {
    title: "Ricordalo nel listino e tocca Salva",
    text: "Spunta «Ricorda nel listino» qui sopra: la prossima volta che dici questo lavoro il prezzo c'è già.",
  },
  saveOnly: { title: "Tocca Salva", text: "La voce è aggiornata e il totale si ricalcola da solo." },
  preview: { title: "Tocca Anteprima", text: "Vedi il preventivo in PDF come lo riceverà il cliente. Da Invia lo mandi su WhatsApp o per email." },
  noMic: {
    title: "Serve il microfono",
    text: "Se il telefono lo chiede, tocca Consenti. Se l'hai negato: su iPhone Impostazioni › Safari › Microfono; su Android tocca il lucchetto accanto all'indirizzo › Autorizzazioni.",
  },
};

export type View =
  | { kind: "tap"; step: Lit; hint: Hint; selector: string; top?: boolean; below?: boolean }
  | { kind: "info"; hint: Hint; number: number }
  | null;

const sel = (s: Lit) => `[data-guide="${s}"]`;

/**
 * Cosa c'e' sullo schermo, letto dagli attributi `data-guide`. `inView`: il tasto si vede senza scorrere;
 * `notesIdle`: vocali elaborati senza voci, e non solo quelli di prima del "riprova".
 */
export type Screen = {
  has: (selector: string) => boolean;
  inView?: (selector: string) => boolean;
  onInspection: boolean;
  micError: boolean;
  notesIdle: boolean;
};

/**
 * Cosa mostrare adesso, dato il passo salvato e quello che c'e' sullo schermo (`has` dice se un tasto esiste).
 * Se il tasto del passo non c'e', si ripiega su quello che lo precede (es. pannello della voce chiuso senza Salva:
 * si torna ad accendere le voci), senza cambiare il passo salvato.
 */
export function viewOf(step: GuideStep, { has, inView = has, onInspection, micError, notesIdle }: Screen): View {
  // Mentre registra il fumetto sta in alto: sotto c'e' il riquadro con il tempo che scorre, deve restare visibile.
  const tap = (s: Lit): View => ({ kind: "tap", step: s, hint: HINTS[s], selector: sel(s), ...(s === "stop" ? { top: true } : {}) });
  switch (step) {
    case "record":
      return has(sel("record")) ? tap("record") : null;
    case "stop":
      if (has(sel("stop"))) return tap("stop");
      if (micError) return { kind: "info", hint: HINTS.noMic, number: 1 };
      return has(sel("record")) ? tap("record") : null;
    case "item":
      if (has(sel("item"))) return tap("item");
      if (!onInspection) return null;
      // Si sta riregistrando dalla scheda: si accende Fine (senza andare avanti).
      if (has(sel("stop"))) return tap("stop");
      // Vocali elaborati ma nessuna voce (detto poco o niente di lavori): si riprova dal microfono della scheda.
      if (notesIdle && has(sel("again"))) return tap("again");
      // Mentre legge il vocale si accende il riquadro dove arrivano cliente e indirizzo.
      if (has(sel("context"))) return tap("context");
      return { kind: "info", hint: HINTS.processing, number: 3 };
    case "save":
      // Salva e' in fondo al pannello: prima il prezzo, poi la guida porta su Salva.
      if (has(sel("save")) && !inView(sel("save")) && has(sel("price"))) return tap("price");
      // Il fumetto sotto Salva, per lasciare vedere «Ricorda nel listino» che sta sopra.
      if (has(sel("save"))) return { kind: "tap", step: "save", selector: sel("save"), below: true, hint: has(`[data-guide="catalog"]`) ? HINTS.save : HINTS.saveOnly };
      return has(sel("item")) ? tap("item") : null;
    case "preview":
      return has(sel("preview")) ? tap("preview") : null;
    default:
      return null;
  }
}

/** Numero del passo nel fumetto ("Passo 3 di 5"). */
const ASIDE_NUMBER: Record<AsideStep, number> = { again: 2, context: 3, price: 4 };
export const stepNumber = (s: Lit) => ((TAP_STEPS as readonly string[]).includes(s) ? TAP_STEPS.indexOf(s as TapStep) + 1 : ASIDE_NUMBER[s as AsideStep]);

/** Il passo da cui un tocco fa andare avanti: solo quando si mostra proprio il passo salvato. */
export function advancesOn(step: GuideStep, view: View): TapStep | null {
  return view?.kind === "tap" && view.step === step ? step : null;
}
