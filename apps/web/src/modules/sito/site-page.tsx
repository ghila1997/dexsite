import Link from "next/link";
import { BrandMark, BrandWordmark } from "@/modules/aspetto/brand";
import { Icon } from "@/modules/aspetto/icons";
import { DemoScene } from "./demo-scene";
import { TrialLink } from "./trial-link";
import {
  CONTACT_EMAIL,
  LIVE_STORE_LINKS,
  LOGIN_PATH,
  PRICING,
  STORE_BADGES,
} from "./links";
import { lockedTheme } from "./theme-lock";
import "./sito.css";

/**
 * La pagina resta Grafite anche per chi sul telefono ha scelto il tema Chiaro nell'app:
 * le variabili del tema predefinito vincono su quelle messe dallo script d'avvio.
 */
const SITE_THEME = lockedTheme(".site");

const TRADES = [
  "Imbianchini",
  "Ristrutturatori",
  "Cartongessisti",
  "Piastrellisti",
  "Decoratori",
  "Muratori",
  "Idraulici",
  "Elettricisti",
  "Serramentisti",
  "Imprese edili",
];

const STEPS = [
  {
    n: "1",
    title: "Parli",
    text: "Premi il tasto e racconti quello che vedi: misure, lavori, materiali, cose da ricordare. Anche più vocali, uno dopo l'altro, mentre giri le stanze.",
  },
  {
    n: "2",
    title: "Controlli",
    text: "Ogni vocale diventa righe con quantità e prezzi del tuo listino. Le cose da fare finiscono tra le attività. Una riga non va? La tocchi e la correggi.",
  },
  {
    n: "3",
    title: "Invii",
    text: "Esce il PDF con il tuo logo, pronto da firmare. Lo mandi su WhatsApp o per email, solo quando lo decidi tu.",
  },
];

const FEATURES = [
  {
    icon: "list",
    title: "Il tuo listino",
    text: "Prezzi, ricarichi e tariffe orarie sono i tuoi. Dexsite li usa per ogni riga, non se li inventa.",
  },
  {
    icon: "clock",
    title: "Attività con la data",
    text: "«Richiamare per il colore» diventa un promemoria con il giorno. La Home ti dice cosa scade oggi.",
  },
  {
    icon: "camera",
    title: "Foto del sopralluogo",
    text: "Scatti dalla scheda del lavoro: le foto restano lì, insieme ai vocali e al preventivo.",
  },
  {
    icon: "phone",
    title: "Anche senza campo",
    text: "In cantina o in mezzo alla campagna registri lo stesso. I vocali partono appena torna il segnale.",
  },
  {
    icon: "euro",
    title: "Il margine sotto gli occhi",
    text: "Prima di mandare il preventivo vedi quanto spendi di materiale, quanto ricarichi e quanto ti resta.",
  },
  {
    icon: "lock",
    title: "Niente parte da solo",
    text: "Al cliente arriva solo quello che hai controllato e deciso di inviare. Mai prima.",
  },
] as const;

/** Le domande: sulla pagina e, uguali, nei dati per i motori di ricerca (structured-data.ts). */
export const FAQ = [
  {
    q: "Devo scrivere qualcosa?",
    a: "No. Parli come parleresti a un collega, in italiano. Se una parola viene capita male la correggi con un tocco, e la riga si aggiorna.",
  },
  {
    q: "Il cliente vede qualcosa prima di me?",
    a: "No. Il preventivo resta tuo finché non tocchi Invia. Puoi rileggerlo, cambiare i prezzi e vedere l'anteprima del PDF quante volte vuoi.",
  },
  {
    q: "E se in cantiere non c'è campo?",
    a: "Registri lo stesso. I vocali e le foto restano nel telefono e partono da soli quando torna la rete.",
  },
  {
    q: "Dove stanno i miei dati?",
    a: "Su server in Europa, a Francoforte. I tuoi clienti e i tuoi preventivi li vedi solo tu.",
  },
  {
    q: "Posso usarlo anche dal computer?",
    a: "Sì: da app.dexsite.it entri con lo stesso account e ritrovi tutto, anche per sistemare un preventivo con calma.",
  },
  {
    q: "Come si disdice?",
    a: "Da Impostazioni › Abbonamento, in due tocchi. Resti attivo fino alla fine del periodo pagato e i tuoi dati non spariscono.",
  },
];

/**
 * I badge ufficiali di Apple e Google, come li danno loro (non ridisegnati): in italiano, presi dai loro server.
 * Solo sul computer (sito.css): sul telefono "Prova gratis" porta gia' allo store giusto. Solo gli store accesi.
 */
function StoreButtons() {
  const { appStore, googlePlay } = LIVE_STORE_LINKS;
  if (!appStore && !googlePlay) return null;
  return (
    <div className="site-stores">
      {appStore && (
        <a className="site-store apple" href={appStore}>
          {/* eslint-disable-next-line @next/next/no-img-element -- immagine di Apple, non da ottimizzare */}
          <img
            src={STORE_BADGES.appStore}
            alt="Scarica su App Store"
            width={150}
            height={50}
          />
        </a>
      )}
      {googlePlay && (
        <a className="site-store google" href={googlePlay}>
          {/* eslint-disable-next-line @next/next/no-img-element -- immagine di Google, non da ottimizzare */}
          <img
            src={STORE_BADGES.googlePlay}
            alt="Disponibile su Google Play"
            width={194}
            height={75}
          />
        </a>
      )}
    </div>
  );
}

