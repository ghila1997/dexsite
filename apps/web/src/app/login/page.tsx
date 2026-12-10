import { AuthPage } from "@/modules/auth/auth-page";
import { LoginForm } from "@/modules/auth/login-form";

export const metadata = { title: "Accedi · Dexsite" };

export default function LoginPage() {
  return (
    <AuthPage brand>
      <LoginForm />
    </AuthPage>
  );
}
