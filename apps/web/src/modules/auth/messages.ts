type AuthErrorLike = { code?: string; status?: number; message?: string };

/** Traduce un errore di Supabase Auth in un messaggio per l'utente. Mai testo tecnico. */
export function authErrorMessage(error: AuthErrorLike): string {
  const code = error.code ?? "";
  const text = (error.message ?? "").toLowerCase();
  if (error.status === 429 || code.includes("rate_limit")) {
    return "Troppi tentativi. Attendi un minuto e riprova.";
  }
  if (code === "otp_expired" || text.includes("expired") || text.includes("invalid")) {
    return "Il codice non è valido o è scaduto. Controlla l'email o richiedine uno nuovo.";
  }
  return "Qualcosa non ha funzionato. Riprova tra poco.";
}
