/**
 * Fattura elettronica dell'abbonamento con Fatture in Cloud (API v2). A ogni pagamento incassato da Stripe
 * (`invoice.paid`) si crea la fattura con i nostri dati di fatturazione e la si invia allo SDI.
 * Spento finche' mancano le variabili FIC_* (tappa 11): da provare con l'account vero prima di accenderlo.
 * Rete e database sono iniettati, cosi' la logica si prova senza.
 */
import type { BillingDetails } from "./fiscal";

export type FicEnv = { token: string; companyId: string; vatId: number; paymentAccountId: number | null };

/** Acceso solo con token, azienda e aliquota del forfettario configurati. */
export function ficEnv(env: Record<string, string | undefined>): FicEnv | null {
  const vatId = Number(env.FIC_VAT_ID);
  if (!env.FIC_ACCESS_TOKEN || !env.FIC_COMPANY_ID || !Number.isInteger(vatId) || vatId <= 0) return null;
  const pa = Number(env.FIC_PAYMENT_ACCOUNT_ID);
  return { token: env.FIC_ACCESS_TOKEN, companyId: env.FIC_COMPANY_ID, vatId, paymentAccountId: Number.isInteger(pa) && pa > 0 ? pa : null };
}

/** Sopra questa cifra una fattura senza IVA (forfettario) vuole la marca da bollo da 2 €. */
export const STAMP_THRESHOLD = 77.47;
export const STAMP_DUTY = 2;

export type InvoiceInput = {
  details: BillingDetails;
  /** Quanto ha pagato il cliente, in euro. */
  amount: number;
  /** Giorno del pagamento, AAAA-MM-GG (ora italiana). */
  date: string;
  /** "Abbonamento annuale" ecc., e il periodo pagato gia' scritto ("dal 22 dicembre 2026 al 21 dicembre 2027"). */
  label: string;
  period: string;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Il documento per Fatture in Cloud. Regime forfettario: aliquota a 0 (natura N2.2, configurata nell'account come FIC_VAT_ID);
 * sopra 77,47 € la marca da bollo da 2 € e' a carico del cliente ed e' compresa in quello che ha pagato, quindi il
 * totale della fattura torna uguale all'incasso. Da confermare col commercialista.
 */
export function buildInvoice(input: InvoiceInput, env: Pick<FicEnv, "vatId" | "paymentAccountId">) {
  const d = input.details;
  const stamp = input.amount > STAMP_THRESHOLD ? STAMP_DUTY : 0;
  const net = round2(input.amount - stamp);
  const company = d.kind === "company";
  return {
    data: {
      type: "invoice",
      date: input.date,
      currency: { id: "EUR" },
      language: { code: "it", name: "Italiano" },
      entity: {
        type: company ? "company" : "person",
        name: company ? d.companyName : `${d.firstName} ${d.lastName}`,
        ...(company ? {} : { first_name: d.firstName, last_name: d.lastName }),
        vat_number: company ? d.vatNumber : "",
        tax_code: d.taxCode || (company ? d.vatNumber : ""),
        address_street: d.addressLine,
        address_postal_code: d.postalCode,
        address_city: d.city,
        address_province: d.province,
        country: "Italia",
        // Senza codice e senza PEC lo SDI la mette nel cassetto fiscale: codice generico 0000000.
        ei_code: company && d.sdiCode ? d.sdiCode : "0000000",
        ...(company && d.pec ? { certified_email: d.pec } : {}),
      },
      e_invoice: true,
      ei_data: { payment_method: "MP08" },
      use_gross_prices: false,
      items_list: [{ name: `Cantiere · ${input.label}`, description: `Abbonamento ${input.period}`, qty: 1, net_price: net, vat: { id: env.vatId } }],
      ...(stamp ? { stamp_duty: stamp } : {}),
      payments_list: [
        {
          amount: round2(input.amount),
          due_date: input.date,
          paid_date: input.date,
          status: "paid",
          ...(env.paymentAccountId ? { payment_account: { id: env.paymentAccountId } } : {}),
        },
      ],
    },
  };
}

export type InvoiceRowState = { status: string; fic_document_id: number | null };

export type IssueDeps = {
  /** La riga della fattura per questo pagamento; la crea (pending) se non c'e'. Null se il pagamento non e' di nessun account. */
  claim(): Promise<(InvoiceRowState & { ownerId: string }) | null>;
  loadDetails(ownerId: string): Promise<BillingDetails | null>;
  input(details: BillingDetails): InvoiceInput;
  update(fields: Record<string, unknown>): Promise<void>;
  create(body: ReturnType<typeof buildInvoice>): Promise<{ id: number; number: string; pdf: string | null }>;
  send(documentId: number): Promise<void>;
};

export type IssueResult = "sent" | "already" | "no_owner" | "no_details";

/**
 * Emette e invia la fattura di un pagamento, una volta sola: se la fattura c'e' gia' (avviso ripetuto) si salta
 * la creazione e si ritenta solo l'invio. Un errore resta scritto sulla riga e viene rilanciato, cosi' Stripe
 * rimanda l'avviso e si riprova.
 */
export async function issueInvoice(deps: IssueDeps, env: Pick<FicEnv, "vatId" | "paymentAccountId">): Promise<IssueResult> {
  const row = await deps.claim();
  if (!row) return "no_owner";
  if (row.status === "sent") return "already";
  const details = await deps.loadDetails(row.ownerId);
  if (!details) {
    // Senza dati non si puo' fare: non si ritenta, si vede nella pagina e si sistema a mano.
    await deps.update({ status: "error", error: "Dati di fatturazione mancanti" });
    return "no_details";
  }
  try {
    let documentId = row.fic_document_id;
    if (!documentId) {
      const doc = await deps.create(buildInvoice(deps.input(details), env));
      documentId = doc.id;
      await deps.update({ status: "issued", fic_document_id: doc.id, fic_number: doc.number, pdf_url: doc.pdf, error: null });
    }
    await deps.send(documentId);
    await deps.update({ status: "sent", sdi_status: "sent", error: null });
    return "sent";
  } catch (e) {
    await deps.update({ status: row.fic_document_id ? "issued" : "error", error: e instanceof Error ? e.message.slice(0, 300) : "Errore" }).catch(() => {});
    throw e;
  }
}

const API = "https://api-v2.fattureincloud.it";

/** Le due chiamate a Fatture in Cloud: creare la fattura e inviarla allo SDI. */
export function ficClient(env: FicEnv, fetcher: typeof fetch = fetch) {
  const call = async (path: string, body: unknown) => {
    const res = await fetcher(`${API}/c/${env.companyId}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as { data?: Record<string, unknown>; error?: { message?: string } } | null;
    if (!res.ok) throw new Error(`Fatture in Cloud ${res.status}: ${json?.error?.message ?? "errore"}`);
    return json?.data ?? {};
  };
  return {
    async create(body: ReturnType<typeof buildInvoice>) {
      const d = await call("/issued_documents", body);
      return { id: Number(d.id), number: String(d.number ?? ""), pdf: typeof d.url === "string" ? d.url : null };
    },
    async send(documentId: number) {
      await call(`/issued_documents/${documentId}/e_invoice/send`, { data: {} });
    },
  };
}
