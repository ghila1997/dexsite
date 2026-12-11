"use client";

import { notFound, useParams } from "next/navigation";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { BackButton } from "@/modules/aspetto/back-button";
import { Icon } from "@/modules/aspetto/icons";
import { clientsQuery, overviewQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { InspectionLink, usePrefetchInspections } from "@/modules/memoria/prefetch";
import { formatEuro } from "@/modules/prezzi/format";
import { mapsUrl } from "@/modules/stato/location";
import type { Job } from "@/modules/stato/overview";
import { addressChoices, defaultAddress, uniqueAddresses } from "@/modules/stato/pick";
import { overviewFrom } from "@/modules/stato/rows";
import { relativeDay } from "@/modules/stato/status";
import { StatusPill } from "@/modules/stato/status-pill";
import { SwipeJobList } from "@/modules/stato/swipe-jobs";
import { clientInitials, telNumber, whatsappNumber } from "./contact";
import { EditClientButton } from "./edit-client";
import { StartInspectionButton } from "./start-inspection-button";
import { clientTotals, workAddresses } from "./summary";

/**
 * La scheda del cliente disegnata sul telefono: il cliente viene dall'elenco Clienti e i suoi lavori dai sopralluoghi
 * della Home, gia' in memoria. Si apre senza un'altra lettura.
 */
export function ClientScreen() {
  const { id } = useParams<{ id: string }>();
  const valid = z.uuid().safeParse(id).success;
  const clientsRes = useQuery(clientsQuery);
  const overviewRes = useQuery(overviewQuery);
  const rows = overviewRes.data;
  const overview = useMemo(() => (rows ? overviewFrom(rows) : null), [rows]);
  // Le schede dei lavori di questo cliente si preparano in sottofondo.
  usePrefetchInspections(useMemo(() => overview?.jobs.filter((j) => j.clientId === id).map((j) => j.inspectionId) ?? [], [overview, id]));

  if (!valid) notFound();
  if (!clientsRes.data || !overview) return <Waiting error={(clientsRes.isError && !clientsRes.data) || (overviewRes.isError && !rows)} />;
  const client = clientsRes.data.find((c) => c.id === id);
  if (!client) notFound();

  const now = new Date();
  const jobs = overview.jobs.filter((j) => j.clientId === client.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const totals = clientTotals(jobs);
  const addresses = { address: client.address, used: uniqueAddresses(jobs.map((j) => j.address)) };
  const places = workAddresses(client.address, jobs);
  const fiscal = [client.tax_code && `C.F. ${client.tax_code}`, client.vat_number && `P.IVA ${client.vat_number}`].filter(Boolean).join(" · ");
  const tel = client.phone ? telNumber(client.phone) : null;
  const wa = client.phone ? whatsappNumber(client.phone) : null;
  const mail = client.email?.trim() || null;

  return (
    <>
      <header className="topbar">
        <BackButton fallback="/app/clienti" />
        <span className="push" />
        <EditClientButton client={client} />
      </header>

      <section className="client-hero">
        <span className="avatar big ring" aria-hidden="true">
          {clientInitials(client.name)}
        </span>
        <div className="client-id">
          <h1>{client.name}</h1>
          <span className="muted">{[client.phone, client.email].filter(Boolean).join(" · ") || "Nessun contatto salvato"}</span>
          {client.address && (
            <a className="muted map-link" href={mapsUrl({ address: client.address }) ?? undefined} target="_blank" rel="noopener noreferrer">
              {client.address}
            </a>
          )}
          {fiscal && <span className="muted">{fiscal}</span>}
        </div>
        <div className="contact-acts">
          <ContactAct href={tel ? `tel:${tel}` : null} icon="phone" label="Chiama" primary />
          <ContactAct href={wa ? `https://wa.me/${wa}` : null} icon="chat" label="WhatsApp" external />
          <ContactAct href={mail ? `mailto:${mail}` : null} icon="mail" label="Email" />
        </div>
      </section>

      {jobs.length > 0 && (
        <div className="client-stats">
          <div className="tile">
            <strong className="num warn-text">{formatEuro(totals.waiting)}</strong>
            <span className="muted">in attesa</span>
          </div>
          <div className="tile">
            <strong className="num ok-text">{formatEuro(totals.won)}</strong>
            <span className="muted">lavori presi</span>
          </div>
          <div className="tile">
            <strong className="num">{totals.quotes}</strong>
            <span className="muted">preventivi</span>
          </div>
        </div>
      )}

      {client.notes && (
        <p className="tile client-notes">
          <strong>Note</strong> · {client.notes}
        </p>
      )}

      {places.length > 0 && (
        <section className="tile stack" aria-label="Indirizzi dei lavori">
          <strong>Indirizzi dei lavori</strong>
          <ul className="rows">
            {places.map((p) => (
              <li key={p.address}>
                <a className="row-open" href={mapsUrl({ address: p.address }) ?? undefined} target="_blank" rel="noopener noreferrer">
                  <span className="here-pin" aria-hidden="true">
                    <Icon name="pin" size={18} />
                  </span>
                  <span className="row-text">
                    <span className="row-title">{p.address}</span>
                    <span className="row-sub">
                      {[p.ownAddress ? "Indirizzo del cliente" : null, p.jobs === 0 ? "nessun sopralluogo" : p.jobs === 1 ? "1 sopralluogo" : `${p.jobs} sopralluoghi`]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="map-go">Maps</span>
                </a>
              </li>
            ))}
          </ul>
          {places.length > 1 && <span className="muted small-note">Ogni sopralluogo tiene il suo indirizzo: aprine uno nuovo e scegli dove.</span>}
        </section>
      )}

      <section className="tile stack">
        <strong>Sopralluoghi</strong>
        {jobs.length > 0 ? (
          <SwipeJobList
            className="rows"
            jobs={jobs.map((j) => ({
              id: j.inspectionId,
              question: `Eliminare «${j.title ?? "Sopralluogo"}»?`,
              content: <JobLine job={j} now={now} />,
            }))}
          />
        ) : (
          <span className="muted">Nessun sopralluogo.</span>
        )}
        <StartInspectionButton clientId={client.id} initial={defaultAddress(addresses)} choices={addressChoices(addresses)} />
      </section>
    </>
  );
}

function ContactAct({ href, icon, label, primary, external }: { href: string | null; icon: "phone" | "chat" | "mail"; label: string; primary?: boolean; external?: boolean }) {
  const circle = (
    <span className={primary ? "contact-circle acc" : "contact-circle"}>
      <Icon name={icon} size={22} />
    </span>
  );
  if (!href)
    return (
      <span className="contact-act off" aria-disabled="true" title={`${label}: dato mancante`}>
        {circle}
        {label}
      </span>
    );
  return (
    <a className="contact-act" href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {circle}
      {label}
    </a>
  );
}

function jobSub(j: Job, now: Date): { text: string; warn: boolean } {
  if (j.processing) return { text: "vocale in elaborazione", warn: false };
  if (j.followUp) return { text: `Inviato ${j.daysSinceSent} giorni fa, nessuna risposta`, warn: true };
  if (j.status === "sent" && j.sentAt) return { text: `Inviato ${relativeDay(j.sentAt, now)}`, warn: false };
  if ((j.status === "accepted" || j.status === "lost") && j.decidedAt)
    return { text: `${j.status === "accepted" ? "Accettato" : "Rifiutato"} ${relativeDay(j.decidedAt, now)}`, warn: false };
  return { text: j.itemCount === 1 ? "1 riga" : `${j.itemCount} righe`, warn: false };
}

function JobLine({ job: j, now }: { job: Job; now: Date }) {
  const sub = jobSub(j, now);
  return (
    <InspectionLink inspectionId={j.inspectionId} className="row-open">
        <span className="row-text">
          <span className={j.titleProvisional ? "row-title job-title provisional" : "row-title"}>{j.title ?? "Sopralluogo"}</span>
          <span className={sub.warn ? "row-sub warn-text" : "row-sub"}>
            {[j.address || null, new Date(j.startedAt).toLocaleDateString("it-IT", { day: "numeric", month: "short" }), sub.text].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="job-side">
          <span className="num">{j.total !== null ? formatEuro(j.total) : "—"}</span>
          <StatusPill status={j.status} />
        </span>
      </InspectionLink>
  );
}
