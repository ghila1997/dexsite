"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChoicePop } from "@/modules/aspetto/choice-pop";
import { Icon } from "@/modules/aspetto/icons";
import { HOME_FILTERS, HOME_FILTER_LABEL, homeHref, parseHomeFilter, type HomeFilter } from "./home-href";

const ALL = "tutti";

/**
 * Sopra l'elenco dei lavori: ricerca (mentre scrivi, dopo una breve pausa) e Filtri, che si aprono dal
 * pulsante. Tutto sta nell'indirizzo: "indietro" funziona e ricerca e filtro restano insieme.
 */
export function HomeTools({ counts, total }: { counts: Record<HomeFilter, number>; total: number }) {
  const router = useRouter();
  const params = useSearchParams();
  const current = params.get("q") ?? "";
  const filter = parseHomeFilter(params.get("stato"));
  const [text, setText] = useState(current);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (text.trim() === current.trim()) return;
    const t = setTimeout(() => router.replace(homeHref(text, filter), { scroll: false }), 350);
    return () => clearTimeout(t);
  }, [text, current, filter, router]);

  const options = [
    { value: ALL, label: "Tutti", hint: String(total) },
    ...HOME_FILTERS.map((f) => ({ value: f, label: HOME_FILTER_LABEL[f], hint: String(counts[f]) })),
  ];

  return (
    <div className="home-tools">
      <div className="home-tools-row">
        <form
          role="search"
          className="search home-q"
          onSubmit={(e) => {
            e.preventDefault();
            input.current?.blur();
            router.replace(homeHref(text, filter), { scroll: false });
          }}
        >
          <Icon name="search" />
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cerca cliente, lavoro o via"
            aria-label="Cerca cliente, lavoro o via"
            maxLength={80}
          />
          {text && (
            <button type="button" className="home-q-clear" aria-label="Cancella la ricerca" onClick={() => setText("")}>
              <Icon name="close" size={18} />
            </button>
          )}
        </form>
        <ChoicePop
          title="Filtra i lavori"
          options={options}
          current={filter ?? ALL}
          pressed={filter !== null}
          className="filter-btn"
          onPick={(v) => router.replace(homeHref(text, v === ALL ? null : v), { scroll: false })}
        >
          <Icon name="filter" />
          <span>Filtri</span>
        </ChoicePop>
      </div>
      {filter && (
        <Link className="filter-on" href={homeHref(current, null)} scroll={false} aria-label={`Togli il filtro ${HOME_FILTER_LABEL[filter]}`}>
          {HOME_FILTER_LABEL[filter]} <Icon name="close" size={14} />
        </Link>
      )}
    </div>
  );
}
