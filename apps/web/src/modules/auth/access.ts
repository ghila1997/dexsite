/** Pagine per entrare: chi ha gia' una sessione va direttamente nell'app. */
const ENTRY_PAGES = new Set(["/", "/login", "/registrati", "/password-dimenticata"]);

/** Un percorso e' protetto se e' /app o sta sotto /app/, oppure e' la pagina per la nuova password. */
function isProtected(pathname: string): boolean {
  return pathname === "/app" || pathname.startsWith("/app/") || pathname === "/nuova-password";
}

/** Dove reindirizzare, o null se la richiesta puo' proseguire. */
export function decideRedirect(pathname: string, isAuthenticated: boolean): string | null {
  if (isProtected(pathname) && !isAuthenticated) return "/login";
  if (ENTRY_PAGES.has(pathname)) {
    if (isAuthenticated) return "/app";
    if (pathname === "/") return "/login";
  }
  return null;
}
