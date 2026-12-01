/** Un percorso e' protetto se e' /app o sta sotto /app/. */
function isProtected(pathname: string): boolean {
  return pathname === "/app" || pathname.startsWith("/app/");
}

/** Dove reindirizzare, o null se la richiesta puo' proseguire. */
export function decideRedirect(pathname: string, isAuthenticated: boolean): string | null {
  if (isProtected(pathname) && !isAuthenticated) return "/login";
  if (pathname === "/login" && isAuthenticated) return "/app";
  return null;
}
