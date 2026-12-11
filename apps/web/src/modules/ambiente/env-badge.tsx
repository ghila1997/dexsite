import { currentEnvBadge } from "./app-env";

const LABEL = {
  prova: "PROVA",
  "preview-on-production": "ANTEPRIMA SUI DATI VERI",
} as const;

/** Striscia in alto quando l'app non e' la produzione. In produzione non disegna niente. */
export function EnvBadge() {
  const badge = currentEnvBadge();
  if (!badge) return null;
  return (
    <div className="env-badge" role="status" data-env={badge}>
      {LABEL[badge]}
    </div>
  );
}
