"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

/**
 * Dopo una modifica: la memoria del telefono si segna come da riaggiornare (le schermate aperte la richiedono
 * subito, le altre quando si riaprono) e le pagine ancora costruite dal server si ricaricano.
 * Sostituisce `router.refresh()` ovunque si modificano dati.
 */
export function useRefreshData() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useCallback(() => {
    void queryClient.invalidateQueries();
    router.refresh();
  }, [queryClient, router]);
}
