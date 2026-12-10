import { AuthPage } from "@/modules/auth/auth-page";
import { SignupForm } from "@/modules/auth/signup-form";

export const metadata = { title: "Crea il tuo account · Dexsite" };

export default function SignupPage() {
  return (
    <AuthPage brandTitle title="Benvenuto in Dexsite" sub="Crea il tuo account: il nome dell'impresa va in testa a ogni preventivo.">
      <SignupForm />
    </AuthPage>
  );
}
