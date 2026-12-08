/**
 * Le date delle attivita': il giorno (AAAA-MM-GG) e l'ora facoltativa (HH:MM), sempre nell'ora italiana.
 * "Oggi" si calcola a Roma anche sul server (che gira in UTC): alle 00:30 italiane e' gia' domani.
 */

export const TIME_ZONE = "Europe/Rome";

export type DueGroup = "late" | "today" | "tomorrow" | "later" | "none";

export const DUE_GROUPS: DueGroup[] = ["late", "today", "tomorrow", "later", "none"];

export const DUE_GROUP_LABEL: Record<DueGroup, string> = {
  late: "Scadute",
  today: "Oggi",
  tomorrow: "Domani",
  later: "Più avanti",
  none: "Senza data",
};

/** Il giorno di `now` in Italia, come AAAA-MM-GG. */
export function romeDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Un giorno spostato di `n` giorni (calendario, senza fusi). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = domenica ... 6 = sabato. */
function weekday(day: string): number {
  return new Date(`${day}T12:00:00Z`).getUTCDay();
}

export function dueGroup(due: string | null, today: string): DueGroup {
  if (!due) return "none";
  if (due < today) return "late";
  if (due === today) return "today";
  if (due === addDays(today, 1)) return "tomorrow";
  return "later";
}

/** Le attivita' raggruppate e ordinate: per giorno, poi per ora (senza ora in fondo al giorno), poi come arrivano. */
export function groupByDue<T extends { dueDate: string | null; dueTime: string | null }>(tasks: T[], today: string): { group: DueGroup; tasks: T[] }[] {
  const key = (t: T) => `${t.dueDate ?? "9999-99-99"} ${t.dueTime ?? "99:99"}`;
  const sorted = tasks.map((t, i) => ({ t, i })).sort((a, b) => key(a.t).localeCompare(key(b.t)) || a.i - b.i);
  return DUE_GROUPS.map((group) => ({ group, tasks: sorted.filter(({ t }) => dueGroup(t.dueDate, today) === group).map(({ t }) => t) })).filter(
    (g) => g.tasks.length > 0,
  );
}

/** "17:00" da "17:00:00". */
export function shortTime(time: string | null): string | null {
  return time ? time.slice(0, 5) : null;
}

const DAY_FMT = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "lun 14 dic". */
export function shortDay(day: string): string {
  return DAY_FMT.format(new Date(`${day}T12:00:00Z`)).replace(/\./g, "");
}

/** Come si legge la scadenza in una riga: "ieri", "oggi 17:00", "domani", "lun 14 dic 9:30", "3 giorni fa". */
export function dueLabel(due: string | null, time: string | null, today: string): string | null {
  if (!due) return null;
  const t = shortTime(time);
  let day: string;
  if (due === today) day = "oggi";
  else if (due === addDays(today, 1)) day = "domani";
  else if (due === addDays(today, -1)) day = "ieri";
  else if (due < today) {
    const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${due}T12:00:00Z`)) / 86400000);
    day = days <= 6 ? `${days} giorni fa` : shortDay(due);
  } else day = shortDay(due);
  return t ? `${day} ${t}` : day;
}

/** Le scelte rapide del giorno: Oggi, Domani e il prossimo lunedi' (se non e' gia' domani). */
export function quickDays(today: string): { day: string; label: string }[] {
  const out = [
    { day: today, label: "Oggi" },
    { day: addDays(today, 1), label: "Domani" },
  ];
  const toMonday = (8 - weekday(today)) % 7 || 7;
  if (toMonday > 1) out.push({ day: addDays(today, toMonday), label: "Lunedì" });
  return out;
}

/** Quante attivita' aperte sono scadute o per oggi: il numero rosso sulla barra. */
export function urgentCount(tasks: { done: boolean; dueDate: string | null }[], today: string): number {
  return tasks.filter((t) => !t.done && t.dueDate !== null && t.dueDate <= today).length;
}
