"use client";

import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/browser";
import {
  fetchInspectionRows,
  HINT_CLIENTS_SELECT,
  INSPECTION_SELECT,
  mediaPaths,
  NOTE_SELECT,
  PHOTO_SELECT,
  SCHEDA_PROFILE_SELECT,
  signMedia,
  withQuote,
} from "@/modules/documento/inspection-rows";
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

/** Tutte le colonne della scheda del cliente: la scheda si apre dall'elenco senza un'altra lettura. */
export const CLIENT_COLUMNS = "id, name, created_at, address, phone, email, notes, tax_code, vat_number";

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

/** La scheda di un sopralluogo: righe del database, `null` se non esiste. Solo letture (si usa anche in anticipo). */
export const inspectionQuery = (id: string) =>
  queryOptions({
    queryKey: ["inspection", id, INSPECTION_SELECT, NOTE_SELECT, PHOTO_SELECT, SCHEDA_PROFILE_SELECT, HINT_CLIENTS_SELECT],
    queryFn: () => fetchInspectionRows(db(), id),
  });

/** Ogni quanto si rinnovano i link di audio e foto (l'audio scade dopo 10 minuti). */
const MEDIA_REFRESH_MS = 5 * 60 * 1000;

/**
 * Link temporanei di audio e foto di una scheda. Solo in memoria, mai salvati nel telefono (scadono),
 * rinnovati ogni 5 minuti finche' la scheda e' aperta.
 */
export const mediaQuery = (id: string, paths: { audio: string[]; photos: string[] }) =>
  queryOptions({
    queryKey: ["media", id, paths.audio.join(","), paths.photos.join(",")],
    queryFn: () => signMedia(db(), paths),
    staleTime: MEDIA_REFRESH_MS,
    gcTime: MEDIA_REFRESH_MS,
    refetchInterval: MEDIA_REFRESH_MS,
    meta: { persist: false },
  });

/**
 * Prepara in sottofondo la scheda di un sopralluogo (e i link di audio e foto), cosi' toccandola compare subito.
 * Se e' gia' in memoria e fresca non chiede niente.
 */
export async function prefetchInspection(queryClient: QueryClient, id: string) {
  const rows = await queryClient.fetchQuery({ ...inspectionQuery(id), staleTime: 30_000 }).catch(() => null);
  if (rows) await queryClient.prefetchQuery(mediaQuery(id, mediaPaths(rows)));
}

/** Crea il preventivo di una scheda aperta per la prima volta e lo mette in memoria. */
export async function ensureInspectionQuote(queryClient: QueryClient, id: string, rows: NonNullable<Awaited<ReturnType<typeof fetchInspectionRows>>>) {
  const full = await withQuote(db(), rows);
  queryClient.setQueryData(inspectionQuery(id).queryKey, full);
  return full;
}

/** Tutto il profilo, per Impostazioni e le sue sottopagine: aprendo Impostazioni e' gia' pronto per tutte. */
export const profileQuery = queryOptions({
  queryKey: ["profile", "*"],
  queryFn: () => must(db().from("profiles").select("*").maybeSingle()),
});

/** Chi e' entrato (id ed email), dalla sessione salvata nel telefono: nessun viaggio fino al server. */
export const sessionQuery = queryOptions({
  queryKey: ["session-user"],
  queryFn: async () => {
    const { data } = await db().auth.getSession();
    const u = data.session?.user;
    return u ? { id: u.id, email: u.email ?? null } : null;
  },
});
