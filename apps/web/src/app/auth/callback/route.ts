import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { afterExchange, decideCallback } from "@/modules/auth/callback";

/** L'indirizzo da cui e' arrivato il link (dietro Vercel l'host vero sta in x-forwarded-host). */
function siteOrigin(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}

/** Arrivo dal link delle email: conferma dell'indirizzo o nuova password. */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const q = request.nextUrl.searchParams;
  const step = decideCallback({
    code: q.get("code"),
    error: q.get("error"),
    errorCode: q.get("error_code"),
    next: q.get("next"),
  });
  if (step.kind === "redirect") return NextResponse.redirect(new URL(step.to, origin));

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(step.code);
  return NextResponse.redirect(new URL(afterExchange(step.next, !error), origin));
}
