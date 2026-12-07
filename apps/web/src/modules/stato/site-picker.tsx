"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { filterPickClients, toPickClients, toPickSites, type PickClient, type PickClientRef, type PickSite } from "./pick";

export type PickData = { sites: PickSite[]; clients: PickClientRef[] };

/** Cantieri (con il cliente) e clienti, letti al tocco del microfono. */
export async function loadPickData(): Promise<PickData | null> {
  const supabase = createClient();
  const [{ data: sites, error }, { data: clients, error: err2 }] = await Promise.all([
    supabase.from("sites").select("id, address, created_at, clients(id, name), inspections(started_at)"),
    supabase.from("clients").select("id, name").order("name"),
  ]);
  if (error || err2) return null;
  return { sites: toPickSites(sites ?? []), clients: clients ?? [] };
}

type PickerProps = {
  data: PickData;
  onClose: () => void;
  /** Cosa fare col cantiere scelto (o appena creato). Un messaggio d'errore se non riesce. */
  onPick: (siteId: string) => Promise<string | null>;
  title?: string;
  /** Pagina "Nuovo cliente" (es. con il sopralluogo da assegnare). */
  newClientHref?: string;
  /** Apre direttamente sui cantieri di questo cliente (es. nominato nel vocale, con piu' cantieri). */
  startClientId?: string;
  /** Con `startClientId`: apre sul nuovo cantiere di quel cliente. */
  startNewSite?: boolean;
  /** Indirizzo gia' scritto nel nuovo cantiere (detto nel vocale). */
  startAddress?: string;
};

/**
 * Scelta del cantiere in due passi, il secondo solo se serve: prima il cliente (ricerca sempre presente, i piu'
 * usati in cima); un cliente con un solo cantiere si sceglie con un tocco, con piu' cantieri si sceglie quale o se
 * ne aggiunge uno. Il "+" sulla riga aggiunge un cantiere a quel cliente. In fondo "Nuovo cliente".
 */
export function SitePickerSheet({
  data,
  onClose,
  onPick,
  title: firstTitle = "Di quale cantiere?",
  newClientHref = "/app/clienti/nuovo",
  startClientId,
  startNewSite = false,
  startAddress = "",
}: PickerProps) {
  const clients = useMemo(() => toPickClients(data.sites, data.clients), [data]);
  const startClient = startClientId ? (clients.find((c) => c.id === startClientId) ?? null) : null;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [client, setClient] = useState<PickClient | null>(startClient);
  const [step, setStep] = useState<"clients" | "sites" | "address">(startClient ? (startNewSite ? "address" : "sites") : "clients");
  const [address, setAddress] = useState(startAddress);

  async function start(siteId: string) {
    setError(null);
    setBusy(siteId);
    const err = await onPick(siteId);
    if (err) {
      setBusy(null);
      setError(err);
    }
  }

  function choose(c: PickClient) {
    setError(null);
    setClient(c);
    // Un solo cantiere: e' quello, senza un passo in piu'.
    if (c.sites.length === 1) return void start(c.sites[0].id);
    setAddress("");
    setStep(c.sites.length === 0 ? "address" : "sites");
  }

  function newSite(c: PickClient) {
    setError(null);
    setClient(c);
    setAddress("");
    setStep("address");
  }

  async function addSite(e: FormEvent) {
    e.preventDefault();
    if (!client) return;
    setError(null);
    const value = address.trim();
    if (!value) return setError("Scrivi l'indirizzo del nuovo cantiere.");
    setBusy("new");
    const { data: row, error: err } = await createClient().from("sites").insert({ client_id: client.id, address: value }).select("id").single();
    if (err || !row) {
      setBusy(null);
      return setError("Non riesco a salvare il cantiere. Riprova.");
    }
    await start(row.id);
  }

  function back() {
    setError(null);
    if (step === "address" && client && client.sites.length > 1) return setStep("sites");
    setStep("clients");
  }

  const title = step === "clients" ? firstTitle : step === "sites" ? `Quale cantiere di ${client?.name}?` : `Nuovo cantiere di ${client?.name}`;

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="row">
        {step !== "clients" && (
          <button type="button" className="cb" aria-label="Indietro" onClick={back}>
            <Icon name="back" />
          </button>
        )}
        <h2>{title}</h2>
      </div>

      {step === "clients" && (
        <>
          {clients.length > 0 && (
            <div className="search">
              <Icon name="search" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca cliente o indirizzo" aria-label="Cerca cliente" />
            </div>
          )}
          {clients.length === 0 ? (
            <p className="muted">Nessun cliente ancora.</p>
          ) : (
            <ul className="rows pick-list">
              {filterPickClients(clients, query).map((c) => (
                <li key={c.id} className="pick-row">
                  <button type="button" className="row-open" onClick={() => choose(c)} disabled={busy !== null}>
                    <Icon name="pin" size={18} />
                    <span className="row-text">
                      <span className="row-title">{c.name}</span>
                      <span className="row-sub">
                        {c.sites.length === 0
                          ? "Nessun cantiere"
                          : c.sites.length === 1
                            ? c.sites[0].address
                            : `${c.sites.length} cantieri · ${c.sites[0].address}`}
                      </span>
                    </span>
                    <span className="muted">{busy === c.sites[0]?.id ? "…" : ""}</span>
                  </button>
                  <button type="button" className="cb" aria-label={`Nuovo cantiere di ${c.name}`} onClick={() => newSite(c)} disabled={busy !== null}>
                    <Icon name="plus" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="pick-foot">
            <Link href={newClientHref} className="btn">
              <Icon name="plus" size={18} /> Nuovo cliente
            </Link>
          </div>
        </>
      )}

      {step === "sites" && client && (
        <>
          <ul className="rows pick-list">
            {client.sites.map((s) => (
              <li key={s.id}>
                <button type="button" className="row-open" onClick={() => void start(s.id)} disabled={busy !== null}>
                  <Icon name="pin" size={18} />
                  <span className="row-text">
                    <span className="row-title">{s.address}</span>
                  </span>
                  <span className="muted">{busy === s.id ? "…" : ""}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn ghost" onClick={() => newSite(client)} disabled={busy !== null}>
            <Icon name="plus" size={18} /> Nuovo cantiere
          </button>
        </>
      )}

      {step === "address" && client && (
        <form className="form" onSubmit={(e) => void addSite(e)} noValidate>
          <label>
            Indirizzo del nuovo cantiere
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Via, numero, città" autoComplete="street-address" />
          </label>
          <button type="submit" className="btn" disabled={busy !== null}>
            {busy ? "Salvataggio…" : "Conferma"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </Sheet>
  );
}
