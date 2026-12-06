import { LoginForm } from "@/modules/auth/login-form";

export const metadata = { title: "Accedi · Cantiere" };

export default function LoginPage() {
  return (
    <main className="center-page">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          C
        </span>
        <h1>Cantiere</h1>
        <p className="muted">Dal sopralluogo al preventivo, parlando.</p>
      </div>
      <div className="tile auth-tile">
        <LoginForm />
      </div>
    </main>
  );
}
