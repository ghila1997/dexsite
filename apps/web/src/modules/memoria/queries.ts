"use client";

import { queryOptions } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/browser";
import { PROFILE_PRICING } from "@/modules/preventivo/settings";
import { fetchOverviewRows, OVERVIEW_SELECT } from "@/modules/stato/rows";
import { romeDay } from "@/modules/stato/due";

/**
 * Le domande al database delle schermate disegnate sul telefono. Ogni chiave contiene le colonne lette:
 * se cambiano, la memoria vecchia non si riusa per sbaglio.
 * Home, Attivita' e Clienti condividono gli stessi sopralluoghi: aprirne una prepara anche le altre.
 */

/** Quanti sopralluoghi tiene la memoria: tutti quelli di un artigiano per parecchi anni. */
export const OVERVIEW_LIMIT = 500;

function db() {
  return createClient();
}

async function must<T>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw error;
  return data;
}

export const overviewQuery = queryOptions({
  queryKey: ["overview", OVERVIEW_LIMIT, OVERVIEW_SELECT, PROFILE_PRICING],
  queryFn: async () => {
    const rows = await fetchOverviewRows(db(), OVERVIEW_LIMIT);
    if (!rows) throw new Error("overview");
    return rows;
  },
});

/** Ricerca nella Home: gli id dei sopralluoghi trovati dal database. */
export const searchQuery = (q: string) =>
  queryOptions({
    queryKey: ["search", q],
    queryFn: async () => ((await must(db().rpc("search_inspections", { q }))) ?? []) as string[],
    enabled: q.length > 0,
  });

export const ME_COLUMNS = "owner_id, first_name, business_name, vat_number, hourly_rate, daily_rate, guide_step, start_hidden, logo_path";

/** Il profilo per Home e Listino (nome, impresa, tariffe, guida, logo). */
export const meQuery = queryOptions({
  queryKey: ["profile", ME_COLUMNS],
  queryFn: () => must(db().from("profiles").select(ME_COLUMNS).maybeSingle()),
});

/** Quanti preventivi sono partiti (per il voto in Home). */
export const sentCountQuery = queryOptions({
  queryKey: ["quotes-sent-count"],
  queryFn: async () => {
    const { count, error } = await db().from("quotes").select("id", { count: "exact", head: true }).neq("status", "draft");
    if (error) throw error;
    return count ?? 0;
  },
});

/** Se il voto e' gia' stato dato. */
export const ratedQuery = (prompt: string) =>
  queryOptions({
    queryKey: ["rated", prompt],
    queryFn: async () => Boolean(await must(db().from("feedback").select("id").eq("prompt", prompt).maybeSingle())),
  });

/**
 * Indirizzo temporaneo del logo (bucket privato, valido un'ora). In memoria al massimo 50 minuti:
 * dopo si chiede un indirizzo nuovo invece di mostrarne uno scaduto.
 */
export const logoQuery = (path: string | null | undefined) =>
  queryOptions({
    queryKey: ["logo", path ?? null],
    queryFn: async () => {
      if (!path) return null;
      const { data } = await db().storage.from("logos").createSignedUrl(path, 3600);
      return data?.signedUrl ?? null;
    },
    staleTime: 50 * 60 * 1000,
    gcTime: 50 * 60 * 1000,
    meta: { persist: false },
  });

export const CLIENT_COLUMNS = "id, name, created_at, address";

export const clientsQuery = queryOptions({
  queryKey: ["clients", CLIENT_COLUMNS],
  queryFn: async () => (await must(db().from("clients").select(CLIENT_COLUMNS).order("name"))) ?? [],
});

export const catalogQuery = queryOptions({
  queryKey: ["catalog", "*"],
  queryFn: async () => (await must(db().from("catalog_items").select("*").order("name"))) ?? [],
});

/**
 * Attivita' aperte scadute o per oggi (ora italiana): il numero rosso su "Attivita'" nella barra in basso.
 * Il giorno si legge quando si chiede, non nel disegno della pagina (che Next prepara in anticipo, senza ora).
 */
export const urgentQuery = queryOptions({
  queryKey: ["urgent"],
  queryFn: async () => {
    const { count, error } = await db()
      .from("inspection_items")
      .select("id", { count: "exact", head: true })
      .eq("zone", "tasks")
      .eq("done", false)
      .lte("due_date", romeDay(new Date()));
    if (error) throw error;
    return count ?? 0;
  },
});
