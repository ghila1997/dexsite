"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { shrinkPhoto } from "./shrink";
import { pendingPhotos, photoStore, syncPhotos } from "./sync";
import { MAX_PER_ITEM, type PendingPhoto, type Photo } from "./types";

type Ctx = {
  photos: Photo[];
  canAdd: boolean;
  voci: { id: string; title: string }[];
  busy: boolean;
  error: string | null;
  add: (files: FileList, itemId: string | null) => Promise<void>;
  view: (photo: Photo) => void;
};

const PhotosCtx = createContext<Ctx | null>(null);

function usePhotos(): Ctx {
  const ctx = useContext(PhotosCtx);
  if (!ctx) throw new Error("PhotosProvider mancante");
  return ctx;
}

type ProviderProps = {
  inspectionId: string;
  ownerId: string;
  /** Foto gia' inviate, con il link firmato. */
  initial: Photo[];
  /** Sopralluogo aperto: si aggiungono foto (come i vocali). */
  canAdd: boolean;
  voci: { id: string; title: string }[];
  children: ReactNode;
};

/**
 * Foto del sopralluogo: quelle inviate (dal server) e quelle ancora nel telefono (coda, anche senza rete).
 * Una foto in coda si vede subito; sparisce dalla coda quando il server la restituisce.
 */
export function PhotosProvider({ inspectionId, ownerId, initial, canAdd, voci, children }: ProviderProps) {
  const refreshData = useRefreshData();
  const [local, setLocal] = useState<{ p: PendingPhoto; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    let alive = true;
    void pendingPhotos(inspectionId).then((list) => {
      if (!alive) return;
      setLocal(list.map((p) => ({ p, url: track(urls.current, URL.createObjectURL(p.blob)) })));
    });
    const all = urls.current;
    return () => {
      alive = false;
      for (const u of all) URL.revokeObjectURL(u);
      all.clear();
    };
  }, [inspectionId]);

  const photos = useMemo(() => {
    const sent = new Set(initial.map((p) => p.id));
    const waiting: Photo[] = local
      .filter((l) => !sent.has(l.p.id))
      .map((l) => ({ id: l.p.id, itemId: l.p.itemId, url: l.url, path: null, pending: true, createdAt: l.p.createdAt }));
    return [...initial, ...waiting];
  }, [initial, local]);

  async function add(files: FileList, itemId: string | null) {
    setError(null);
    const list = Array.from(files);
    if (list.length === 0) return;
    const room = itemId ? MAX_PER_ITEM - photos.filter((p) => p.itemId === itemId).length : list.length;
    if (room <= 0) return setError(`Massimo ${MAX_PER_ITEM} foto per riga.`);
    setBusy(true);
    let unreadable = 0;
    for (const file of list.slice(0, room)) {
      try {
        const blob = await shrinkPhoto(file);
        const p: PendingPhoto = { id: crypto.randomUUID(), ownerId, inspectionId, itemId, blob, createdAt: Date.now(), attempts: 0 };
        await photoStore.put(p);
        setLocal((prev) => [...prev, { p, url: track(urls.current, URL.createObjectURL(blob)) }]);
      } catch {
        unreadable++;
      }
    }
    setBusy(false);
    if (unreadable > 0) setError(unreadable === 1 ? "Impossibile leggere la foto." : `Impossibile leggere ${unreadable} foto.`);
    else if (list.length > room) setError(`Massimo ${MAX_PER_ITEM} foto per riga: aggiunte ${room}.`);
    const r = await syncPhotos();
    if (r.sent.length > 0) refreshData();
  }

  const viewed = photos.find((p) => p.id === viewing) ?? null;

  return (
    <PhotosCtx.Provider value={{ photos, canAdd, voci, busy, error, add, view: (p) => setViewing(p.id) }}>
      {children}
      {viewed && (
        <PhotoViewer
          photo={viewed}
          voci={voci}
          onClose={() => setViewing(null)}
          onChanged={() => {
            setViewing(null);
            refreshData();
          }}
        />
      )}
    </PhotosCtx.Provider>
  );
}

function track(set: Set<string>, url: string): string {
  set.add(url);
  return url;
}

/** Pulsante "Foto": sul telefono apre la scelta tra fotocamera e galleria. */
/** Pulsante che apre fotocamera o galleria; con `fab` e' il + verde in basso a destra (scheda Foto). */
export function AddPhotoButton({ itemId, label = "Foto", className = "btn ghost", fab = false }: { itemId: string | null; label?: string; className?: string; fab?: boolean }) {
  const { add, busy, canAdd } = usePhotos();
  const input = useRef<HTMLInputElement>(null);
  if (!canAdd) return null;
  return (
    <>
      {fab ? (
        <button type="button" className="add-fab" aria-label={busy ? "Elaborazione delle foto…" : "Aggiungi foto"} onClick={() => input.current?.click()} disabled={busy}>
          <Icon name="plus" size={30} />
        </button>
      ) : (
        <button type="button" className={className} onClick={() => input.current?.click()} disabled={busy}>
          <Icon name="camera" size={18} /> {busy ? "Elaborazione…" : label}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = e.target.files;
          if (files) void add(files, itemId);
          e.target.value = "";
        }}
      />
    </>
  );
}

