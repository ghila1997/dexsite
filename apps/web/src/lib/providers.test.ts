import { describe, expect, it, vi } from "vitest";
import { transcribeUrl } from "./deepgram";
import { extractDocument } from "./openai";
import type { ServerEnv } from "./env-server";

const env: ServerEnv = {
  deepgramApiKey: "dg-secret",
  deepgramModel: "nova-3",
  openaiApiKey: "oa-secret",
  openaiModel: "gpt-test",
};

describe("transcribeUrl (Deepgram)", () => {
  it("chiama l'API in italiano con la chiave e restituisce la trascrizione", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ results: { channels: [{ alternatives: [{ transcript: "pareti del salotto" }] }] } }),
    );
    const text = await transcribeUrl(env, "https://signed/audio.webm", fetchMock);
    expect(text).toBe("pareti del salotto");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("https://api.deepgram.com/v1/listen");
    expect(String(url)).toContain("language=it");
    expect(String(url)).toContain("model=nova-3");
    expect(init.headers.Authorization).toBe("Token dg-secret");
    expect(JSON.parse(init.body)).toEqual({ url: "https://signed/audio.webm" });
  });
  it("audio senza parlato: stringa vuota", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ results: { channels: [{ alternatives: [{ transcript: "" }] }] } }));
    expect(await transcribeUrl(env, "u", fetchMock)).toBe("");
  });
  it("errore HTTP: messaggio chiaro, senza chiavi", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("nope", { status: 401 }));
    await expect(transcribeUrl(env, "u", fetchMock)).rejects.toThrowError(/Trascrizione non riuscita.*401/);
    await expect(transcribeUrl(env, "u", fetchMock)).rejects.not.toThrowError(/dg-secret/);
  });
});

describe("extractDocument (OpenAI)", () => {
  const messages = [
    { role: "developer" as const, content: "s" },
    { role: "user" as const, content: "u" },
  ];

  it("chiede un JSON strutturato e restituisce l'oggetto", async () => {
    const payload = { add: [], update: [] };
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: JSON.stringify(payload) } }] }));
    expect(await extractDocument(env, messages, fetchMock)).toEqual(payload);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://api.openai.com/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer oa-secret");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("gpt-test");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
  });
  it("errore HTTP: messaggio chiaro, senza chiavi", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 429 }));
    await expect(extractDocument(env, messages, fetchMock)).rejects.toThrowError(/Estrazione non riuscita.*429/);
    await expect(extractDocument(env, messages, fetchMock)).rejects.not.toThrowError(/oa-secret/);
  });
  it("rifiuto del modello o risposta senza contenuto: errore", async () => {
    const refusal = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: null, refusal: "no" } }] }));
    await expect(extractDocument(env, messages, refusal)).rejects.toThrowError(/rifiut|vuota/i);
  });
  it("contenuto non JSON: errore", async () => {
    const bad = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: "non json" } }] }));
    await expect(extractDocument(env, messages, bad)).rejects.toThrowError(/non valida/i);
  });
});
