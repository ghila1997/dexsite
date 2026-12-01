import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** Almeno 8 caratteri. Nessuna trasformazione: la password non si tocca. */
export const passwordSchema = z.string().min(8);
