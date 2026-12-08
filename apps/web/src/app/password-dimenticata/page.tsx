import { AuthPage } from "@/modules/auth/auth-page";
import { ForgotForm } from "@/modules/auth/forgot-form";

export const metadata = { title: "Password dimenticata · Cantiere" };

export default function ForgotPage() {
  return (
    <AuthPage title="Password dimenticata" sub="Ti mandiamo un link per sceglierne una nuova.">
      <ForgotForm />
    </AuthPage>
  );
}
