import Link from "next/link";

export default function Home() {
  return (
    <main className="center-page">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          C
        </span>
        <h1>Cantiere</h1>
        <p className="muted">Dal sopralluogo al preventivo, parlando.</p>
      </div>
      <Link className="button" href="/login">
        Accedi
      </Link>
    </main>
  );
}
