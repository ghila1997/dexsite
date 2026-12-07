import type { ServerEnv } from "./env-server";
import { AI_RESPONSE_SCHEMA, type ChatMessage } from "@/modules/documento/prompt";
import { CLIENT_SCHEMA } from "@/modules/stato/client-prompt";
import { TITLE_SCHEMA } from "@/modules/stato/title";

const TIMEOUT_MS = 45_000;

/** Chiede all'AI le modifiche al documento come JSON strutturato. Restituisce l'oggetto, da validare. */
export function extractDocument(env: ServerEnv, messages: ChatMessage[], fetchImpl: typeof fetch = fetch): Promise<unknown> {
  return callJson(env, messages, "aggiornamento_documento", AI_RESPONSE_SCHEMA, fetchImpl);
}

/** Cliente e indirizzo nominati nel vocale (chiamata piccola e separata). */
export function extractClient(env: ServerEnv, messages: ChatMessage[], fetchImpl: typeof fetch = fetch): Promise<unknown> {
  return callJson(env, messages, "cliente_nominato", CLIENT_SCHEMA, fetchImpl);
}

/** Il titolo del lavoro, letto tutto il sopralluogo (chiamata piccola e separata). */
export function suggestTitle(env: ServerEnv, messages: ChatMessage[], fetchImpl: typeof fetch = fetch): Promise<unknown> {
  return callJson(env, messages, "titolo_lavoro", TITLE_SCHEMA, fetchImpl);
}

async function callJson(
  env: ServerEnv,
  messages: ChatMessage[],
  name: string,
  schema: object,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.openaiApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.openaiModel,
      messages,
      response_format: {
        type: "json_schema",
        json_schema: { name, strict: true, schema },
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Estrazione non riuscita (HTTP ${res.status})`);

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null; refusal?: string | null } }[];
  };
  const message = data.choices?.[0]?.message;
  if (message?.refusal) throw new Error("Estrazione non riuscita: il modello ha rifiutato la richiesta");
  if (!message?.content) throw new Error("Estrazione non riuscita: risposta vuota");
  try {
    return JSON.parse(message.content);
  } catch {
    throw new Error("Estrazione non riuscita: risposta non valida");
  }
}
