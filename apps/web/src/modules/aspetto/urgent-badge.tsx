"use client";

import { useQuery } from "@tanstack/react-query";
import { urgentQuery } from "@/modules/memoria/queries";

/** Attivita' aperte scadute o per oggi (ora italiana): il numero rosso su "Attivita'", dalla memoria del telefono. */
export function UrgentBadge() {
  const { data: count } = useQuery(urgentQuery);
  if (!count) return null;
  return (
    <span className="nav-badge" aria-label={`${count} da fare entro oggi`}>
      {count > 9 ? "9+" : count}
    </span>
  );
}
