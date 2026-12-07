"use client";

import { homeHref } from "./home-href";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/modules/aspetto/icons";

/**
 * Lente accanto all'ingranaggio: apre il campo "Cerca cliente, lavoro o via". Cerca mentre scrivi
 * (dopo una breve pausa) cambiando l'indirizzo, così il filtro di stato resta e "indietro" funziona.
 */
export function HomeSearch() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const current = params.get("q") ?? "";
  const stato = params.get("stato");
  const [open, setOpen] = useState(current !== "");
  const [text, setText] = useState(current);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (text.trim() === current.trim()) return;
    const t = setTimeout(() => router.replace(homeHref(text, stato), { scroll: false }), 350);
    return () => clearTimeout(t);
  }, [text, current, stato, router]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  if (path !== "/app") return null;

  if (!open)
    return (
      <button type="button" className="cb" aria-label="Cerca un lavoro" onClick={() => setOpen(true)}>
        <Icon name="search" />
      </button>
    );

  return (
    <form
      role="search"
      className="home-search"
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.blur();
        router.replace(homeHref(text, stato), { scroll: false });
      }}
    >
      <Icon name="search" size={18} />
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
      <button
        type="button"
        className="cb"
        aria-label="Chiudi la ricerca"
        onClick={() => {
          setText("");
          setOpen(false);
          router.replace(homeHref("", stato), { scroll: false });
        }}
      >
        <Icon name="close" size={18} />
      </button>
    </form>
  );
}
