/**
 * Dati di fatturazione dell'abbonamento: chi riceve la fattura elettronica. Regole e controlli senza rete,
 * cosi' si provano da soli. Azienda o professionista (partita IVA) oppure privato (solo codice fiscale).
 */

export type BillingKind = "company" | "person";

export type BillingDetails = {
  kind: BillingKind;
  companyName: string;
  firstName: string;
  lastName: string;
  vatNumber: string;
  taxCode: string;
  addressLine: string;
  postalCode: string;
  city: string;
  province: string;
  sdiCode: string;
  pec: string;
};

export type BillingField = Exclude<keyof BillingDetails, "kind">;

export const EMPTY_DETAILS: BillingDetails = {
  kind: "company",
  companyName: "",
  firstName: "",
  lastName: "",
  vatNumber: "",
  taxCode: "",
  addressLine: "",
  postalCode: "",
  city: "",
  province: "",
  sdiCode: "",
  pec: "",
};

/** Partita IVA italiana: 11 cifre con la cifra di controllo giusta. */
export function validVat(v: string): boolean {
  if (!/^\d{11}$/.test(v)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const d = Number(v[i]);
    if (i % 2 === 0) sum += d;
    else sum += d * 2 > 9 ? d * 2 - 9 : d * 2;
  }
  return (10 - (sum % 10)) % 10 === Number(v[10]);
}

const ODD: Record<string, number> = {
  "0": 1, "1": 0, "2": 5, "3": 7, "4": 9, "5": 13, "6": 15, "7": 17, "8": 19, "9": 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18,
  N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
};

/** Codice fiscale di una persona: 16 caratteri nella forma giusta (anche con le lettere al posto dei numeri) e il carattere di controllo. */
export function validPersonTaxCode(v: string): boolean {
  if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(v)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    const c = v[i];
    sum += i % 2 === 0 ? ODD[c] : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 65;
  }
  return String.fromCharCode(65 + (sum % 26)) === v[15];
}

/** Codice fiscale di un'azienda o professionista: quello della persona (ditta individuale) o 11 cifre come una partita IVA. */
export function validCompanyTaxCode(v: string): boolean {
  return validPersonTaxCode(v) || validVat(v);
}

const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const compact = (s: unknown) => String(s ?? "").replace(/[\s.\-/]/g, "").toUpperCase();

/** I campi del modulo, puliti: spazi tolti, maiuscole dove servono, "IT" davanti alla partita IVA tolto. */
export function readBillingForm(form: FormData | null): BillingDetails {
  const get = (k: string) => form?.get(k);
  return {
    kind: get("kind") === "person" ? "person" : "company",
    companyName: clean(get("company_name"), 120),
    firstName: clean(get("first_name"), 60),
    lastName: clean(get("last_name"), 60),
    vatNumber: compact(get("vat_number")).replace(/^IT/, ""),
    taxCode: compact(get("tax_code")),
    addressLine: clean(get("address_line"), 120),
    postalCode: compact(get("postal_code")),
    city: clean(get("city"), 80),
    province: compact(get("province")).slice(0, 2),
    sdiCode: compact(get("sdi_code")),
    pec: clean(get("pec"), 120).toLowerCase(),
  };
}

export type BillingErrors = Partial<Record<BillingField, string>>;

