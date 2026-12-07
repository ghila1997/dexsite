"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { filterClients, filterSites, toPickSites, type PickClientRef, type PickSite } from "./pick";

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

/** Oltre questo numero di cantieri compare la ricerca. */
const SEARCH_FROM = 6;

type PickerProps = {
  data: PickData;
  onClose: () => void;
  /** Cosa fare col cantiere scelto (o appena creato). Un messaggio d'errore se non riesce. */
  onPick: (siteId: string) => Promise<string | null>;
  title?: string;
  /** Pagina "Nuovo cliente" (es. con il sopralluogo da assegnare). */
  newClientHref?: string;
};

/**
 * Scelta del cantiere: una riga per cantiere ("Anna · Via Olona, 13"), i piu' recenti in cima: un tocco e fatto.
 * In fondo "Nuovo cliente" e "Altro indirizzo di un cliente" (si sceglie il cliente, si scrive l'indirizzo).
 */
export function SitePickerSheet({ data, onClose, onPick, title: firstTitle = "Di quale cantiere?", newClientHref = "/app/clienti/nuovo" }: PickerProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Altro indirizzo: prima il cliente, poi l'indirizzo.
  const [step, setStep] = useState<"sites" | "client" | "address">("sites");
  const [client, setClient] = useState<PickClientRef | null>(null);
  const [address, setAddress] = useState("");

  async function start(siteId: string) {
    setError(null);
    setBusy(siteId);
    const err = await onPick(siteId);
    if (err) {
      setBusy(null);
      setError(err);
    }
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

  function go(next: "sites" | "client") {
    setError(null);
    setQuery("");
    setStep(next);
  }

  const title = step === "sites" ? firstTitle : step === "client" ? "Di quale cliente?" : "Nuovo indirizzo";
  const searchable = step === "sites" ? data.sites.length > SEARCH_FROM : step === "client" ? data.clients.length > SEARCH_FROM : false;

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="row">
        {step !== "sites" && (
          <button type="button" className="cb" aria-label="Indietro" onClick={() => (step === "address" ? setStep("client") : go("sites"))}>
            <Icon name="back" />
          </button>
        )}
        <h2>{title}</h2>
      </div>

      {searchable && (
        <div className="search">
          <Icon name="search" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={step === "sites" ? "Cerca cliente o indirizzo" : "Cerca un cliente"}
            aria-label="Cerca"
          />
        </div>
      )}

      {step === "sites" && (
        <>
          {data.sites.length === 0 ? (
            <p className="muted">Nessun cantiere ancora.</p>
          ) : (
            <ul className="rows pick-list">
              {filterSites(data.sites, query).map((s) => (
                <li key={s.id}>
                  <button type="button" className="row-open" onClick={() => void start(s.id)} disabled={busy !== null}>
                    <Icon name="pin" size={18} />
                    <span className="row-text">
                      <span className="row-title">{s.clientName}</span>
                      <span className="row-sub">{s.address}</span>
                    </span>
                    <span className="muted">{busy === s.id ? "…" : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="pick-foot">
            <Link href={newClientHref} className="btn">
              <Icon name="plus" size={18} /> Nuovo cliente
            </Link>
            {data.clients.length > 0 && (
              <button type="button" className="link-btn" onClick={() => go("client")}>
                Altro indirizzo di un cliente
              </button>
            )}
          </div>
        </>
      )}

      {step === "client" && (
        <ul className="rows pick-list">
          {filterClients(data.clients, query).map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="row-open"
                onClick={() => {
                  setClient(c);
                  setAddress("");
                  setError(null);
                  setStep("address");
                }}
              >
                <span className="row-text">
                  <span className="row-title">{c.name}</span>
                </span>
                <Icon name="next" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === "address" && client && (
        <form className="form" onSubmit={(e) => void addSite(e)} noValidate>
          <label>
            Indirizzo del nuovo cantiere di {client.name}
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
