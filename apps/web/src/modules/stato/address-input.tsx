"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/modules/aspetto/icons";

export type PickedPlace = { address: string; lat: number; lng: number; precise: boolean };
type Suggestion = { placeId: string; main: string; secondary: string };

const DEBOUNCE_MS = 300;

function newSession(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

async function post<T>(body: object): Promise<{ status: number; data: T | null }> {
  try {
    const res = await fetch("/api/places", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: res.status, data: res.ok ? ((await res.json()) as T) : null };
  } catch {
    return { status: 0, data: null };
  }
}

/**
 * Campo indirizzo con i suggerimenti di Google Maps mentre si scrive (dalle 3 lettere, dopo una pausa breve).
 * Scegliendone uno arriva l'indirizzo pulito e il punto esatto. Si puo' sempre scrivere a mano: se i suggerimenti
 * non sono attivi (manca la chiave) o non c'e' rete, resta un campo normale.
 */
/** L'indirizzo del cliente nei moduli con FormData: lo stesso campo con i suggerimenti, valore nel `name`. */
export function AddressField({ name, defaultValue, placeholder }: { name: string; defaultValue: string; placeholder?: string }) {
  const [value, setValue] = useState(defaultValue);
  return <AddressInput name={name} value={value} onChange={setValue} onPick={(p) => setValue(p.address)} placeholder={placeholder} />;
}

export function AddressInput({
  value,
  onChange,
  onPick,
  name,
  placeholder = "Via, numero, città",
  onUnavailable,
}: {
  value: string;
  onChange: (text: string) => void;
  onPick: (place: PickedPlace) => void;
  name?: string;
  placeholder?: string;
  /** I suggerimenti non sono attivi (manca la chiave di Google). */
  onUnavailable?: () => void;
}) {
  const listId = useId();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loadingPick, setLoadingPick] = useState(false);
  const session = useRef(newSession());
  const off = useRef(false);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  function type(text: string) {
    onChange(text);
    if (timer.current) clearTimeout(timer.current);
    if (off.current || text.trim().length < 3) {
      setItems([]);
      return;
    }
    timer.current = setTimeout(async () => {
      const mine = ++seq.current;
      const { status, data } = await post<{ suggestions: Suggestion[] }>({ input: text.trim(), session: session.current });
      if (status === 503) {
        off.current = true;
        onUnavailable?.();
      }
      if (mine !== seq.current) return;
      setItems(data?.suggestions.slice(0, 5) ?? []);
      setOpen(true);
    }, DEBOUNCE_MS);
  }

  async function choose(s: Suggestion) {
    seq.current++;
    setOpen(false);
    setItems([]);
    onChange(s.secondary ? `${s.main}, ${s.secondary}` : s.main);
    setLoadingPick(true);
    const { data } = await post<{ place: PickedPlace | null }>({ placeId: s.placeId, session: session.current });
    setLoadingPick(false);
    // La sessione finisce con la scelta: la prossima ricerca e' un'altra.
    session.current = newSession();
    if (data?.place) onPick(data.place);
  }

  return (
    <div className="addr-input">
      <input
        name={name}
        value={value}
        onChange={(e) => type(e.target.value)}
        onFocus={() => items.length > 0 && setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={200}
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-busy={loadingPick}
      />
      {open && items.length > 0 && (
        <ul id={listId} role="listbox" className="addr-suggest" aria-label="Suggerimenti da Google Maps">
          {items.map((s) => (
            <li key={s.placeId} role="option" aria-selected="false">
              {/* mousedown: sceglie prima che il campo perda il fuoco e chiuda la lista. */}
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void choose(s)}>
                <Icon name="pin" size={16} />
                <span className="row-text">
                  <span className="row-title">{s.main}</span>
                  {s.secondary && <span className="row-sub one-line">{s.secondary}</span>}
                </span>
              </button>
            </li>
          ))}
          <li className="addr-suggest-by" aria-hidden="true">
            Google Maps
          </li>
        </ul>
      )}
    </div>
  );
}
