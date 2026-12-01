import { LoginForm } from "@/modules/auth/login-form";

export const metadata = { title: "Accedi · Cantiere" };

export default function LoginPage() {
  return (
    <main className="home">
      <h1>Accedi</h1>
      <LoginForm />
    </main>
  );
}
