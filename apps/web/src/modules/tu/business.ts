/** Iniziali per il cerchio del profilo: dal nome dell'impresa, altrimenti dall'email. */
export function initials(businessName: string | null | undefined, email: string | null | undefined): string {
  const words = (businessName ?? "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length >= 2) return (first(words[0]) + first(words[1])).toUpperCase();
  if (words.length === 1) return Array.from(words[0].replace(/[^\p{L}\p{N}]/gu, "")).slice(0, 2).join("").toUpperCase();
  const e = (email ?? "").replace(/[^\p{L}\p{N}]/gu, "");
  return Array.from(e).slice(0, 2).join("").toUpperCase() || "?";
}

function first(w: string): string {
  return Array.from(w.replace(/[^\p{L}\p{N}]/gu, ""))[0] ?? "";
}

export type BusinessFields = {
  first_name: string | null;
  last_name: string | null;
  business_name: string | null;
  vat_number: string | null;
  phone: string | null;
  contact_email: string | null;
  address: string | null;
};

const LIMITS = { first_name: 40, last_name: 60, business_name: 100, vat_number: 20, phone: 40, contact_email: 120, address: 200 } as const;

/** Ripulisce il modulo "La tua impresa": spazi tolti, vuoto = null, lunghezze e email controllate. */
export function parseBusiness(input: Record<string, string>): { ok: true; value: BusinessFields } | { ok: false; error: string } {
  const out = {} as BusinessFields;
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const v = (input[key] ?? "").trim();
    if (v.length > LIMITS[key]) return { ok: false, error: "Un campo è troppo lungo." };
    out[key] = v === "" ? null : v;
  }
  if (out.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.contact_email)) {
    return { ok: false, error: "Email non valida." };
  }
  return { ok: true, value: out };
}

/** Solo PNG e JPG: il generatore del PDF non legge il WEBP. */
export const LOGO_TYPES = ["image/png", "image/jpeg"] as const;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

export function logoExt(mime: string): "png" | "jpg" | null {
  return mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : null;
}
