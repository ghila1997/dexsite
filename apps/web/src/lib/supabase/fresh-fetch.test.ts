import { afterEach, describe, expect, it, vi } from "vitest";
import { freshFetch } from "./server";

afterEach(() => vi.unstubAllGlobals());

describe("freshFetch", () => {
  it("ogni richiesta ha il suo segnale e niente cache: Next non la sostituisce con una risposta gia' avuta", async () => {
    const calls: RequestInit[] = [];
    vi.stubGlobal("fetch", (_: unknown, init: RequestInit) => {
      calls.push(init);
      return Promise.resolve(new Response("[]"));
    });
    await freshFetch("https://x/rest/v1/quotes?select=*", { method: "GET", headers: { a: "1" } });
    await freshFetch("https://x/rest/v1/quotes?select=*", { method: "GET", headers: { a: "1" } });
    expect(calls).toHaveLength(2);
    expect(calls[0].cache).toBe("no-store");
    expect(calls[0].signal).toBeInstanceOf(AbortSignal);
    expect(calls[0].signal).not.toBe(calls[1].signal);
    expect(calls[0].headers).toEqual({ a: "1" });
  });

  it("un segnale gia' dato resta quello", async () => {
    let got: RequestInit | undefined;
    vi.stubGlobal("fetch", (_: unknown, init: RequestInit) => {
      got = init;
      return Promise.resolve(new Response("[]"));
    });
    const signal = new AbortController().signal;
    await freshFetch("https://x", { signal });
    expect(got?.signal).toBe(signal);
  });
});
