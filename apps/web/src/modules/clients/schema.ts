import { z } from "zod";
import { emailSchema } from "@/modules/auth/schema";

/** Campo facoltativo: stringa vuota -> null. */
const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null));

const optionalEmail = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.union([z.null(), emailSchema]));

/** Codice fiscale o partita IVA: maiuscolo e senza spazi; non si controlla il formato (anche esteri). */
const taxId = z
  .string()
  .optional()
  .transform((v) => (v ?? "").replace(/\s+/g, "").toUpperCase())
  .pipe(z.string().max(32))
  .transform((v) => (v ? v : null));

export const clientFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: optionalText,
  email: optionalEmail,
  notes: optionalText,
  /** L'indirizzo del cliente (residenza o sede), non per forza quello dei lavori. */
  address: optionalText.pipe(z.string().max(200).nullable()),
  tax_code: taxId,
  vat_number: taxId,
});

/** I campi del modulo cliente, nell'ordine del FormData. */
export const CLIENT_FIELDS = ["name", "phone", "email", "address", "tax_code", "vat_number", "notes"] as const;

export type ClientForm = z.infer<typeof clientFormSchema>;
