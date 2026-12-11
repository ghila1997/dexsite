"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import type { StartItem } from "./start";

/** "Per iniziare" in Home: le caselle si spuntano da sole; la X lo chiude per sempre. */
export function StartCard({ ownerId, items }: { ownerId: string; items: StartItem[] }) {
  const refreshData = useRefreshData();
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const done = items.filter((i) => i.done).length;

  async function close() {
    setGone(true);
    await createClient().from("profiles").update({ start_hidden: true }).eq("owner_id", ownerId);
    refreshData();
  }

  return (
    <section className="tile start-card" aria-labelledby="start-title">
      <div className="start-head">
        <h2 id="start-title">
          Per iniziare{" "}
          <span className="muted">
            · {done} di {items.length}
          </span>
        </h2>
        <button type="button" className="cb start-x" onClick={() => void close()} aria-label="Chiudi Per iniziare">
          <Icon name="close" size={18} />
        </button>
      </div>
      <span className="trial-bar" aria-hidden="true">
        <span style={{ width: `${Math.round((done / items.length) * 100)}%` }} />
      </span>
      <ul className="start-list">
        {items.map((i) => {
          const body = (
            <>
              <span className={i.done ? "step-dot on" : "step-dot"} aria-hidden="true">
                {i.done && <Icon name="check" size={13} />}
              </span>
              <span className="row-text">
                <span className={i.done ? "row-title muted start-done" : "row-title"}>{i.title}</span>
                {!i.done && <span className="row-sub">{i.sub}</span>}
              </span>
              {!i.done && i.href && <Icon name="next" size={18} />}
            </>
          );
          return (
            <li key={i.key}>
              {!i.done && i.href ? (
                <Link href={i.href} className="row-open">
                  {body}
                </Link>
              ) : (
                <span className="row-open">
                  {body}
                  <span className="sr-only">{i.done ? "fatto" : "da fare"}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
