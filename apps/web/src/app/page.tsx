import Link from "next/link";

export default function Home() {
  return (
    <main className="home">
      <h1>Cantiere</h1>
      <p>Dal sopralluogo al preventivo, parlando.</p>
      <Link className="button" href="/login">
        Accedi
      </Link>
    </main>
  );
}
