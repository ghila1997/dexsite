import { BackButton } from "@/modules/aspetto/back-button";

/** Testata delle pagine dentro "Tu": indietro a "Tu" e titolo. */
export function SubHeader({ title }: { title: string }) {
  return (
    <header className="topbar">
      <BackButton fallback="/app/tu" />
      <div className="ttl">{title}</div>
      <span className="cb-space" />
    </header>
  );
}
