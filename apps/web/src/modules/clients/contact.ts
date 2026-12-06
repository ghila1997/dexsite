/** Numero per WhatsApp: solo cifre; un numero italiano senza prefisso prende il 39. */
export function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "");
  const plus = digits.startsWith("+") || digits.startsWith("00");
  const n = digits.replace(/^\+|^00/, "").replace(/\D/g, "");
  if (n.length < 8) return null;
  return plus ? n : n.startsWith("39") && n.length >= 11 ? n : `39${n}`;
}

/** Numero da comporre (tel:): solo cifre e il + iniziale. */
export function telNumber(phone: string): string | null {
  const t = phone.trim();
  const n = (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
  return n.replace("+", "").length >= 6 ? n : null;
}

/** Iniziali del cliente (due al massimo). */
export function clientInitials(name: string): string {
  const words = name.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  return words.slice(0, 2).map((w) => Array.from(w)[0]!.toUpperCase()).join("") || "?";
}
