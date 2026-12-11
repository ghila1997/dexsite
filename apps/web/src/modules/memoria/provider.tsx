"use client";

import { useEffect, useState } from "react";
import { defaultShouldDehydrateQuery } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createClient } from "@/lib/supabase/browser";
import { idbBackend } from "./idb-backend";
import { userPersister } from "./persister";
import { CACHE_MAX_AGE, CACHE_VERSION, makeQueryClient } from "./query-client";

async function currentUserId(): Promise<string | null> {
  const { data } = await createClient().auth.getSession();
  return data.session?.user.id ?? null;
}

/**
 * La memoria dei dati per tutte le schermate dell'app, salvata nel telefono e legata all'account.
 * All'uscita (o se entra un altro account) si svuota e si cancella dal telefono.
 */
export function MemoryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  const [persister] = useState(() => userPersister(idbBackend, currentUserId));

  useEffect(() => {
    const supabase = createClient();
    let current: string | null | undefined;
    void currentUserId().then((id) => (current ??= id));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const id = session?.user.id ?? null;
      if (event === "SIGNED_OUT" || (current && id && id !== current)) {
        queryClient.clear();
        void persister.removeClient();
      }
      current = id;
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient, persister]);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: CACHE_MAX_AGE,
        buster: CACHE_VERSION,
        // Solo le risposte riuscite, e non gli indirizzi temporanei (logo): scadono.
        dehydrateOptions: { shouldDehydrateQuery: (q) => q.meta?.persist !== false && defaultShouldDehydrateQuery(q) },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
