// Scrive www/app-url.js con l'indirizzo che l'app apre, lo stesso di capacitor.config.ts (CAP_URL o app.dexsite.it):
// lo usa la pagina "Sei senza rete" per riprovare. Gira prima di ogni `cap sync`.
import { writeFileSync } from "node:fs";

const url = process.env.CAP_URL ?? "https://app.dexsite.it/app";
if (!/^https:\/\//.test(url)) throw new Error(`CAP_URL deve essere https: ${url}`);
writeFileSync(new URL("../www/app-url.js", import.meta.url), `window.DEXSITE_URL = ${JSON.stringify(url)};\n`);
console.log("app-url.js:", url);