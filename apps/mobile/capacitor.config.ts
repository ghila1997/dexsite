import type { CapacitorConfig } from "@capacitor/cli";

/**
 * App Dexsite negli store (tappa 9b). L'app apre il sito online (decisione nella 9a): ogni aggiornamento del sito
 * arriva anche nell'app senza passare dagli store. Le parti native stanno nei componenti installati qui
 * (registratore, servizio in primo piano, screenshot, voto, condivisione).
 *
 * `CAP_URL` serve solo per le prove su un'anteprima del branch; la build per gli store usa sempre app.dexsite.it.
 */
const url = process.env.CAP_URL ?? "https://app.dexsite.it";

const config: CapacitorConfig = {
  appId: "it.dexsite.app",
  appName: "Dexsite",
  webDir: "www",
  server: {
    url,
    // Senza rete all'apertura: pagina nostra al posto di quella bianca (www/offline.html).
    errorPath: "offline.html",
  },
  android: {
    // Il sito e' sempre https: niente traffico in chiaro.
    allowMixedContent: false,
  },
  ios: {
    contentInset: "never",
  },
  plugins: {
    SplashScreen: {
      // Il sito mostra lo stesso marchio mentre si apre: la schermata iniziale sparisce appena e' pronto.
      launchShowDuration: 3000,
      launchAutoHide: true,
      backgroundColor: "#0f1011",
      showSpinner: false,
    },
  },
};

export default config;
