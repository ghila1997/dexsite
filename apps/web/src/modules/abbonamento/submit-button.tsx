"use client";

import { useFormStatus } from "react-dom";

/** Pulsante di invio che dice "sto lavorando" e non si tocca due volte. */
export function SubmitButton({ label, busyLabel, wide }: { label: string; busyLabel: string; wide?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={wide ? "btn wide" : "btn"} disabled={pending} aria-busy={pending}>
      {pending ? busyLabel : label}
    </button>
  );
}
