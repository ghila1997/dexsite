"use client";

import { useState } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { DUE_GROUP_LABEL, dueLabel, groupByDue, type DueGroup } from "./due";
import type { Task } from "./overview";
import { TaskTick } from "./task-tick";
import { TaskSheet, type TaskClient, type TaskJob } from "./task-sheet";

type Props = {
  tasks: Task[];
  /** Vista "Fatte": un solo elenco, senza gruppi per data. */
  done: boolean;
  clients: TaskClient[];
  jobs: TaskJob[];
  today: string;
  /** Testo quando non c'e' niente (null: non mostrare nulla). */
  empty: string | null;
};

/** Le attivita' per giorno (Scadute, Oggi, Domani, Piu' avanti, Senza data), il + per aggiungerne una e il pannello. */
export function TaskBoard({ tasks, done, clients, jobs, today, empty }: Props) {
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const groups: { group: DueGroup | "done"; tasks: Task[] }[] = done ? [{ group: "done", tasks }] : groupByDue(tasks, today);

  return (
    <>
      {tasks.length === 0 && empty && <p className="muted empty">{empty}</p>}
      {groups
        .filter((g) => g.tasks.length > 0)
        .map((g) => (
          <section key={g.group} className="day-group" aria-label={g.group === "done" ? "Fatte" : DUE_GROUP_LABEL[g.group]}>
            {g.group !== "done" && (
              <h2 className={g.group === "late" ? "group-label warn-text" : "group-label"}>
                {DUE_GROUP_LABEL[g.group]} · {g.tasks.length}
              </h2>
            )}
            <ul className="tile group rows">
              {g.tasks.map((t) => (
                <TaskRow key={t.id} task={t} late={g.group === "late"} today={today} onOpen={() => setEditing(t)} />
              ))}
            </ul>
          </section>
        ))}

      <div className="fab-space" aria-hidden="true" />
      <button type="button" className="add-fab" aria-label="Nuova attività" onClick={() => setEditing("new")}>
        <Icon name="plus" size={30} />
      </button>

      {editing && (
        <TaskSheet
          key={editing === "new" ? "new" : editing.id}
          clients={clients}
          jobs={jobs}
          today={today}
          task={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function TaskRow({ task: t, late, today, onOpen }: { task: Task; late: boolean; today: string; onOpen: () => void }) {
  const when = dueLabel(t.dueDate, t.dueTime, today);
  const who = t.clientName ?? (t.inspectionId ? null : "Senza cliente");
  return (
    <li className="row-item">
      <div className="row-line">
        <TaskTick id={t.id} title={t.title} done={t.done} />
        <button type="button" className="row-open" onClick={onOpen} aria-haspopup="dialog">
          <span className="row-text">
            <span className={t.done ? "row-title done" : "row-title"}>{t.title}</span>
            <span className="row-sub">
              {[who, t.jobTitle ?? (t.address || null)].filter(Boolean).join(" · ")}
              {when && (
                <>
                  {" · "}
                  <span className={late && !t.done ? "warn-text strong" : undefined}>{when}</span>
                </>
              )}
              {t.blocksPrice && !t.done && <span className="warn-text"> · blocca il prezzo</span>}
            </span>
          </span>
        </button>
      </div>
    </li>
  );
}
