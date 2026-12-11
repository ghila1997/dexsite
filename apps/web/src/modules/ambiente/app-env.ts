/**
 * In quale ambiente gira l'app, per la striscia in alto.
 * - "prova": collegata al database di prova (NEXT_PUBLIC_APP_ENV=prova, messo su Vercel in "Preview").
 * - "preview-on-production": anteprima di Vercel senza quella variabile, cioe' sui dati veri. E' un errore
 *   di configurazione: la striscia lo dice invece di lasciarlo passare in silenzio.
 * - null: produzione, nessuna striscia.
 */
export type EnvBadge = "prova" | "preview-on-production" | null;

export function envBadge(input: { appEnv: string | undefined; vercelEnv: string | undefined }): EnvBadge {
  if (input.appEnv?.trim().toLowerCase() === "prova") return "prova";
  if (input.vercelEnv === "preview") return "preview-on-production";
  return null;
}

export function currentEnvBadge(): EnvBadge {
  // Scritte per intero: Next.js le sostituisce con il valore al momento della build.
  return envBadge({
    appEnv: process.env.NEXT_PUBLIC_APP_ENV,
    vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV,
  });
}