/** Miniature di una voce (o di tutto il sopralluogo con `itemId` undefined). Un tocco apre la foto. */
export function PhotoThumbs({ itemId, max }: { itemId: string | null; max?: number }) {
  const { photos, view } = usePhotos();
  const own = photos.filter((p) => p.itemId === itemId);
  if (own.length === 0) return null;
  const shown = max ? own.slice(0, max) : own;
  return (
    <div className="thumbs">
      {shown.map((p) => (
        <button key={p.id} type="button" className={p.pending ? "thumb pending" : "thumb"} onClick={() => view(p)} aria-label="Apri la foto">
          {/* eslint-disable-next-line @next/next/no-img-element -- link firmato privato, niente ottimizzazione di Next */}
          <img src={p.url} alt="" loading="lazy" />
        </button>
      ))}
      {max && own.length > max && <span className="thumb-more">+{own.length - max}</span>}
    </div>
  );
}

/** Errore dell'ultima aggiunta (lettura, limite). */
export function PhotoError() {
  const { error } = usePhotos();
  return error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : null;
}

/** Quante foto: per il numero sulla scheda (di una sola voce con `itemId`). */
export function usePhotoCount(itemId?: string): number {
  const { photos } = usePhotos();
  return itemId === undefined ? photos.length : photos.filter((p) => p.itemId === itemId).length;
}

/** Scheda "Foto": quelle del sopralluogo senza voce, poi quelle di ogni voce. */
export function PhotosTab() {
  const { photos, voci, canAdd } = usePhotos();
  const free = photos.filter((p) => p.itemId === null);
  const withItem = voci.filter((v) => photos.some((p) => p.itemId === v.id));
  return (
    <div className="stack">
      <span className="muted">Uso interno: non compaiono nel preventivo.</span>
      <AddPhotoButton itemId={null} fab />
      <PhotoError />
      {photos.length === 0 && (
        <p className="muted empty">{canAdd ? "Nessuna foto. Aggiungile con il + o dalla singola riga." : "Nessuna foto."}</p>
      )}
      {free.length > 0 && (
        <div className="tile group stack-sm">
          <h3 className="group-title">Generali</h3>
          <PhotoThumbs itemId={null} />
        </div>
      )}
      {withItem.map((v) => (
        <div key={v.id} className="tile group stack-sm">
          <h3 className="group-title">{v.title}</h3>
          <PhotoThumbs itemId={v.id} />
        </div>
      ))}
      {canAdd && <div className="fab-space" aria-hidden="true" />}
    </div>
  );
}

/** La foto grande: si sposta su un'altra voce (o tra quelle del sopralluogo) o si elimina. */
function PhotoViewer({ photo, voci, onClose, onChanged }: { photo: Photo; voci: { id: string; title: string }[]; onClose: () => void; onChanged: () => void }) {
  const [error, setError] = useState<string | null>(null);

  async function move(itemId: string | null) {
    setError(null);
    const { error: err } = await createClient().from("inspection_photos").update({ item_id: itemId }).eq("id", photo.id);
    if (err) return setError("Impossibile spostarla. Riprova.");
    onChanged();
  }

  return (
    <Sheet title="Foto" onClose={onClose}>
      <div className="stack photo-view">
        {/* eslint-disable-next-line @next/next/no-img-element -- link firmato privato */}
        <img src={photo.url} alt="Foto del sopralluogo" />
        {photo.pending ? (
          <p className="muted">In attesa di invio: partirà appena torna la connessione.</p>
        ) : (
          <>
            <label>
              Collegata a
              <select value={photo.itemId ?? ""} onChange={(e) => void move(e.target.value || null)}>
                <option value="">Generale (nessuna riga)</option>
                {voci.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            </label>
            <ConfirmButton
              title="Elimina la foto"
              className="btn ghost danger"
              confirm={{
                question: "Eliminare questa foto?",
                button: "Elimina",
                run: async () => {
                  const supabase = createClient();
                  const { error: fileErr } = await supabase.storage.from("photos").remove([photo.path!]);
                  if (fileErr) throw new Error("Impossibile eliminare la foto. Controlla la connessione e riprova.");
                  const { error: rowErr } = await supabase.from("inspection_photos").delete().eq("id", photo.id);
                  if (rowErr) throw new Error("Impossibile eliminarla. Riprova.");
                  onChanged();
                },
              }}
            >
              <Icon name="trash" size={18} /> Elimina
            </ConfirmButton>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
