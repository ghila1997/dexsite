"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ComponentProps } from "react";
import { prefetchPlan } from "./prefetch-plan";
import { inspectionQuery, prefetchInspection } from "./queries";

/**
 * Prepara in sottofondo le schede dei primi sopralluoghi di un elenco, una alla volta e quando il telefono e'
 * libero, cosi' toccandone uno compare subito. Le schede preparate restano salvate nel telefono.
 */
export function usePrefetchInspections(ids: string[]) {
  const queryClient = useQueryClient();
  const key = ids.join(",");
  useEffect(() => {
    let cancelled = false;
    const plan = prefetchPlan(key ? key.split(",") : [], (id) => queryClient.getQueryState(inspectionQuery(id).queryKey)?.dataUpdatedAt, Date.now());
    if (plan.length === 0) return;
    const run = async () => {
      for (const id of plan) {
        if (cancelled) return;
        await prefetchInspection(queryClient, id);
      }
    };
    // Dopo che la schermata e' disegnata: non deve rubare tempo a quello che si sta guardando.
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300));
    const handle = idle(() => void run());
    return () => {
      cancelled = true;
      (window.cancelIdleCallback ?? window.clearTimeout)(handle);
    };
  }, [key, queryClient]);
}

/**
 * Link alla scheda di un sopralluogo: appena il dito si appoggia (prima che si alzi) la scheda comincia ad arrivare.
 */
export function InspectionLink({ inspectionId, onPointerDown, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { inspectionId: string }) {
  const queryClient = useQueryClient();
  return (
    <Link
      {...props}
      href={`/app/sopralluoghi/${inspectionId}`}
      onPointerDown={(e) => {
        void prefetchInspection(queryClient, inspectionId);
        onPointerDown?.(e);
      }}
    />
  );
}
