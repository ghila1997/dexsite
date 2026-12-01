import { describe, expect, it, vi } from "vitest";
import { checkSupabase } from "./health";

const config = { supabaseUrl: "https://abc.supabase.co", supabaseAnonKey: "k" };

describe("checkSupabase", () => {
  it("ok quando Supabase risponde 200", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await expect(checkSupabase(config, fetchMock)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://abc.supabase.co/auth/v1/health",
      expect.objectContaining({ headers: { apikey: "k" } }),
    );
  });

  it("false (senza lanciare) quando Supabase risponde errore", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 500 }));
    await expect(checkSupabase(config, fetchMock)).resolves.toBe(false);
  });

  it("false (senza lanciare) quando la rete e' giu'", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(checkSupabase(config, fetchMock)).resolves.toBe(false);
  });
});
