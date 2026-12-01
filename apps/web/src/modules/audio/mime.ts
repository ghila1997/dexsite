/** Formati in ordine di preferenza: Safari/iPhone registra mp4, Chrome/Android webm. */
const PREFERRED = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];

/** Primo formato supportato dal browser, o null se non ce n'e' nessuno. */
export function pickMimeType(isSupported: (type: string) => boolean): string | null {
  return PREFERRED.find((t) => isSupported(t)) ?? null;
}

/** Tipo senza parametri ("audio/webm;codecs=opus" -> "audio/webm"): e' quello accettato dal bucket. */
export function baseMime(mime: string): string {
  return mime.split(";")[0].trim().toLowerCase();
}

export function extensionFor(mime: string): string {
  switch (baseMime(mime)) {
    case "audio/mp4":
    case "audio/x-m4a":
    case "audio/aac":
      return "m4a";
    case "audio/webm":
      return "webm";
    case "audio/ogg":
      return "ogg";
    case "audio/mpeg":
      return "mp3";
    default:
      return "bin";
  }
}
