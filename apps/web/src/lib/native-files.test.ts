import { afterEach, describe, expect, it, vi } from "vitest";
import { isCancel, nativeFiles, safeName } from "./native-files";

function app(over: { shareFails?: unknown } = {}) {
  const calls: { name: string; arg: unknown }[] = [];
  vi.stubGlobal("window", {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        CacheFiles: {
          async write(o: { name: string }) {
            calls.push({ name: "write", arg: o });
            return { uri: `file:///cache/condivisi/${o.name}` };
          },
        },
        Share: {
          async share(o: unknown) {
            calls.push({ name: "share", arg: o });
            if (over.shareFails) throw over.shareFails;
          },
        },
        FileOpener: {
          async open(o: unknown) {
            calls.push({ name: "open", arg: o });
          },
        },
      },
    },
  });
  return calls;
}

const pdf = () => new File([new Uint8Array([37, 80, 68, 70])], "Preventivo 12/2026.pdf", { type: "application/pdf" });

describe("file nell'app", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("nel sito non c'e'", () => {
    vi.stubGlobal("window", {});
    expect(nativeFiles()).toBeNull();
  });

  it("condividi: salva il PDF nella cartella temporanea e apre il menu del telefono col file", async () => {
    const calls = app();
    expect(await nativeFiles()!.share(pdf())).toBe("shared");
    const write = calls[0].arg as { name: string; data: string };
    expect(write.name).toBe("Preventivo 12 2026.pdf");
    expect(atob(write.data)).toBe("%PDF");
    expect(calls[1]).toEqual({ name: "share", arg: { files: ["file:///cache/condivisi/Preventivo 12 2026.pdf"] } });
  });

  it("menu chiuso senza scegliere: non e' un invio", async () => {
    app({ shareFails: new Error("Share canceled") });
    expect(await nativeFiles()!.share(pdf())).toBe("cancelled");
  });

  it("errore vero della condivisione: si propaga", async () => {
    app({ shareFails: new Error("boom") });
    await expect(nativeFiles()!.share(pdf())).rejects.toThrow("boom");
  });

  it("apri: passa il file all'app dei PDF", async () => {
    const calls = app();
    await nativeFiles()!.open(pdf());
    expect(calls[1]).toEqual({ name: "open", arg: { filePath: "file:///cache/condivisi/Preventivo 12 2026.pdf", contentType: "application/pdf" } });
  });

  it("nomi", () => {
    expect(safeName('a/b\\c:d*e?"f<g>h|.pdf')).toBe("a b c d e f g h .pdf");
    expect(safeName("  ")).toBe("Documento.pdf");
    expect(isCancel({ message: "Share canceled" })).toBe(true);
    expect(isCancel(new Error("rete"))).toBe(false);
  });
});
