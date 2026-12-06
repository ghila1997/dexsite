"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loadPickData, NewInspectionSheet, type PickData } from "@/modules/stato/new-inspection-sheet";
import { Icon } from "./icons";

/** Il microfono al centro della barra: nuovo sopralluogo da qualunque pagina. I cantieri si leggono al tocco. */
export function RecordFab() {
  const router = useRouter();
  const [data, setData] = useState<PickData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function open() {
    setError(false);
    setBusy(true);
    const list = await loadPickData();
    setBusy(false);
    if (!list) return setError(true);
    // Nessun cliente ancora: si parte dal cliente (con il suo primo cantiere).
    if (list.clients.length === 0) return router.push("/app/clienti/nuovo");
    setData(list);
  }

  return (
    <>
      <button
        type="button"
        className={error ? "nav-fab err" : "nav-fab"}
        onClick={() => void open()}
        disabled={busy}
        aria-haspopup="dialog"
        aria-label={error ? "Nuovo sopralluogo (riprova: non riesco a leggere i cantieri)" : "Nuovo sopralluogo"}
      >
        <Icon name="mic" size={28} />
      </button>
      {data && <NewInspectionSheet data={data} onClose={() => setData(null)} />}
    </>
  );
}
