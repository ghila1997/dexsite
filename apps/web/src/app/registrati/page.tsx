import { AuthPage } from "@/modules/auth/auth-page";
import { SignupForm } from "@/modules/auth/signup-form";

export const metadata = { title: "Crea il tuo account · Cantiere" };

export default function SignupPage() {
  return (
    <AuthPage title="Crea il tuo account" sub="Il nome dell'impresa va in testa a ogni preventivo.">
      <SignupForm />
    </AuthPage>
  );
}
