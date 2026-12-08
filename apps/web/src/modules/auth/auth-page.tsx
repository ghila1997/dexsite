import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Icon } from "@/modules/aspetto/icons";

/** Il tasto verde in rilievo del microfono: il segno di Cantiere. */
export function BrandKey() {
  return (
    <span className="auth-key" aria-hidden="true">
      <Icon name="mic" />
    </span>
  );
}

/** Pagina d'ingresso. Con `brand` mostra marchio e frase (Accedi); altrimenti Indietro e titolo. */
export function AuthPage(props: { brand?: boolean; title?: string; sub?: string; back?: string; children: ReactNode }) {
  return (
    <main className="auth-page">
      {props.brand ? (
        <header className="auth-brand">
          <BrandKey />
          <h1>Cantiere</h1>
          <p className="muted">Dal sopralluogo al preventivo, parlando.</p>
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
