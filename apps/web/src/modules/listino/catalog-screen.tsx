"use client";

import { useQuery } from "@tanstack/react-query";
import { rowToCatalogEntry } from "@/modules/documento/rows";
import { catalogQuery, meQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { CatalogEditor } from "./catalog-editor";

/** Listino disegnato sul telefono con i dati in memoria. */
export function CatalogScreen() {
  const catalog = useQuery(catalogQuery);
  const me = useQuery(meQuery);
  if (!catalog.data || me.isPending) return <Waiting error={catalog.isError && !catalog.data} />;
  return (
    <CatalogEditor
      entries={catalog.data.map(rowToCatalogEntry)}
      rates={{ hourlyRate: me.data?.hourly_rate ?? null, dailyRate: me.data?.daily_rate ?? null }}
    />
  );
}