/** La pagina di presentazione di Dexsite (dexsite.it). Statica: niente dati, niente account. */
export function SitePage() {
  return (
    <div className="site">
      <style>{SITE_THEME}</style>

      <header className="site-bar">
        <a
          href="#top"
          className="site-bar-brand"
          aria-label="Dexsite, torna su"
        >
          <BrandWordmark />
        </a>
        <nav>
          <Link href={LOGIN_PATH} className="site-bar-link">
            Accedi
          </Link>
          <TrialLink className="site-bar-cta">Prova gratis</TrialLink>
        </nav>
      </header>

      <main id="top">
        <section className="site-hero">
          <div className="site-hero-text">
            <p className="site-eyebrow">Per chi fa preventivi in cantiere</p>
            <h1>
              Un vocale in cantiere.
              <span>Il preventivo è pronto.</span>
            </h1>
            <p className="site-lead">
              Descrivi i lavori a voce. Il preventivo, con i tuoi prezzi, lo
              prepara Dexsite.
            </p>
            <div className="site-ctas">
              <TrialLink className="site-cta">
                Prova gratis {PRICING.trialDays} giorni
                <Icon name="next" size={20} />
              </TrialLink>
              <StoreButtons />
            </div>
            <p className="site-fine">
              Senza carta, senza impegno. Disdici quando vuoi.
            </p>
          </div>
          <DemoScene />
        </section>

        <section className="site-statement">
          <p>
            Il preventivo non lo scrivi più <em>la sera</em>.
          </p>
          <p className="site-statement-sub">
            Lo chiudi davanti al cliente, o in furgone prima della visita dopo.
            A casa ci arrivi con il lavoro già fatto.
          </p>
        </section>

        <section className="site-steps" aria-labelledby="come">
          <h2 id="come" className="site-kicker">
            Come funziona
          </h2>
          <ol>
            {STEPS.map((s) => (
              <li key={s.n}>
                <span className="site-step-n" aria-hidden="true">
                  {s.n}
                </span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="site-trades" aria-label="Per chi è">
          <div className="site-trades-track">
            {[0, 1].map((copy) => (
              <span key={copy} aria-hidden={copy === 1 ? true : undefined}>
                {TRADES.map((t) => (
                  <span key={t} className="site-trade">
                    {t}
                    <i />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </section>

        <section className="site-features" aria-labelledby="dentro">
          <h2 id="dentro" className="site-kicker">
            Cosa c&apos;è dentro
          </h2>
          <ul>
            {FEATURES.map((f) => (
              <li key={f.title}>
                <span className="site-feature-ico">
                  <Icon name={f.icon} size={22} />
                </span>
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="site-price" aria-labelledby="prezzo">
          <h2 id="prezzo" className="site-kicker">
            Provalo
          </h2>
          <div className="site-price-card">
            <p className="site-price-name">Prova gratuita, tutto incluso</p>
            <p className="site-price-big">
              <strong>{PRICING.trialDays}</strong>
              <span>giorni gratis</span>
            </p>
            <p className="site-price-alt">
              Poi <b>un abbonamento unico</b>, mensile o annuale: lo scegli tu
              dall&apos;app, solo se ti è servito.
            </p>
            <ul>
              <li>
                <Icon name="check" size={18} />
                Senza carta per iniziare
              </li>
              <li>
                <Icon name="check" size={18} />
                Vocali, righe, attività, foto e PDF
              </li>
              <li>
                <Icon name="check" size={18} />
                Fattura a ogni pagamento
              </li>
              <li>
                <Icon name="check" size={18} />
                Disdici quando vuoi, dall&apos;app
              </li>
            </ul>
            <TrialLink className="site-cta wide">
              Inizia la prova gratuita
            </TrialLink>
          </div>
        </section>

        <section className="site-faq" aria-labelledby="domande">
          <h2 id="domande" className="site-kicker">
            Domande
          </h2>
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>
                {f.q}
                <Icon name="plus" size={20} />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>

        <section className="site-final">
          <BrandMark size={72} decorative />
          <h2>Il prossimo sopralluogo, fallo parlando.</h2>
          <TrialLink className="site-cta">
            Prova gratis
            <Icon name="next" size={20} />
          </TrialLink>
          <StoreButtons />
        </section>
      </main>

      <footer className="site-foot">
        <BrandWordmark />
        <p>Un vocale in cantiere. Il preventivo è pronto.</p>
        <nav>
          <Link href="/privacy">Privacy</Link>
          <Link href="/condizioni">Condizioni</Link>
          <Link href="/supporto">Assistenza</Link>
          <Link href={LOGIN_PATH}>Accedi</Link>
        </nav>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        <small>© 2026 Dexsite</small>
      </footer>
    </div>
  );
}
