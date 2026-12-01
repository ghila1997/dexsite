import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** Codice a 6 cifre; gli spazi (es. "123 456") vengono ignorati. */
export const codeSchema = z
  .string()
  .transform((s) => s.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/));
