import type { Database } from "@/lib/supabase/database.types";
import { laborTotalOf, rowToDocItem } from "@/modules/documento/rows";
import { buildClientQuote, internalTotals } from "@/modules/preventivo/build";
import { settingsFor, type ProfilePricing } from "@/modules/preventivo/settings";
import { jobTitle, provisionalTitle } from "./title";
import { daysSince, needsFollowUp, toLostReason, toStatus, type LostReason, type QuoteStatus } from "./status";

type ItemRow = Database["public"]["Tables"]["inspection_items"]["Row"];
type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];

/** Un sopralluogo come lo restituisce il database, con righe e vocali incorporati. */
export type RawInspection = {
  id: string;
  status: string;
  started_at: string;
  title?: string | null;
  address: string | null;
  clients: { id: string; name: string; phone: string | null } | null;
  inspection_items: ItemRow[];
  /** Manodopera generale scritta (facoltativa: le prove non la mettono). */
  labor_total_qty?: number | null;
  labor_total_unit?: string | null;
  labor_total_price?: number | null;
  labor_seen_hours?: number | null;
  labor_seen_days?: number | null;
  voice_notes: { status: string }[];
};

export type RawProfile = (NonNullable<ProfilePricing> & { hourly_cost: number | null }) | null;

/** Un lavoro: il sopralluogo con lo stato del suo preventivo e i conti, per l'elenco della Home. */
export type Job = {
  inspectionId: string;
  clientId: string | null;
  /** Registrazione rapida non ancora assegnata a un cliente. */
  unassigned: boolean;
  clientName: string;
  phone: string | null;
  address: string;
  startedAt: string;
  /** Titolo del lavoro: dell'AI o scritto a mano, altrimenti provvisorio (stanze e voce principale). */
  title: string | null;
  titleProvisional: boolean;
  /** Sopralluogo ancora aperto (si possono aggiungere vocali). */
  open: boolean;
  /** Niente voci e niente vocali: si mostra attenuato. */
  empty: boolean;
  status: QuoteStatus;
  /** Il preventivo del sopralluogo, per aprirne il PDF dalla Home; null se non e' ancora nato. */
  quoteId: string | null;
  /** C'e' la copia di cio' che e' partito: dalla Home si apre quella. */
  hasSentCopy: boolean;
  sentAt: string | null;
  decidedAt: string | null;
  lostReason: LostReason | null;
  /** Imponibile del preventivo (dopo lo sconto); null se non c'e' ancora nulla da contare. */
  total: number | null;
  margin: number;
  itemCount: number;
  processing: boolean;
  followUp: boolean;
  daysSinceSent: number;
};

export type Task = {
  id: string;
  title: string;
  done: boolean;
  blocksPrice: boolean;
  /** Il sopralluogo dell'attivita'; null per un'attivita' libera scritta a mano. */
  inspectionId: string | null;
  /** Il cliente: quello del sopralluogo, o quello scelto per l'attivita' libera. */
  clientId: string | null;
  /** null: attivita' libera senza cliente. "Da assegnare" se il sopralluogo non ha ancora il cliente. */
  clientName: string | null;
  address: string;
  /** Nome del lavoro (anche provvisorio): dice di quale sopralluogo è l'attività. */
  jobTitle: string | null;
  /** Giorno (AAAA-MM-GG) e ora (HH:MM:SS) facoltativi. */
  dueDate: string | null;
  dueTime: string | null;
};

/** Un'attivita' libera come la restituisce il database, con il cliente incorporato. */
export type RawFreeTask = ItemRow & { clients: { id: string; name: string } | null };

/** Stati di un vocale ancora in lavorazione. */
export const PROCESSING = ["pending", "transcribing", "extracting"];

