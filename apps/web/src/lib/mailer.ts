/**
 * Invio di mail dal server, dietro un'interfaccia sottile (oggi Resend). Solo lato server: la chiave non va mai nel browser.
 * Senza RESEND_API_KEY non si manda niente (`mailerFromEnv` torna null) e chi chiama va avanti lo stesso.
 */

export type MailAttachment = { filename: string; content: Uint8Array };
export type Mail = { to: string[]; replyTo?: string; subject: string; text: string; attachments?: MailAttachment[] };
export type Mailer = { send: (mail: Mail) => Promise<void> };

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

const DEFAULT_FROM = "Dexsite <onboarding@resend.dev>";

export function resendMailer(apiKey: string, from = DEFAULT_FROM, fetchImpl: FetchLike = fetch): Mailer {
  return {
    async send(mail) {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: mail.to,
          reply_to: mail.replyTo,
          subject: mail.subject,
          text: mail.text,
          attachments: mail.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })),
        }),
        signal: AbortSignal.timeout(8000),
      });
      // L'errore dice solo lo stato, mai la chiave.
      if (!res.ok) throw new Error(`Invio mail non riuscito (${res.status})`);
    },
  };
}

export type FeedbackMailEnv = { mailer: Mailer; to: string[] };

/** Chi riceve i pareri (FEEDBACK_EMAIL_TO, anche piu' indirizzi separati da virgola) e con quale chiave. */
export function feedbackMailFromEnv(source: Record<string, string | undefined> = process.env): FeedbackMailEnv | null {
  const key = source.RESEND_API_KEY?.trim();
  const to = (source.FEEDBACK_EMAIL_TO ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
  if (!key || to.length === 0) return null;
  return { mailer: resendMailer(key, source.MAIL_FROM?.trim() || DEFAULT_FROM), to };
}
