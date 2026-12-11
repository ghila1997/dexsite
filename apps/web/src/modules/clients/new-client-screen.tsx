"use client";

import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { inspectionQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { parseHint } from "@/modules/stato/hint";
import { NewClientForm } from "./new-client-form";

/**
 * Con ?sopralluogo=1 (dal + della Home): salvato il cliente si apre un sopralluogo scritto. Con ?assegna=<sopralluogo>:
 * il cliente creato va a quel sopralluogo, e nome e indirizzo detti nel vocale sono gia' scritti. Il sopralluogo
 * viene dalla memoria della sua scheda (di solito si arriva proprio da li').
 */
export function NewClientScreen() {
  const params = useSearchParams();
  const assegna = params.get("assegna");
  const valid = !!assegna && z.uuid().safeParse(assegna).success;
  const res = useQuery({ ...inspectionQuery(assegna ?? ""), enabled: valid });
  if (!valid) return <NewClientForm startInspection={params.get("sopralluogo") === "1"} />;
  if (res.isPending) return <Waiting error={res.isError} />;
  const data = res.data?.inspection;
  if (!data) return <NewClientForm />;
  // Nome e indirizzo detti nel vocale solo se non e' ancora assegnato (altrimenti si sta cambiando cliente).
  const hint = data.client_id ? null : parseHint(data.client_hint);
  // Il posto gia' salvato sul sopralluogo resta: il cliente prende come suo indirizzo quello, se non ne scrive un altro.
  const address = data.address ?? hint?.address ?? null;
  return <NewClientForm assignTo={data.id} keepAddress={!!data.address} defaults={{ name: hint?.name ?? null, address }} />;
}
