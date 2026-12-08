"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { AddressForm } from "@/modules/stato/address-form";
import { locationColumns, type Coords } from "@/modules/stato/location";

type Props = {
  clientId: string;
  /** Indirizzo proposto: l'ultimo usato con il cliente, altrimenti il suo. */
  initial: string;
  /** Indirizzi da toccare: quelli gia' usati e il suo. */
  choices: string[];
};

/** "Nuovo sopralluogo" dalla scheda cliente: si conferma (o si cambia) l'indirizzo dei lavori e si apre. */
export function StartInspectionButton({ clientId, initial, choices }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(address: string | null, coords: Coords | null) {
    setError(null);
    setBusy(true);
    const { data, error: err } = await createClient().from("inspections").insert({ client_id: clientId, address, ...locationColumns(coords) }).select("id").single();
    if (err || !data) {
      setBusy(false);
      return setError("Impossibile aprire il sopralluogo. Riprova.");
    }
    router.push(`/app/sopralluoghi/${data.id}`);
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        <Icon name="plus" size={18} /> Nuovo sopralluogo
      </button>
      {open && (
        <Sheet title="Nuovo sopralluogo" onClose={() => setOpen(false)}>
          <h2>Nuovo sopralluogo</h2>
          <AddressForm initial={initial} choices={choices} busy={busy} submitLabel="Inizia" onSubmit={(a, c) => void start(a, c)} />
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </Sheet>
      )}
    </>
  );
}
