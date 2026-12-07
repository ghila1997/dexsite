/** Indirizzo della Home con ricerca e filtro di stato (usato da server e client). */
export function homeHref(q: string, stato: string | null): string {
  const p = new URLSearchParams();
  if (q.trim()) p.set("q", q.trim());
  if (stato) p.set("stato", stato);
  const s = p.toString();
  return s ? `/app?${s}` : "/app";
}
