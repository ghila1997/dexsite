type AuthErrorLike = { code?: string; status?: number; message?: string };

/** Traduce un errore di Supabase Auth in un messaggio per l'utente. Mai testo tecnico. */
export function authErrorMessage(error: AuthErrorLike): string {
  const code = error.code ?? "";
  const text = (error.message ?? "").toLowerCase();
  if (error.status === 429 || code.includes("rate_limit")) {
    return "Troppi tentativi. Attendi un minuto e riprova.";
  }
  if (code === "invalid_credentials" || text.includes("invalid login credentials")) {
    return "Email o password non corrette.";
  }
  if (code === "user_already_exists" || text.includes("already registered")) {
    return "Esiste già un account con questa email. Prova ad accedere.";
  }
  if (code === "weak_password") {
    return "La password è troppo debole. Usa almeno 8 caratteri.";
  }
  if (code === "same_password") {
    return "La nuova password deve essere diversa da quella vecchia.";
  }
  if (code === "email_not_confirmed") {
    return "Prima conferma l'email con il link che ti abbiamo mandato.";
  }
  return "Si è verificato un errore. Riprova tra poco.";
}
