import { AuthPage } from "@/modules/auth/auth-page";
import { LoginForm } from "@/modules/auth/login-form";

export const metadata = { title: "Accedi · Cantiere" };

export default function LoginPage() {
  return (
    <AuthPage brand>
      <LoginForm />
    </AuthPage>
  );
}
