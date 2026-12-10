/** Voto in Home: una sola domanda, dopo il 3° preventivo inviato. Ogni risposta si salva (anche "Non ora"). */

export const RATING_PROMPT = "after_3_sent";
export const RATING_AFTER_SENT = 3;

export type RatingAnswer = 1 | -1 | null;

export function showRating(sentQuotes: number, alreadyAnswered: boolean): boolean {
  return !alreadyAnswered && sentQuotes >= RATING_AFTER_SENT;
}
