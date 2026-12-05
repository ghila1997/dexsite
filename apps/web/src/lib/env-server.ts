import { z } from "zod";

const schema = z.object({
  DEEPGRAM_API_KEY: z.string().min(1),
  OPENAI_API_KEY: z.string().min(1),
  DEEPGRAM_MODEL: z.string().min(1).default("nova-3"),
  OPENAI_MODEL: z.string().min(1).default("gpt-5.4-mini"),
});

export type ServerEnv = {
  deepgramApiKey: string;
  deepgramModel: string;
  openaiApiKey: string;
  openaiModel: string;
};

/**
 * Chiavi dei provider: SOLO lato server, mai con prefisso NEXT_PUBLIC_.
 * Una stringa vuota vale come assente. L'errore nomina le variabili, mai i valori.
 */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ""));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => String(i.path[0])))].join(", ");
    throw new Error(`Variabili d'ambiente mancanti o non valide: ${names}`);
  }
  return {
    deepgramApiKey: result.data.DEEPGRAM_API_KEY,
    deepgramModel: result.data.DEEPGRAM_MODEL,
    openaiApiKey: result.data.OPENAI_API_KEY,
    openaiModel: result.data.OPENAI_MODEL,
  };
}

export function getServerEnv(): ServerEnv {
  return parseServerEnv({
    DEEPGRAM_API_KEY: process.env.DEEPGRAM_API_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    DEEPGRAM_MODEL: process.env.DEEPGRAM_MODEL,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  });
}
