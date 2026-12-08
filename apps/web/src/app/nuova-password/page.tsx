import { AuthPage } from "@/modules/auth/auth-page";
import { NewPasswordForm } from "@/modules/auth/new-password-form";

export const metadata = { title: "Nuova password · Cantiere" };

export default function NewPasswordPage() {
  return (
    <AuthPage title="Nuova password" sub="Scegline una di almeno 8 caratteri." back="/app">
      <NewPasswordForm />
    </AuthPage>
  );
}
