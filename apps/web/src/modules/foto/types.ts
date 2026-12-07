/** Una foto da inviare, ferma nel telefono finche' l'invio non e' confermato (come i vocali). */
export type PendingPhoto = {
  /** Generato sul telefono: un nuovo tentativo non crea doppioni. */
  id: string;
  ownerId: string;
  inspectionId: string;
  /** La voce a cui appartiene; null = foto del sopralluogo. */
  itemId: string | null;
  /** JPEG gia' ridotto. */
  blob: Blob;
  createdAt: number;
  attempts: number;
};

/** Una foto da mostrare: gia' inviata (link firmato) o ancora nel telefono. */
export type Photo = {
  id: string;
  itemId: string | null;
  url: string;
  /** Percorso nel bucket (per eliminarla); null se ancora nel telefono. */
  path: string | null;
  /** Ancora nel telefono: non si sposta ne' si elimina finche' non e' partita. */
  pending: boolean;
  createdAt: number;
};

/** Al massimo per voce: il telefono e lo spazio restano sotto controllo. */
export const MAX_PER_ITEM = 10;
/** Lato lungo della foto ridotta, in pixel: si vede bene e pesa circa 300 KB. */
export const MAX_SIDE = 1600;
