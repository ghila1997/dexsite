import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BrandWordmark } from "@/modules/aspetto/brand";
import { Icon } from "@/modules/aspetto/icons";

/**
 * Pagina d'ingresso. Con `brand` mostra la scritta dexsite (col logo nella d) e la frase (Accedi);
 * altrimenti Indietro e titolo, che puo' contenere la scritta (Registrati).
 */
export function AuthPage(props: { brand?: boolean; title?: ReactNode; sub?: string; back?: string; children: ReactNode }) {
  return (
    <main className="auth-page">
      {/* Con il marchio: scritta e frase vicine al riquadro d'accesso, non attaccate al bordo in alto. */}
      {props.brand && <div className="auth-grow top" />}
      {props.brand ? (
        <header className="auth-brand">
          <h1>
            <BrandWordmark />
          </h1>
          <p className="muted">Un vocale in cantiere. Il preventivo è pronto.</p>
        </header>
      ) : (
        <header className="auth-head">
          <Link className="cb" href={props.back ?? "/login"} aria-label="Indietro">
            <Icon name="back" />
          </Link>
          <h1>{props.title}</h1>
          {props.sub && <p className="muted">{props.sub}</p>}
        </header>
      )}
      {props.brand && <div className="auth-grow" />}
      <Suspense>{props.children}</Suspense>
    </main>
  );
}
