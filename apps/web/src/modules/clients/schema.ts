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

export const clientFormSchema = z.object({
  name: z.string().trim().min(1),
  phone: optionalText,
  email: optionalEmail,
  notes: optionalText,
  address: z.string().trim().min(1),
});

export type ClientForm = z.infer<typeof clientFormSchema>;
