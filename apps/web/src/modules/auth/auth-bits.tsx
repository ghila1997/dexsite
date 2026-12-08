"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { authErrorMessage } from "./messages";
import type { Notice } from "./callback";

/** Dove torna il link delle email: il callback di questo sito (deve stare negli URL consentiti di Supabase). */
export function callbackUrl(next?: string): string {
  const u = new URL("/auth/callback", window.location.origin);
  if (next) u.searchParams.set("next", next);
  return u.toString();
}

/** Campo password con l'occhio per vederla: niente "ripeti la password". */
export function PasswordField(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  placeholder: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label htmlFor={props.id}>
      {props.label}
      <span className="pw-field">
        <input
          id={props.id}
          type={show ? "text" : "password"}
          autoComplete={props.autoComplete}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          placeholder={props.placeholder}
          required
        />
        <button
          type="button"
          className="pw-eye"
          aria-label={show ? "Nascondi password" : "Mostra password"}
          aria-pressed={show}
          onClick={() => setShow(!show)}
        >
          <Icon name="eye" />
        </button>
      </span>
    </label>
  );
}

export function NoticeBox({ notice }: { notice: Notice }) {
  return (
    <p role="status" className={`auth-notice ${notice.tone}`}>
      {notice.text}
    </p>
  );
}

/** Rimanda l'email di conferma all'indirizzo indicato. */
export function ResendButton({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    const clean = email.trim().toLowerCase();
    if (!clean.includes("@")) return setError("Scrivi prima la tua email qui sopra.");
    setError(null);
    setState("busy");
    const { error: err } = await createClient().auth.resend({
      type: "signup",
      email: clean,
      options: { emailRedirectTo: callbackUrl() },
    });
    if (err) {
      setState("idle");
      return setError(authErrorMessage(err));
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <p role="status" className="auth-notice ok">
        Email inviata. Controlla anche nello spam.
      </p>
    );
  }
  return (
    <div className="resend">
      <button type="button" className="btn ghost" onClick={resend} disabled={state === "busy"}>
        <Icon name="mail" /> {state === "busy" ? "Invio…" : "Rimanda l'email di conferma"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
