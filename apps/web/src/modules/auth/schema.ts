import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** Almeno 8 caratteri. Nessuna trasformazione: la password non si tocca. */
export const passwordSchema = z.string().min(8);

/** Registrazione: nome, cognome e dati dell'impresa finiscono nel profilo (trigger handle_new_user). */
export const signupSchema = z.object({
  firstName: z.string().trim().min(1, "Scrivi il tuo nome.").max(40, "Nome troppo lungo (max 40 caratteri)."),
  lastName: z.string().trim().min(1, "Scrivi il tuo cognome.").max(60, "Cognome troppo lungo (max 60 caratteri)."),
  businessName: z.string().trim().min(1, "Scrivi il nome dell'impresa.").max(100, "Nome troppo lungo (max 100 caratteri)."),
  phone: z
    .string()
    .trim()
    .max(40, "Numero troppo lungo.")
    .transform((v) => v || null),
  email: emailSchema,
  password: passwordSchema,
  terms: z.literal(true, "Per continuare accetta privacy e condizioni d'uso."),
});

/** Come arriva dal modulo: la spunta puo' essere ancora tolta. */
export type SignupInput = Omit<z.input<typeof signupSchema>, "terms"> & { terms: boolean };

/** Il primo messaggio da mostrare per un modulo di registrazione non valido, o null se e' valido. */
export function signupError(input: SignupInput): string | null {
  const r = signupSchema.safeParse(input);
  if (r.success) return null;
  const issue = r.error.issues[0];
  const field = issue?.path[0];
  if (field === "email") return "Inserisci un'email valida.";
  if (field === "password") return "La password deve avere almeno 8 caratteri.";
  return issue?.message ?? "Controlla i dati inseriti.";
}
