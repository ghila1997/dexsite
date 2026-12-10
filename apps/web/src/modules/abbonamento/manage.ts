/**
 * Disdetta e riattivazione fatte dall'app (non dal portale di Stripe). Qui solo le regole, senza rete:
 * la rotta `/api/billing/manage` le applica all'abbonamento.
 */

export type ManageAction = "cancel" | "resume";

export function toManageAction(value: unknown): ManageAction | null {
  return value === "cancel" || value === "resume" ? value : null;
}

/** I motivi della disdetta che si offrono, con il codice che Stripe conosce. */
export const CANCEL_REASONS = [
  { value: "too_expensive", label: "Il prezzo" },
  { value: "unused", label: "Lo uso poco" },
  { value: "missing_features", label: "Manca una funzione" },
  { value: "other", label: "Altro" },
] as const;

export type CancelReason = (typeof CANCEL_REASONS)[number]["value"];

/** Il motivo scelto, se e' uno di quelli offerti; altrimenti nessuno (e' facoltativo). */
export function toCancelReason(value: unknown): CancelReason | null {
  return CANCEL_REASONS.some((r) => r.value === value) ? (value as CancelReason) : null;
}

type SubState = { status: string; cancel_at_period_end: boolean; cancel_at: number | null };

/** Si puo' disdire un abbonamento che va (anche nei giorni gratis) e non e' gia' disdetto. */
export function canCancel(s: SubState): boolean {
  return (s.status === "active" || s.status === "trialing") && !s.cancel_at_period_end && s.cancel_at == null;
}

/** Si puo' riattivare solo un abbonamento disdetto che non e' ancora finito. */
export function canResume(s: SubState): boolean {
  return (s.status === "active" || s.status === "trialing" || s.status === "past_due") && (s.cancel_at_period_end || s.cancel_at != null);
}