export function buildOverview(
  inspections: RawInspection[],
  quotes: QuoteRow[],
  profile: RawProfile,
  now: Date,
  freeTasks: RawFreeTask[] = [],
): { jobs: Job[]; tasks: Task[] } {
  const quoteByInspection = new Map(quotes.map((q) => [q.inspection_id, q]));
  const jobs: Job[] = [];
  const tasks: Task[] = [];

  for (const insp of inspections) {
    const quoteRow = quoteByInspection.get(insp.id) ?? null;
    const items = insp.inspection_items.map(rowToDocItem);
    const settings = settingsFor(quoteRow, profile);
    const quote = buildClientQuote(items, settings, laborTotalOf({
      labor_total_qty: insp.labor_total_qty ?? null,
      labor_total_unit: insp.labor_total_unit ?? null,
      labor_total_price: insp.labor_total_price ?? null,
      labor_seen_hours: insp.labor_seen_hours ?? null,
      labor_seen_days: insp.labor_seen_days ?? null,
    }));
    const totals = internalTotals(items, quote, profile?.hourly_cost ?? null);
    const status = toStatus(quoteRow?.status);
    const sentAt = quoteRow?.sent_at ?? null;
    const client = insp.clients;
    const address = insp.address ?? "";
    const unassigned = !client;
    const clientName = unassigned ? "Da assegnare" : (client?.name ?? "Cliente");
    const title = jobTitle(insp.title ?? null, provisionalTitle(items, quote));
    const itemCount = items.filter((i) => i.zone === "items" && !i.excluded).length;

    jobs.push({
      inspectionId: insp.id,
      clientId: client?.id ?? null,
      unassigned,
      clientName,
      phone: client?.phone ?? null,
      address,
      startedAt: insp.started_at,
      title: title.text,
      titleProvisional: title.provisional,
      open: insp.status === "open",
      empty: items.length === 0 && insp.voice_notes.length === 0,
      status,
      quoteId: quoteRow?.id ?? null,
      hasSentCopy: !!quoteRow?.sent_snapshot,
      sentAt,
      decidedAt: quoteRow?.decided_at ?? null,
      lostReason: toLostReason(quoteRow?.lost_reason),
      total: totals.taxable > 0 ? totals.taxable : null,
      margin: totals.margin,
      itemCount,
      processing: insp.voice_notes.some((n) => PROCESSING.includes(n.status)),
      followUp: needsFollowUp(status, sentAt, now),
      daysSinceSent: daysSince(sentAt, now),
    });

    for (const r of insp.inspection_items) {
      if (r.zone !== "tasks") continue;
      tasks.push({
        id: r.id,
        title: r.title,
        done: r.done,
        blocksPrice: r.blocks_price,
        inspectionId: insp.id,
        clientId: client?.id ?? null,
        clientName,
        address,
        jobTitle: title.text,
        dueDate: r.due_date ?? null,
        dueTime: r.due_time ?? null,
      });
    }
  }
  for (const r of freeTasks) {
    tasks.push({
      id: r.id,
      title: r.title,
      done: r.done,
      blocksPrice: r.blocks_price,
      inspectionId: null,
      clientId: r.clients?.id ?? null,
      clientName: r.clients?.name ?? null,
      address: "",
      jobTitle: null,
      dueDate: r.due_date,
      dueTime: r.due_time,
    });
  }
  return { jobs, tasks };
}

export type Stats = {
  /** Imponibile dei preventivi accettati nel periodo. */
  won: number;
  wonMargin: number;
  accepted: number;
  lost: number;
  /** accettati / (accettati + persi); null se nessun preventivo ha avuto risposta. */
  rate: number | null;
  /** Preventivi inviati e ancora in attesa (qualunque data). */
  pending: number;
  pendingCount: number;
  /** Giorni medi tra invio e risposta; null senza dati. */
  avgResponseDays: number | null;
  avgJob: number | null;
  lostReasons: { reason: LostReason | "unknown"; count: number }[];
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Statistiche dei preventivi che hanno avuto risposta da `from` in poi; "in attesa" non dipende dal periodo. */
export function computeStats(jobs: Job[], from: Date): Stats {
  const decided = jobs.filter(
    (j) => (j.status === "accepted" || j.status === "lost") && j.decidedAt && new Date(j.decidedAt) >= from,
  );
  const acceptedJobs = decided.filter((j) => j.status === "accepted");
  const lostJobs = decided.filter((j) => j.status === "lost");
  const pendingJobs = jobs.filter((j) => j.status === "sent");

  const won = acceptedJobs.reduce((s, j) => s + (j.total ?? 0), 0);
  const wonMargin = acceptedJobs.reduce((s, j) => s + j.margin, 0);

  const responseDays = decided
    .filter((j) => j.sentAt && j.decidedAt)
    .map((j) => (new Date(j.decidedAt!).getTime() - new Date(j.sentAt!).getTime()) / 86400000)
    .filter((d) => d >= 0);

  const reasons = new Map<LostReason | "unknown", number>();
  for (const j of lostJobs) reasons.set(j.lostReason ?? "unknown", (reasons.get(j.lostReason ?? "unknown") ?? 0) + 1);

  return {
    won,
    wonMargin,
    accepted: acceptedJobs.length,
    lost: lostJobs.length,
    rate: decided.length > 0 ? acceptedJobs.length / decided.length : null,
    pending: pendingJobs.reduce((s, j) => s + (j.total ?? 0), 0),
    pendingCount: pendingJobs.length,
    avgResponseDays: responseDays.length > 0 ? round1(responseDays.reduce((a, b) => a + b, 0) / responseDays.length) : null,
    avgJob: acceptedJobs.length > 0 ? won / acceptedJobs.length : null,
    lostReasons: [...reasons.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
  };
}
