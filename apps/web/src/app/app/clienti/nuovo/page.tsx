import Link from "next/link";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Icon } from "@/modules/aspetto/icons";
import { NewClientForm } from "@/modules/clients/new-client-form";

export const metadata = { title: "Nuovo cliente · Cantiere" };

export default function NewClientPage() {
  return (
    <main className="page">
      <header className="topbar">
        <Link href="/app/clienti" className="cb" aria-label="Indietro: Clienti">
          <Icon name="back" />
        </Link>
        <div className="ttl">Nuovo cliente</div>
        <span className="cb-space" />
      </header>
      <div className="tile">
        <NewClientForm />
      </div>
      <BottomNav active="clienti" />
    </main>
  );
}
