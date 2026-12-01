import Link from "next/link";
import { NewClientForm } from "@/modules/clients/new-client-form";

export const metadata = { title: "Nuovo cliente · Cantiere" };

export default function NewClientPage() {
  return (
    <main className="page">
      <Link href="/app/clienti" className="back">
        ← Clienti
      </Link>
      <h1>Nuovo cliente</h1>
      <NewClientForm />
    </main>
  );
}