/** Cosa non va, campo per campo, in parole semplici. Vuoto se si puo' salvare. */
export function billingErrors(d: BillingDetails): BillingErrors {
  const e: BillingErrors = {};
  if (d.kind === "company") {
    if (!d.companyName) e.companyName = "Scrivi il nome dell'impresa come sulla partita IVA.";
    if (!d.vatNumber) e.vatNumber = "Serve la partita IVA.";
    else if (!/^\d{11}$/.test(d.vatNumber)) e.vatNumber = "La partita IVA ha 11 cifre.";
    else if (!validVat(d.vatNumber)) e.vatNumber = "Questa partita IVA non esiste: controlla le cifre.";
    if (d.taxCode && !validCompanyTaxCode(d.taxCode)) e.taxCode = "Codice fiscale non valido: 16 caratteri, o 11 cifre per una società.";
    if (d.sdiCode && !/^[A-Z0-9]{7}$/.test(d.sdiCode)) e.sdiCode = "Il codice destinatario ha 7 caratteri.";
  } else {
    if (!d.firstName) e.firstName = "Serve il nome.";
    if (!d.lastName) e.lastName = "Serve il cognome.";
    if (!d.taxCode) e.taxCode = "Serve il codice fiscale.";
    else if (d.taxCode.length !== 16) e.taxCode = `Il codice fiscale ha 16 caratteri: ${d.taxCode.length > 16 ? "ce ne sono di più" : 16 - d.taxCode.length === 1 ? "ne manca 1" : `ne mancano ${16 - d.taxCode.length}`}.`;
    else if (!validPersonTaxCode(d.taxCode)) e.taxCode = "Questo codice fiscale non torna: controlla lettere e numeri.";
  }
  if (d.pec && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.pec)) e.pec = "Indirizzo PEC non valido.";
  if (!d.addressLine) e.addressLine = "Serve l'indirizzo (via e numero).";
  if (!/^\d{5}$/.test(d.postalCode)) e.postalCode = "5 cifre.";
  if (!d.city) e.city = "Serve la città.";
  if (!/^[A-Z]{2}$/.test(d.province)) e.province = "Sigla, es. CE.";
  return e;
}

type Row = {
  kind: string;
  company_name: string | null;
  first_name: string | null;
  last_name: string | null;
  vat_number: string | null;
  tax_code: string | null;
  address_line: string;
  postal_code: string;
  city: string;
  province: string;
  sdi_code: string | null;
  pec: string | null;
};

const orNull = (s: string) => (s ? s : null);

/** Per il database: i campi dell'altro tipo (azienda o privato) si svuotano. */
export function toRow(d: BillingDetails): Row {
  const company = d.kind === "company";
  return {
    kind: d.kind,
    company_name: company ? orNull(d.companyName) : null,
    first_name: company ? null : orNull(d.firstName),
    last_name: company ? null : orNull(d.lastName),
    vat_number: company ? orNull(d.vatNumber) : null,
    tax_code: orNull(d.taxCode),
    address_line: d.addressLine,
    postal_code: d.postalCode,
    city: d.city,
    province: d.province,
    sdi_code: company ? orNull(d.sdiCode) : null,
    pec: company ? orNull(d.pec) : null,
  };
}

export function fromRow(r: Row): BillingDetails {
  return {
    kind: r.kind === "person" ? "person" : "company",
    companyName: r.company_name ?? "",
    firstName: r.first_name ?? "",
    lastName: r.last_name ?? "",
    vatNumber: r.vat_number ?? "",
    taxCode: r.tax_code ?? "",
    addressLine: r.address_line,
    postalCode: r.postal_code,
    city: r.city,
    province: r.province,
    sdiCode: r.sdi_code ?? "",
    pec: r.pec ?? "",
  };
}

/** Il nome che va in fattura. */
export function billingName(d: BillingDetails): string {
  return d.kind === "company" ? d.companyName : `${d.firstName} ${d.lastName}`.trim();
}

/** Le righe sotto il nome, come stanno sulla fattura. */
export function billingLines(d: BillingDetails): string[] {
  const ids =
    d.kind === "company"
      ? [`P.IVA ${d.vatNumber}`, d.sdiCode ? `SDI ${d.sdiCode}` : d.pec ? `PEC ${d.pec}` : ""]
      : [`C.F. ${d.taxCode}`];
  return [`${d.addressLine}, ${d.postalCode} ${d.city} (${d.province})`, ids.filter(Boolean).join(" · ")];
}

/** Dai dati dell'impresa (Impostazioni › La tua impresa), per non far riscrivere quello che c'e' gia'. */
export function prefillFromProfile(p: { business_name: string | null; vat_number: string | null } | null): BillingDetails {
  return { ...EMPTY_DETAILS, companyName: p?.business_name ?? "", vatNumber: compact(p?.vat_number).replace(/^IT/, "") };
}
