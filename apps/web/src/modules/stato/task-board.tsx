"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { Database } from "@/lib/supabase/database.types";
import { EmptyState } from "@/modules/aspetto/empty-state";
import { Icon } from "@/modules/aspetto/icons";
import { GestureBody, useRowGestures, type RowGesture, type SwipeAction } from "@/modules/aspetto/row-gestures";
import { useUndo } from "@/modules/aspetto/undo";
import { DUE_GROUP_LABEL, addDays, dueLabel, groupByDue, type DueGroup } from "./due";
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
  /** Nessuna attivita' mai creata: schermata vuota con il marchio invece della riga. */
  firstTime?: boolean;
};

/** Le attivita' per giorno (Scadute, Oggi, Domani, Piu' avanti, Senza data), il + per aggiungerne una e il pannello. */
export function TaskBoard({ tasks, done, clients, jobs, today, empty, firstTime }: Props) {
  const refreshData = useRefreshData();
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [error, setError] = useState(false);
  const { show: showUndo, toast } = useUndo();
  // Fatte (o riaperte) con lo scorrimento: escono subito dall'elenco, senza aspettare il ricaricamento.
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const visible = tasks.filter((t) => !gone.has(t.id));
  const groups: { group: DueGroup | "done"; tasks: Task[] }[] = done ? [{ group: "done", tasks: visible }] : groupByDue(visible, today);

  async function save(id: string, patch: Database["public"]["Tables"]["inspection_items"]["Update"]) {
    setError(false);
    const { error: err } = await createClient().from("inspection_items").update(patch).eq("id", id);
    if (err) setError(true);
    refreshData();
    return !err;
  }

  const setGoneFor = (id: string, on: boolean) =>
    setGone((g) => {
      const next = new Set(g);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Verso destra: Fatta (o di nuovo da fare, tra le fatte). Verso sinistra: a domani, con la stessa ora. */
  function swipeFor(t: Task): { left: SwipeAction | null; right: SwipeAction | null } {
    return {
      right: {
        label: t.done ? "Da fare" : "Fatta",
        icon: t.done ? "back" : "check",
        tone: "ok",
        run: () => {
          setGoneFor(t.id, true);
          void save(t.id, { done: !t.done }).then((ok) => !ok && setGoneFor(t.id, false));
          showUndo(t.done ? "Di nuovo da fare" : "Fatta", () => {
            setGoneFor(t.id, false);
            void save(t.id, { done: t.done });
          });
        },
      },
      left: t.done
        ? null
        : {
            label: "Domani",
            icon: "clock",
            tone: "info",
            run: () => {
              void save(t.id, { due_date: addDays(today, 1) });
              showUndo("Spostata a domani", () => void save(t.id, { due_date: t.dueDate, due_time: t.dueTime }));
            },
          },
    };
  }

  return (
    <>
      {visible.length === 0 && empty && (firstTime ? <EmptyState title="Nessuna attività" sub={empty} /> : <p className="muted empty">{empty}</p>)}
      {error && (
        <p role="alert" className="error">
          Non salvata. Riprova.
        </p>
      )}
      {groups
        .filter((g) => g.tasks.length > 0)
        .map((g) => (
          <section key={g.group} className="day-group" aria-label={g.group === "done" ? "Fatte" : DUE_GROUP_LABEL[g.group]}>
            {g.group !== "done" && (
              <h2 className={g.group === "late" ? "group-label warn-text" : "group-label"}>
                {DUE_GROUP_LABEL[g.group]} · {g.tasks.length}
              </h2>
            )}
            <TaskList tasks={g.tasks} swipe={swipeFor} render={(t, gesture) => (
              <TaskRow key={t.id} g={gesture} task={t} late={g.group === "late"} today={today} onOpen={() => setEditing(t)} />
            )} />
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
      {toast}
    </>
  );
}

/** Le attivita' di un giorno, con lo scorrimento (qui non si trascinano: l'ordine e' quello della data). */
function TaskList({
  tasks,
  swipe,
  render,
}: {
  tasks: Task[];
  swipe: (t: Task) => { left: SwipeAction | null; right: SwipeAction | null };
  render: (t: Task, g: RowGesture) => ReactNode;
}) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const gestures = useRowGestures({
    ids: tasks.map((t) => t.id),
    canDrag: false,
    swipe: (id) => {
      const t = byId.get(id);
      return t ? swipe(t) : { left: null, right: null };
    },
  });
  return <ul className="tile group rows">{tasks.map((t) => render(t, gestures.row(t.id)))}</ul>;
}

function TaskRow({ g, task: t, late, today, onOpen }: { g: RowGesture; task: Task; late: boolean; today: string; onOpen: () => void }) {
  const when = dueLabel(t.dueDate, t.dueTime, today);
  const who = t.clientName ?? (t.inspectionId ? null : "Senza cliente");
  return (
    <li className="row-item gesture" {...g.liProps}>
      <GestureBody g={g}>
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
      </GestureBody>
    </li>
  );
}
