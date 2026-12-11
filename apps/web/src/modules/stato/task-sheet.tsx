"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { quickDays, shortDay, shortTime } from "./due";
import type { Task } from "./overview";
import { deleteItem, rememberRemoved } from "./remove";

/** Un sopralluogo da scegliere per l'attivita'. */
export type TaskJob = { inspectionId: string; clientId: string | null; clientName: string; label: string };
export type TaskClient = { id: string; name: string };

type Props = {
  clients: TaskClient[];
  /** Dal piu' recente. */
  jobs: TaskJob[];
  today: string;
  /** Da modificare; assente = nuova attivita'. */
  task?: Task;
  onClose: () => void;
};

const SAVE_ERROR = "Impossibile salvare. Controlla la connessione e riprova.";

/**
 * Nuova attivita' o modifica: cosa fare, per chi (cliente e sopralluogo, entrambi facoltativi), quando (giorno e ora
 * facoltativi). Scelto un sopralluogo, il cliente e' il suo; scelto un cliente, i sopralluoghi sono i suoi.
 */
export function TaskSheet({ clients, jobs, today, task, onClose }: Props) {
  const refreshData = useRefreshData();
  const [title, setTitle] = useState(task?.title ?? "");
  const [clientId, setClientId] = useState<string>(task?.clientId ?? "");
  const [inspectionId, setInspectionId] = useState<string>(task?.inspectionId ?? "");
  const [day, setDay] = useState<string>(task?.dueDate ?? "");
  const [time, setTime] = useState<string>(shortTime(task?.dueTime ?? null) ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quick = quickDays(today);
  const otherDay = day !== "" && !quick.some((q) => q.day === day);
  const shownJobs = clientId ? jobs.filter((j) => j.clientId === clientId) : jobs;

  function chooseClient(id: string) {
    setClientId(id);
    // Il sopralluogo scelto era di un altro cliente: si toglie.
    const job = jobs.find((j) => j.inspectionId === inspectionId);
    if (job && job.clientId !== (id || null)) setInspectionId("");
  }

  function chooseJob(id: string) {
    setInspectionId(id);
    const job = jobs.find((j) => j.inspectionId === id);
    if (job) setClientId(job.clientId ?? "");
  }

  function chooseDay(d: string) {
    setDay(d);
    if (!d) setTime("");
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return setError("Scrivi cosa c'è da fare.");
    setError(null);
    setBusy(true);
    const db = createClient();
    const fields = {
      title: text.slice(0, 300),
      inspection_id: inspectionId || null,
      // Con il sopralluogo il cliente e' il suo (anche se lo si assegna dopo).
      client_id: inspectionId ? null : clientId || null,
      due_date: day || null,
      due_time: day && time ? time : null,
    };
    const { error: err } = task
      ? await db.from("inspection_items").update({ ...fields, touched: true }).eq("id", task.id)
      : await db.from("inspection_items").insert({ ...fields, zone: "tasks", touched: true, sort_order: Date.now() / 1000 });
    if (err) {
      setBusy(false);
      return setError(SAVE_ERROR);
    }
    // Tolta da un sopralluogo: se se ne riparla nei vocali di quel sopralluogo, l'AI non la ricrea li'.
    if (task?.inspectionId && task.inspectionId !== fields.inspection_id) {
      await rememberRemoved(db, task.inspectionId, "tasks", task.title).catch(() => undefined);
    }
    onClose();
    refreshData();
  }

  async function remove() {
    if (!task) return;
    setBusy(true);
    try {
      await deleteItem(createClient(), { id: task.id, inspectionId: task.inspectionId, zone: "tasks", title: task.title });
    } catch (e) {
      setBusy(false);
      return setError((e as Error).message);
    }
    onClose();
    refreshData();
  }

  const heading = task ? "Attività" : "Nuova attività";
  return (
    <Sheet title={heading} onClose={onClose}>
      <h2>{heading}</h2>
      <form className="form task-form" onSubmit={(e) => void save(e)} noValidate>
        <label>
          Cosa c&apos;è da fare
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Es. Richiamare per il colore" maxLength={300} enterKeyHint="done" />
        </label>

        <label>
          <span>
            Cliente <span className="opt">· facoltativo</span>
          </span>
          <select value={clientId} onChange={(e) => chooseClient(e.target.value)}>
            <option value="">Nessun cliente</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>
            Sopralluogo <span className="opt">· facoltativo</span>
          </span>
          <select value={inspectionId} onChange={(e) => chooseJob(e.target.value)} disabled={shownJobs.length === 0}>
            <option value="">{shownJobs.length === 0 ? "Nessun sopralluogo per questo cliente" : "Nessun sopralluogo"}</option>
            {shownJobs.map((j) => (
              <option key={j.inspectionId} value={j.inspectionId}>
                {clientId ? j.label : `${j.clientName} · ${j.label}`}
              </option>
            ))}
          </select>
        </label>

        <div className="task-when" role="group" aria-label="Quando">
          <span className="task-when-label">Quando</span>
          <div className="chips-row">
            {quick.map((q) => (
              <button key={q.day} type="button" className="chip-btn" aria-pressed={day === q.day} onClick={() => chooseDay(q.day)}>
                {q.label}
              </button>
            ))}
            <label className={otherDay ? "chip-btn task-date on" : "chip-btn task-date"}>
              <span>{otherDay ? shortDay(day) : "Scegli data"}</span>
              <input type="date" value={day} min={task?.dueDate && task.dueDate < today ? task.dueDate : today} onChange={(e) => chooseDay(e.target.value)} aria-label="Scegli la data" />
            </label>
            <button type="button" className="chip-btn" aria-pressed={day === ""} onClick={() => chooseDay("")}>
              Nessuna
            </button>
          </div>
        </div>

        {day && (
          <label>
            <span>
            Ora <span className="opt">· facoltativa</span>
          </span>
            <span className="task-time">
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              {time && (
                <button type="button" className="link-btn muted" onClick={() => setTime("")}>
                  Togli l&apos;ora
                </button>
              )}
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Salvataggio…" : task ? "Salva" : "Salva attività"}
        </button>
      </form>

      {task?.inspectionId && (
        <Link className="btn ghost" href={`/app/sopralluoghi/${task.inspectionId}#item-${task.id}`} onClick={onClose}>
          Apri il sopralluogo
        </Link>
      )}
      {task && (
        <div className="sheet-danger-zone">
          <button type="button" className="link-danger" onClick={() => void remove()} disabled={busy}>
            <Icon name="trash" size={18} /> Elimina attività
          </button>
        </div>
      )}
    </Sheet>
  );
}
