"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { LIVE_STORE_LINKS, SIGNUP_PATH } from "./links";
import { platformOf, trialHref } from "./platform";

const noSubscribe = () => () => {};
const readPlatform = () => platformOf(navigator.userAgent, navigator.maxTouchPoints);

/**
 * "Prova gratis": da iPhone apre l'App Store, da Android Google Play, dal computer la registrazione nel browser
 * (anche dal telefono, finche' il suo store non e' acceso: STORES_LIVE).
 * La pagina si prepara in anticipo con la registrazione (vale ovunque); sul telefono il link cambia appena si apre.
 */
export function TrialLink({ className, children }: { className: string; children: ReactNode }) {
  const platform = useSyncExternalStore(noSubscribe, readPlatform, () => "desktop" as const);
  const href = trialHref(platform, { ...LIVE_STORE_LINKS, signup: SIGNUP_PATH });
  if (href === SIGNUP_PATH) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}
