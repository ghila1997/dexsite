import type { ServerEnv } from "./env-server";

const TIMEOUT_MS = 45_000;

/** Trascrive un audio raggiungibile via URL (link firmato a scadenza breve). Italiano. */
export async function transcribeUrl(
  env: ServerEnv,
  audioUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const params = new URLSearchParams({
    model: env.deepgramModel,
    language: "it",
    smart_format: "true",
    punctuate: "true",
  });
  const res = await fetchImpl(`https://api.deepgram.com/v1/listen?${params}`, {
    method: "POST",
    headers: { Authorization: `Token ${env.deepgramApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url: audioUrl }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Mai includere il corpo della risposta o le intestazioni: potrebbero contenere dettagli sensibili.
  if (!res.ok) throw new Error(`Trascrizione non riuscita (HTTP ${res.status})`);
  const data = (await res.json()) as {
    results?: { channels?: { alternatives?: { transcript?: string }[] }[] };
  };
  return data.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "";
}
