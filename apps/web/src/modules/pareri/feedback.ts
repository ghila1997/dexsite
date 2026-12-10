import { z } from "zod";
import { MAX_ERRORS, MAX_PAGES, pageName, trailLine } from "./trail";

/** Pareri: cosa arriva dal modulo, controllato dal server (il database ricontrolla tutto). */

export type FeedbackKind = "problem" | "idea";
export const MAX_BODY = 2000;
export const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024;
export const SCREENSHOT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const iso = z.string().max(40);
const contextSchema = z.object({
  pages: z.array(z.object({ path: z.string().max(300), at: iso })).max(MAX_PAGES).default([]),
  errors: z
    .array(z.object({ source: z.enum(["render", "script", "promise", "request"]), message: z.string().max(300), at: iso }))
    .max(MAX_ERRORS)
    .default([]),
  device: z
    .object({
      platform: z.enum(["web", "ios", "android"]),
      ua: z.string().max(300),
      screen: z.string().max(20),
      standalone: z.boolean(),
    })
    .partial()
    .default({}),
  // Da dove si e' aperto il modulo: impostazioni, errore, screenshot, voto.
  from: z.enum(["settings", "error", "screenshot", "rating"]).optional(),
  // Codice dell'errore del server se si segnala da una pagina rotta.
  digest: z.string().max(100).optional(),
});

export type FeedbackContext = z.infer<typeof contextSchema>;

export type ParsedFeedback = { kind: FeedbackKind; body: string; context: FeedbackContext };

/** Testo e tipo dal modulo; il contesto se non si legge si perde, la segnalazione no. */
export function parseFeedback(kind: unknown, body: unknown, rawContext: unknown): ParsedFeedback | { error: string } {
  if (kind !== "problem" && kind !== "idea") return { error: "Tipo di messaggio non valido." };
  const text = typeof body === "string" ? body.trim() : "";
  if (!text) return { error: "Scrivi cosa vuoi dirci." };
  if (text.length > MAX_BODY) return { error: `Al massimo ${MAX_BODY} caratteri.` };
  let parsed: unknown = {};
  try {
    parsed = typeof rawContext === "string" ? JSON.parse(rawContext) : {};
  } catch {
    parsed = {};
  }
  const ctx = contextSchema.safeParse(parsed);
  return { kind, body: text, context: ctx.success ? ctx.data : contextSchema.parse({}) };
}

export function screenshotError(file: { size: number; type: string }): string | null {
  if (!SCREENSHOT_TYPES.includes(file.type as (typeof SCREENSHOT_TYPES)[number])) return "L'immagine deve essere JPG, PNG o WEBP.";
  if (file.size > MAX_SCREENSHOT_BYTES) return "L'immagine è troppo grande.";
  return null;
}

const KIND_LABEL: Record<FeedbackKind, string> = { problem: "Problema", idea: "Idea" };
const PLATFORM_LABEL = { web: "sito", ios: "app iPhone", android: "app Android" } as const;

const time = (at: string) => {
  const d = new Date(at);
  return Number.isNaN(d.getTime())
    ? at
    : new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Rome" }).format(d);
};

/** La mail che ricevi: tipo e prime parole nell'oggetto, testo, poi il contesto leggibile. */
export function feedbackMail(f: {
  kind: FeedbackKind;
  body: string;
  context: FeedbackContext;
  email: string | null;
  businessName: string | null;
  version: string | null;
  hasScreenshot: boolean;
}): { subject: string; text: string } {
  const first = f.body.replace(/\s+/g, " ").slice(0, 60);
  const who = f.businessName ? `${f.businessName} (${f.email ?? "senza email"})` : (f.email ?? "utente senza email");
  const d = f.context.device;
  const lines = [
    f.body,
    "",
    "———",
    `Da: ${who}`,
    f.hasScreenshot ? "Screenshot: in allegato" : "Screenshot: nessuno",
    `Aperto da: ${{ settings: "Impostazioni", error: "pagina di errore", screenshot: "screenshot del telefono", rating: "voto in Home" }[f.context.from ?? "settings"]}`,
    "",
    "Ultime schermate:",
    f.context.pages.length ? trailLine(f.context.pages) : "(nessuna)",
    ...f.context.pages.map((p) => `  ${time(p.at)}  ${pageName(p.path)}  ${p.path}`),
    "",
    "Errori recenti:",
    ...(f.context.errors.length ? f.context.errors.map((e) => `  ${time(e.at)}  [${e.source}] ${e.message}`) : ["(nessuno)"]),
    ...(f.context.digest ? [`Codice errore del server: ${f.context.digest}`] : []),
    "",
    `Dispositivo: ${d.platform ? PLATFORM_LABEL[d.platform] : "?"} · ${d.screen ?? "?"}${d.standalone ? " · installata" : ""}`,
    d.ua ?? "",
    `Versione: ${f.version ?? "sviluppo"}`,
    "",
    "Rispondi a questa mail: la risposta va all'artigiano.",
  ];
  return { subject: `[Dexsite] ${KIND_LABEL[f.kind]}: ${first}${f.body.length > 60 ? "…" : ""}`, text: lines.join("\n") };
}
