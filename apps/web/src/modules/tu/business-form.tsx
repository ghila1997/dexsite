"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { LOGO_MAX_BYTES, LOGO_TYPES, logoExt, parseBusiness, type BusinessFields } from "./business";

type Props = { ownerId: string; initial: BusinessFields; logoUrl: string | null; initialsText: string };

/** "La tua impresa": dati e logo che compariranno in cima al preventivo. */
export function BusinessForm({ ownerId, initial, logoUrl, initialsText }: Props) {
  const refreshData = useRefreshData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const f = new FormData(e.currentTarget);
    const parsed = parseBusiness(Object.fromEntries(Array.from(f.entries()).map(([k, v]) => [k, String(v)])));
    if (!parsed.ok) return setMessage({ ok: false, text: parsed.error });
    setBusy(true);
    const { error } = await createClient().from("profiles").update(parsed.value).eq("owner_id", ownerId);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Impossibile salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato." });
    refreshData();
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const ext = logoExt(file.type);
    if (!ext || !(LOGO_TYPES as readonly string[]).includes(file.type)) return setMessage({ ok: false, text: "Il logo deve essere PNG o JPG." });
    if (file.size > LOGO_MAX_BYTES) return setMessage({ ok: false, text: "Il logo pesa troppo: massimo 2 MB." });
    setBusy(true);
    const supabase = createClient();
    // Un nome nuovo a ogni caricamento: niente copie vecchie nella cache del telefono.
    const path = `${ownerId}/logo-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("logos").upload(path, file, { contentType: file.type });
    if (upErr) {
      setBusy(false);
      return setMessage({ ok: false, text: "Impossibile caricare il logo. Riprova." });
    }
    const { error } = await supabase.from("profiles").update({ logo_path: path }).eq("owner_id", ownerId);
    if (!error) await removeOld(path);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Impossibile salvare il logo. Riprova." });
    refreshData();
  }

  async function removeOld(keep: string | null) {
    const supabase = createClient();
    const { data } = await supabase.storage.from("logos").list(ownerId);
    const old = (data ?? []).map((o) => `${ownerId}/${o.name}`).filter((p) => p !== keep);
    if (old.length > 0) await supabase.storage.from("logos").remove(old);
  }

  async function removeLogo() {
    setBusy(true);
    const { error } = await createClient().from("profiles").update({ logo_path: null }).eq("owner_id", ownerId);
    if (!error) await removeOld(null);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Impossibile togliere il logo. Riprova." });
    refreshData();
  }

  return (
    <>
      <section className="tile logo-row">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Il tuo logo" className="avatar big logo-img" />
        ) : (
          <span className="avatar big" aria-hidden="true">
            {initialsText}
          </span>
        )}
        <span className="stack-xs">
          <button type="button" className="chip action" disabled={busy} onClick={() => fileRef.current?.click()}>
            {logoUrl ? "Cambia logo" : "Carica il logo"}
          </button>
          {logoUrl && (
            <button type="button" className="chip" disabled={busy} onClick={() => void removeLogo()}>
              Togli
            </button>
          )}
          {/* Nel PDF il logo sta in alto a sinistra, al massimo 180×56: una foto quadrata viene piccola. */}
          <span className="small-note">Meglio orizzontale, su fondo bianco o trasparente (PNG).</span>
        </span>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => void upload(e.target.files?.[0])} />
      </section>

      <form className="form tile" onSubmit={save} noValidate>
        <div className="fields">
          <label>
            Nome
            <input name="first_name" defaultValue={initial.first_name ?? ""} maxLength={40} autoComplete="given-name" placeholder="Marco" />
          </label>
          <label>
            Cognome
            <input name="last_name" defaultValue={initial.last_name ?? ""} maxLength={60} autoComplete="family-name" placeholder="Rossi" />
          </label>
        </div>
        <label>
          Nome dell&apos;impresa
          <input name="business_name" defaultValue={initial.business_name ?? ""} maxLength={100} autoComplete="organization" />
        </label>
        <label>
          Partita IVA
          <input name="vat_number" defaultValue={initial.vat_number ?? ""} inputMode="numeric" maxLength={20} />
        </label>
        <div className="fields">
          <label>
            Telefono
            <input name="phone" defaultValue={initial.phone ?? ""} inputMode="tel" maxLength={40} autoComplete="tel" />
          </label>
          <label>
            Email
            <input name="contact_email" defaultValue={initial.contact_email ?? ""} inputMode="email" maxLength={120} autoComplete="email" />
          </label>
        </div>
        <label>
          Indirizzo (facoltativo)
          <input name="address" defaultValue={initial.address ?? ""} maxLength={200} autoComplete="street-address" />
        </label>
        <span className="muted">Compaiono in cima al preventivo in PDF.</span>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? "muted" : "error"}>
            {message.text}
          </p>
        )}
        <button type="submit" className="btn" disabled={busy}>
          Salva
        </button>
      </form>
    </>
  );
}
