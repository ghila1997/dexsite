import type { ClientHint, Suggestion } from "./hint";

/** Cosa mostra il riquadro «Da completare» in cima al sopralluogo. */
export type TodoClient =
  | { kind: "known"; clientId: string; name: string; address: string }
  | { kind: "new"; name: string }
  | { kind: "none" };

export type TodoState = {
  /** Il vocale e' ancora in lettura: righe grigie, nessun pulsante. */
  loading: boolean;
  /** Il vocale non si e' letto: si sceglie a mano. */
  failed: boolean;
  /** null = il cliente c'e' gia'. */
  client: TodoClient | null;
  /** null = l'indirizzo dei lavori c'e' gia' (o il sopralluogo e' chiuso). spoken: quello detto, da confermare. */
  place: { spoken: string | null } | null;
};

type Input = {
  hasClient: boolean;
  address: string | null;
  closed: boolean;
  /** Un vocale e' in coda o in elaborazione. */
  processing: boolean;
  /** Un vocale e' finito in errore. */
  noteError: boolean;
  hint: ClientHint | null;
  suggestion: Suggestion | null;
};

/**
 * Prima il cliente, poi il luogo dei lavori. Finche' il vocale non e' letto non si mostra nessun pulsante: il
 * riquadro compare tutto insieme, gia' giusto, invece di cambiare sotto le dita dopo qualche secondo.
 * null = niente da completare.
 */
export function todoState(i: Input): TodoState | null {
  const needClient = !i.hasClient;
  const needPlace = !i.closed && !i.address?.trim();
  if (!needClient && !needPlace) return null;

  const loading = i.processing && !i.hint;
  const s = i.suggestion;
  const client: TodoClient | null = !needClient
    ? null
    : s?.kind === "client"
      ? { kind: "known", clientId: s.clientId, name: s.clientName, address: s.address }
      : s?.kind === "new" && s.name
        ? { kind: "new", name: s.name }
        : { kind: "none" };
  const spoken = i.hint?.address ?? (s?.kind === "client" ? s.address || null : null);

  return {
    loading,
    failed: !loading && !i.processing && i.noteError && !i.hint,
    client,
    place: needPlace ? { spoken: spoken?.trim() || null } : null,
  };
}
