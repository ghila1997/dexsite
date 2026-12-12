import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/session";
import { robotsTag, siteRoute } from "@/modules/sito/host";

export async function proxy(request: NextRequest) {
  // dexsite.it e' la pagina di presentazione: niente sessione, le pagine dell'app vanno su app.dexsite.it.
  const host = request.headers.get("host") ?? "";
  const site = siteRoute(host, request.nextUrl.pathname, request.nextUrl.search);
  if (site && "rewrite" in site) return NextResponse.rewrite(new URL(site.rewrite, request.url));
  if (site) return NextResponse.redirect(site.redirect, 308);
  const response = await updateSession(request);
  const robots = robotsTag(host);
  if (robots) response.headers.set("X-Robots-Tag", robots);
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|sw.js).*)",
  ],
};
