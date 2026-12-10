import { feedbackMailFromEnv } from "@/lib/mailer";
import { createClient } from "@/lib/supabase/server";
import { feedbackMail, parseFeedback, screenshotError } from "@/modules/pareri/feedback";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const json = (body: unknown, status = 200) => Response.json(body, { status });

/**
 * Segnalazione o idea dall'app: salvata con i permessi dell'artigiano (RLS), screenshot nella sua cartella,
 * poi una mail a chi gestisce l'app con risposta diretta all'artigiano. Se la mail non parte il messaggio resta salvato.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json({ error: "Accedi di nuovo per inviare il messaggio." }, 401);

  const form = await request.formData().catch(() => null);
  if (!form) return json({ error: "Messaggio non leggibile. Riprova." }, 400);
  const parsed = parseFeedback(form.get("kind"), form.get("body"), form.get("context"));
  if ("error" in parsed) return json({ error: parsed.error }, 400);

  const file = form.get("screenshot");
  const shot = file instanceof File && file.size > 0 ? file : null;
  if (shot) {
    const err = screenshotError(shot);
    if (err) return json({ error: err }, 400);
  }

  const id = crypto.randomUUID();
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null;
  let bytes: Uint8Array | null = null;
  let path: string | null = null;
  if (shot) {
    bytes = new Uint8Array(await shot.arrayBuffer());
    path = `${user.id}/${id}.${EXT[shot.type]}`;
    const { error } = await supabase.storage.from("feedback").upload(path, bytes, { contentType: shot.type, upsert: false });
    // Lo screenshot non e' indispensabile: se non si carica, il messaggio parte senza.
    if (error) path = null;
  }

  const { error } = await supabase.from("feedback").insert({
    id,
    kind: parsed.kind,
    body: parsed.body,
    screenshot_path: path,
    context: { ...parsed.context, version },
  });
  if (error) {
    if (error.message.includes("feedback_rate_limit")) {
      return json({ error: "Hai mandato molti messaggi oggi. Riprova domani o scrivici per mail." }, 429);
    }
    return json({ error: "Impossibile inviare il messaggio. Riprova tra poco." }, 500);
  }

  const mail = feedbackMailFromEnv();
  if (mail) {
    try {
      const { data: profile } = await supabase.from("profiles").select("business_name").maybeSingle();
      const { subject, text } = feedbackMail({
        kind: parsed.kind,
        body: parsed.body,
        context: parsed.context,
        email: user.email ?? null,
        businessName: profile?.business_name ?? null,
        version,
        hasScreenshot: Boolean(path && bytes),
      });
      await mail.mailer.send({
        to: mail.to,
        replyTo: user.email ?? undefined,
        subject,
        text,
        attachments: path && bytes && shot ? [{ filename: `screenshot.${EXT[shot.type]}`, content: bytes }] : undefined,
      });
    } catch {
      // Il messaggio e' salvato: si legge comunque dalla tabella feedback.
    }
  }

  return json({ ok: true, email: user.email ?? null });
}
