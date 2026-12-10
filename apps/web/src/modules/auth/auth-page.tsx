import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BrandMark, BrandWordmark } from "@/modules/aspetto/brand";
import { Icon } from "@/modules/aspetto/icons";

/**
 * Pagina d'ingresso. Con `brand` mostra marchio e frase (Accedi); altrimenti Indietro e titolo,
 * con il marchio piccolo accanto se `brandTitle` (Registrati).
 */
export function AuthPage(props: { brand?: boolean; brandTitle?: boolean; title?: string; sub?: string; back?: string; children: ReactNode }) {
  return (
    <main className="auth-page">
      {props.brand ? (
        <header className="auth-brand">
          <BrandMark size={64} decorative />
          <h1>
            <BrandWordmark />
          </h1>
          <p className="muted">Parli in cantiere. Il preventivo è già scritto.</p>
        </header>
      ) : (
        <header className="auth-head">
          <Link className="cb" href={props.back ?? "/login"} aria-label="Indietro">
            <Icon name="back" />
          </Link>
          {props.brandTitle && <BrandMark size={44} className="auth-head-mark" decorative />}
          <h1>{props.title}</h1>
          {props.sub && <p className="muted">{props.sub}</p>}
        </header>
      )}
      {props.brand && <div className="auth-grow" />}
      <Suspense>{props.children}</Suspense>
    </main>
  );
}
