/**
 * File (il PDF del preventivo) nell'app degli store. Dentro l'app Android il browser non sa condividere file
 * (`navigator.share`) e non mostra i PDF: il file si salva nella cartella temporanea dell'app e si passa al
 * telefono, con la condivisione nativa o con l'app che apre i PDF. Nel sito `nativeFiles()` torna null.
 *
 * Componenti usati, installati in apps/mobile: `CacheFiles` (nostro, plugins/dexsite-native), `Share`
 * (@capacitor/share), `FileOpener` (@capacitor-community/file-opener).
 */

import { method, platform, plugin } from "./native";

export type NativeFiles = {
  /** Apre il menu di condivisione del telefono. "cancelled" se l'artigiano lo chiude senza scegliere. */
  share: (file: File) => Promise<"shared" | "cancelled">;
  /** Apre il file con l'app del telefono (per il PDF: il visualizzatore). */
  open: (file: File) => Promise<void>;
};

type WriteFile = (o: { name: string; data: string }) => Promise<{ uri: string }>;

export function nativeFiles(): NativeFiles | null {
  if (platform() === "web") return null;
  const write = method<Parameters<WriteFile>, Awaited<ReturnType<WriteFile>>>(plugin("CacheFiles"), "write");
  const share = method<[{ files: string[] }], unknown>(plugin("Share"), "share");
  const open = method<[{ filePath: string; contentType: string }], unknown>(plugin("FileOpener"), "open");
  if (!write || !share || !open) return null;

  async function save(file: File): Promise<string> {
    const { uri } = await write!({ name: safeName(file.name), data: await toBase64(file) });
    return uri;
  }

  return {
    async share(file) {
      const uri = await save(file);
      try {
        await share({ files: [uri] });
        return "shared";
      } catch (e) {
        if (isCancel(e)) return "cancelled";
        throw e;
      }
    },
    async open(file) {
      await open({ filePath: await save(file), contentType: file.type || "application/pdf" });
    },
  };
}

/** Il menu chiuso senza scegliere: Capacitor rifiuta con "Share canceled". */
export function isCancel(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  return /cancel/i.test(msg);
}

/** Nome del file senza caratteri che il telefono non accetta nei percorsi. */
export function safeName(name: string): string {
  const clean = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim();
  return clean || "Documento.pdf";
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}
