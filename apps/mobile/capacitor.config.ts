import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Prova di fattibilita' (tappa 9a). Due modi, scelti al momento del "cap sync":
 * - harness: pagina di prova locale (www/) con i due registratori e il registro dei dati;
 * - site: l'app apre il sito online, come farebbe la versione A.
 */
const site = process.env.CAP_MODE === "site";

const config: CapacitorConfig = {
  appId: "it.dexsite.app",
  appName: site ? "Dexsite (prova)" : "Prova registratore",
  webDir: "www",
  ...(site ? { server: { url: process.env.CAP_URL ?? "https://app.dexsite.it", cleartext: !!process.env.CAP_URL } } : {}),
};

export default config;
