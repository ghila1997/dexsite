import { AddressField } from "@/modules/stato/address-input";
import { clientFormSchema, CLIENT_FIELDS } from "./schema";

export type ClientValues = {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  tax_code?: string | null;
  vat_number?: string | null;
  notes?: string | null;
};

/** I campi del cliente, uguali in "Nuovo cliente" e "Modifica cliente". Solo il nome e' obbligatorio. */
export function ClientFields({ values }: { values?: ClientValues }) {
  const v = values ?? {};
  return (
    <>
      <label>
        Nome
        <input name="name" defaultValue={v.name ?? ""} autoComplete="off" maxLength={120} required />
      </label>
      <div className="fields">
        <label>
          Telefono
          <input name="phone" defaultValue={v.phone ?? ""} type="tel" inputMode="tel" autoComplete="off" />
        </label>
        <label>
          Email
          <input name="email" defaultValue={v.email ?? ""} type="email" inputMode="email" autoComplete="off" />
        </label>
      </div>
      <label>
        Indirizzo del cliente
        <AddressField name="address" defaultValue={v.address ?? ""} placeholder="Residenza o sede" />
      </label>
      <div className="fields">
        <label>
          Codice fiscale
          <input name="tax_code" defaultValue={v.tax_code ?? ""} autoComplete="off" autoCapitalize="characters" maxLength={32} />
        </label>
        <label>
          Partita IVA
          <input name="vat_number" defaultValue={v.vat_number ?? ""} inputMode="numeric" autoComplete="off" maxLength={32} />
        </label>
      </div>
      <label>
        Note
        <textarea name="notes" rows={3} defaultValue={v.notes ?? ""} placeholder="Orari, accesso, preferenze…" />
      </label>
    </>
  );
}

/** Legge e controlla il modulo; il messaggio d'errore in italiano se qualcosa non va. */
export function readClientForm(form: HTMLFormElement): { ok: true; data: ReturnType<typeof clientFormSchema.parse> } | { ok: false; error: string } {
  const f = new FormData(form);
  const parsed = clientFormSchema.safeParse(Object.fromEntries(CLIENT_FIELDS.map((k) => [k, String(f.get(k) ?? "")])));
  if (parsed.success) return { ok: true, data: parsed.data };
  const fields = new Set(parsed.error.issues.map((i) => String(i.path[0])));
  if (fields.has("name")) return { ok: false, error: "Il nome è obbligatorio." };
  if (fields.has("email")) return { ok: false, error: "L'email non è valida." };
  return { ok: false, error: "Controlla i dati inseriti." };
}
