import type { FeedbackKind } from "./feedback";

export type FeedbackOpen = {
  kind: FeedbackKind;
  /** Da dove si apre: finisce nel contesto della segnalazione. */
  from: "settings" | "error" | "screenshot" | "rating";
  /** Titolo diverso da quello del tipo (es. dopo il pollice giu'). */
  title?: string;
  /** Codice dell'errore del server, da una pagina rotta. */
  digest?: string;
  /** Immagine gia' pronta (screenshot nativo). */
  screenshot?: Blob;
};

export const FEEDBACK_EVENT = "dexsite:feedback";

/** Apre il modulo dei pareri sopra la schermata attuale (lo mostra `FeedbackHost`, nel layout dell'app). */
export function openFeedback(o: FeedbackOpen) {
  window.dispatchEvent(new CustomEvent<FeedbackOpen>(FEEDBACK_EVENT, { detail: o }));
}
