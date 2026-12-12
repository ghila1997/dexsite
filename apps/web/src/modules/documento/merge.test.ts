import { describe, expect, it } from "vitest";
import { parseAiOutput, planMerge, removedKey } from "./merge";
import type { DocItem } from "./types";
import type { CatalogEntry } from "@/modules/listino/types";

function item(over: Partial<DocItem> & { id: string }): DocItem {
  return {
    zone: "items",
    title: "Voce",
    detail: null,
    includedMaterial: null,
    materialIncluded: false,
    room: null,
    quantity: null,
    unit: null,
    visibility: "pdf",
    excluded: false,
    touched: false,
    done: false,
    blocksPrice: false,
    linkedItemId: null,
    sortOrder: 1000,
    spokenTitle: null, kind: "work", catalogItemId: null, catalogGuessId: null, unitPrice: null, materialCost: null, spokenPrice: null,
    ...over,
  };
}

const emptyAdd = {
  ref: "a1",
  zone: "items",
  title: "Imbiancatura",
  said: null,
  kind: null,
  detail: null,
  room: null,
  quantity: null,
  unit: null,
  visibility: "pdf",
  blocks_price: false,
  linked_to: null,
  catalog_item_id: null,
  catalog_guess_id: null,
  spoken_price: null,
};

describe("parseAiOutput", () => {
  it("accetta un output valido", () => {
    const out = parseAiOutput({ add: [emptyAdd], update: [] });
    expect(out.add).toHaveLength(1);
  });
  it("rifiuta una zona inesistente", () => {
    expect(() => parseAiOutput({ add: [{ ...emptyAdd, zone: "prezzi" }], update: [] })).toThrow();
  });
  it("rifiuta un output che non e' un oggetto con add e update", () => {
    expect(() => parseAiOutput({ foo: 1 })).toThrow();
    expect(() => parseAiOutput("testo")).toThrow();
  });
  it("ignora campi extra come i prezzi: non passano mai", () => {
    const out = parseAiOutput({ add: [{ ...emptyAdd, price: 99 }], update: [] });
    expect(out.add[0]).not.toHaveProperty("price");
  });
});

describe("planMerge", () => {
  it("non ricrea una voce eliminata a mano, anche con maiuscole, spazi o ambiente diversi", () => {
    const removed = [removedKey("items", "Stuccare crepe")];
    const plan = planMerge(
      [],
      parseAiOutput({
        add: [
          { ...emptyAdd, ref: "a", zone: "items", title: "  stuccare   CREPE ", room: "Bagno" },
          { ...emptyAdd, ref: "b", zone: "tasks", title: "Stuccare crepe" },
          { ...emptyAdd, ref: "c", zone: "items", title: "Soffitto" },
        ],
        update: [],
      }),
      "n",
      [],
      removed,
    );
    // Stessa voce nelle voci: scartata. Come attivita' e' un'altra cosa: resta.
    expect(plan.inserts.map((i) => `${i.zone}:${i.title}`)).toEqual(["tasks:Stuccare crepe", "items:Soffitto"]);
  });

  it("aggiunge righe nuove in fondo alla loro zona, con l'origine del vocale", () => {
    const existing = [item({ id: "e1", zone: "items", sortOrder: 2000 })];
    const plan = planMerge(existing, parseAiOutput({ add: [{ ...emptyAdd, ref: "n1", title: "Soffitto" }], update: [] }), "note-1");
    expect(plan.inserts).toHaveLength(1);
    expect(plan.inserts[0]).toMatchObject({ title: "Soffitto", sourceNoteId: "note-1" });
    expect(plan.inserts[0].sortOrder).toBeGreaterThan(2000);
  });

  it("non duplica una riga gia' presente (stessa zona, titolo e ambiente)", () => {
    const existing = [item({ id: "e1", title: "Imbiancatura  pareti", room: "Salotto" })];
    const plan = planMerge(
      existing,
      parseAiOutput({ add: [{ ...emptyAdd, title: "imbiancatura pareti", room: "salotto" }], update: [] }),
      "n",
    );
    expect(plan.inserts).toHaveLength(0);
  });

  it("riusa il nome dell'ambiente gia' presente invece di crearne uno scritto diversamente", () => {
    const existing = [item({ id: "e1", room: "Camera da letto" })];
    const plan = planMerge(
      existing,
      parseAiOutput({ add: [{ ...emptyAdd, title: "Luci", room: "camera da letto " }], update: [] }),
      "n",
    );
    expect(plan.inserts[0].room).toBe("Camera da letto");
  });

  it("anche tra le righe nuove dello stesso vocale gli ambienti restano coerenti", () => {
    const plan = planMerge(
      [],
      parseAiOutput({
        add: [
          { ...emptyAdd, ref: "a", title: "Prese", room: "Cucina" },
          { ...emptyAdd, ref: "b", title: "Luci", room: "cucina" },
        ],
        update: [],
      }),
      "n",
    );
    expect(plan.inserts.map((i) => i.room)).toEqual(["Cucina", "Cucina"]);
  });

  it("aggiorna una riga non toccata, solo con i campi non nulli", () => {
    const existing = [item({ id: "e1", title: "Pareti", quantity: 30, unit: "mq", room: "Salotto" })];
    const plan = planMerge(
      existing,
      parseAiOutput({ add: [], update: [{ id: "e1", title: null, detail: null, room: null, quantity: 40, unit: null, spoken_price: null }] }),
      "n",
    );
    expect(plan.updates).toEqual([{ id: "e1", patch: { quantity: 40 } }]);
  });

  it("non sovrascrive mai una riga toccata a mano", () => {
    const existing = [item({ id: "e1", quantity: 30, touched: true })];
    const plan = planMerge(
      existing,
      parseAiOutput({ add: [], update: [{ id: "e1", title: null, detail: null, room: null, quantity: 99, unit: null, spoken_price: null }] }),
      "n",
    );
    expect(plan.updates).toEqual([]);
    expect(plan.skippedTouched).toBe(1);
  });

  it("ignora gli aggiornamenti a righe che non esistono", () => {
    const plan = planMerge([], parseAiOutput({ add: [], update: [{ id: "fantasma", title: "x", detail: null, room: null, quantity: null, unit: null, spoken_price: null }] }), "n");
    expect(plan.updates).toEqual([]);
  });

  it("risolve il collegamento di un'attivita' a una voce esistente o nuova", () => {
    const existing = [item({ id: "e1", title: "Tinteggiatura" })];
    const plan = planMerge(
      existing,
      parseAiOutput({
        add: [
          { ...emptyAdd, ref: "v2", title: "Ripristino crepe" },
          { ...emptyAdd, ref: "t1", zone: "tasks", title: "Confermare il colore", blocks_price: true, linked_to: "e1" },
          { ...emptyAdd, ref: "t2", zone: "tasks", title: "Chiedere misura crepe", blocks_price: true, linked_to: "new:v2" },
        ],
        update: [],
      }),
      "n",
    );
    const t1 = plan.inserts.find((i) => i.title === "Confermare il colore");
    const t2 = plan.inserts.find((i) => i.title === "Chiedere misura crepe");
    expect(t1?.linkedTo).toEqual({ kind: "existing", id: "e1" });
    expect(t2?.linkedTo).toEqual({ kind: "new", ref: "v2" });
  });

  it("un collegamento a qualcosa che non esiste viene scartato", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, zone: "tasks", title: "Richiamare", blocks_price: true, linked_to: "boh" }], update: [] }),
      "n",
    );
    expect(plan.inserts[0].linkedTo).toBeNull();
    expect(plan.inserts[0].blocksPrice).toBe(false);
  });

  it("blocks_price vale solo per le attivita'", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, zone: "items", blocks_price: true }], update: [] }), "n");
    expect(plan.inserts[0].blocksPrice).toBe(false);
  });

  it("scarta le righe senza titolo e limita il numero di righe per vocale", () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ ...emptyAdd, ref: `r${i}`, title: `Voce ${i}` }));
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "   " }, ...many], update: [] }), "n");
    expect(plan.inserts.length).toBe(40);
    expect(plan.inserts.every((i) => i.title.trim().length > 0)).toBe(true);
  });
});

const catalog: CatalogEntry[] = [
  { id: "cat-1", name: "Presa schuko", unit: "pz", price: 55, materialCost: 8, kind: "work", includedMaterial: null, materialIncluded: false, synonyms: [] },
  { id: "cat-2", name: "Faretto a incasso", unit: "pz", price: 40, materialCost: null, kind: "work", includedMaterial: null, materialIncluded: false, synonyms: ["faretto"] },
];

describe("planMerge con listino e prezzi detti", () => {
  it("abbinata al listino: copia prezzo, costo e ore", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Presa schuko", quantity: 2, unit: null, catalog_item_id: "cat-1" }], update: [] }),
      "n",
      catalog,
    );
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: "cat-1", unitPrice: 55, materialCost: 8, unit: "pz" });
  });
  it("una voce di listino inesistente viene ignorata", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, catalog_item_id: "fantasma" }], update: [] }), "n", catalog);
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: null, unitPrice: null });
  });
  it("il prezzo detto a voce si conserva come suggerimento, non come prezzo", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, spoken_price: 200 }], update: [] }), "n");
    expect(plan.inserts[0]).toMatchObject({ spokenPrice: 200, unitPrice: null });
  });
  it("un prezzo detto dopo aggiorna il suggerimento di una riga non toccata", () => {
    const plan = planMerge(
      [item({ id: "e1" })],
      parseAiOutput({ add: [], update: [{ id: "e1", title: null, detail: null, room: null, quantity: null, unit: null, spoken_price: 150 }] }),
      "n",
    );
    expect(plan.updates).toEqual([{ id: "e1", patch: { spokenPrice: 150 } }]);
  });
  it("prezzi negativi rifiutati", () => {
    expect(() => parseAiOutput({ add: [{ ...emptyAdd, spoken_price: -5 }], update: [] })).toThrow();
  });
});

describe("planMerge: abbinamento esatto e suggerimenti", () => {
  it("nome o sinonimo identico: abbinato dal codice anche se l'AI non l'ha fatto", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Faretto" }], update: [] }), "n", catalog);
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: "cat-2", unitPrice: 40, catalogGuessId: null });
  });
  it("suggerimento incerto valido: resta un suggerimento, nessun prezzo copiato", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Faretti LED", catalog_guess_id: "cat-2" }], update: [] }), "n", catalog);
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: null, catalogGuessId: "cat-2", unitPrice: null });
  });
  it("suggerimento verso una voce inesistente: scartato", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, catalog_guess_id: "boh" }], update: [] }), "n", catalog);
    expect(plan.inserts[0].catalogGuessId).toBeNull();
  });
  it("se abbinata con certezza, nessun suggerimento", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, catalog_item_id: "cat-1", catalog_guess_id: "cat-2" }], update: [] }), "n", catalog);
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: "cat-1", catalogGuessId: null });
  });
});

describe("planMerge: il tempo di lavoro sta nel tempo della voce (decisione 2026-12-12)", () => {
  it("tempo detto nei campi del tempo: la quantita' resta pezzi", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Sostituzione prese", kind: "material", quantity: 3, unit: "pz", labor_qty: 1.5, labor_unit: "ore" }], update: [], labor_total: null }),
      "n",
    );
    expect(plan.inserts[0]).toMatchObject({ quantity: 3, unit: "pz", laborQty: 1.5, laborUnit: "ore", kind: "material" });
    expect(plan.laborTotal).toBeNull();
  });
  it("tempo scritto dall'AI come quantita' di un lavoro: passa nel tempo, mai manodopera a tempo", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Sistemare il soffitto", kind: "work", quantity: 4, unit: "ore" }], update: [] }), "n");
    expect(plan.inserts[0]).toMatchObject({ kind: "work", quantity: null, unit: null, laborQty: 4, laborUnit: "ore" });
  });
  it("stesso tempo su due lavori diversi: restano tutti e due, ognuno sulla sua voce", () => {
    const labor = item({ id: "lab", title: "Ritocchi soffitto" });
    const plan = planMerge(
      [labor],
      parseAiOutput({
        add: [{ ...emptyAdd, title: "Cambio presa", labor_qty: 3, labor_unit: "ore" }],
        update: [{ id: "lab", title: null, detail: null, room: null, quantity: null, unit: null, labor_qty: 3, labor_unit: "ore", spoken_price: null }],
      }),
      "n",
    );
    expect(plan.inserts[0]).toMatchObject({ laborQty: 3, laborUnit: "ore" });
    expect(plan.updates).toEqual([{ id: "lab", patch: { laborQty: 3, laborUnit: "ore" } }]);
  });
  it("una voce 'Manodopera' dell'AI non si crea mai: il suo tempo diventa il tempo totale", () => {
    const plan = planMerge(
      [],
      parseAiOutput({
        add: [
          { ...emptyAdd, ref: "r1", title: "Sostituzione rubinetto", labor_qty: 2, labor_unit: "ore" },
          { ...emptyAdd, ref: "r3", title: "Manodopera", quantity: 3, unit: "giornate" },
        ],
        update: [],
      }),
      "n",
    );
    expect(plan.inserts.map((i) => i.title)).toEqual(["Sostituzione rubinetto"]);
    expect(plan.laborTotal).toEqual({ qty: 3, unit: "giornate", price: null, seenHours: 2 });
  });
  it("tempo per tutto: diventa il totale, con le ore delle voci in quel momento", () => {
    const existing = item({ id: "e1", title: "Quadro", kind: "material", laborQty: 1, laborUnit: "ore" });
    const plan = planMerge(
      [existing],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Tracce", kind: "work" }], update: [], labor_total: { qty: 2, unit: "giornate" } }),
      "n",
    );
    expect(plan.laborTotal).toEqual({ qty: 2, unit: "giornate", price: null, seenHours: 1 });
    expect(plan.inserts[0].laborQty).toBeNull();
  });
  it("tempo detto a pezzo: lo moltiplica l'app per i pezzi", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Prese", kind: "material", quantity: 3, unit: "pz", labor_qty: 0.5, labor_unit: "ore", labor_per_piece: true }], update: [] }), "n");
    expect(plan.inserts[0]).toMatchObject({ quantity: 3, laborQty: 1.5, laborUnit: "ore" });
  });
  it("manodopera detta in euro: diventa il totale in euro, nessuna nota", () => {
    const plan = planMerge([], parseAiOutput({ add: [], update: [], labor_total: { qty: null, unit: null, price: 150, said: "per la manodopera 150 euro" } }), "n");
    expect(plan.laborTotal).toEqual({ qty: null, unit: null, price: 150, seenHours: 0 });
    expect(plan.inserts).toEqual([]);
  });
  it("tempo con piu' persone: durata × persone, e il conto nel dettaglio", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Cappotto", kind: "work", labor_qty: 3, labor_unit: "giornate", labor_people: 2 }], update: [], labor_total: null }),
      "n",
    );
    expect(plan.inserts[0]).toMatchObject({ laborQty: 6, laborUnit: "giornate", detail: "3 giornate × 2 persone" });
    const total = planMerge([], parseAiOutput({ add: [], update: [], labor_total: { qty: 5, unit: "giornate", price: null, people: 3, said: "una settimana in tre" } }), "n");
    expect(total.laborTotal).toMatchObject({ qty: 15, unit: "giornate" });
  });
  it("tempo per tutto vago: nessun numero, le parole in una nota", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [], update: [], labor_total: { qty: null, unit: "giornate", said: "qualche settimana" } }),
      "n",
    );
    expect(plan.laborTotal).toBeNull();
    expect(plan.inserts).toMatchObject([{ zone: "context", title: "Tempo di lavoro", detail: "qualche settimana", visibility: "internal" }]);
  });
  it("sola fornitura: tempo 0 (nessuna manodopera), anche se l'AI scrive un tempo", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Stucco", kind: "material", quantity: 2, unit: "pz", supply_only: true, labor_qty: 1, labor_unit: "ore" }], update: [] }),
      "n",
    );
    expect(plan.inserts[0]).toMatchObject({ laborQty: 0, laborUnit: null, quantity: 2 });
  });
  it("una spesa a giornate (noleggio) resta spesa con la sua quantita', senza tempo", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Noleggio trabattello", kind: "expense", quantity: 3, unit: "giornate" }], update: [] }), "n");
    expect(plan.inserts[0]).toMatchObject({ kind: "expense", quantity: 3, unit: "giornate", laborQty: null });
  });
  it("tempo che richiede un conto: numero vuoto, unita' tenuta", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Cappotto", kind: "work", labor_qty: null, labor_unit: "giornate", detail: "una settimana in tre" }], update: [] }), "n");
    expect(plan.inserts[0]).toMatchObject({ laborQty: null, laborUnit: "giornate" });
  });
  it("una riga a tempo di prima (Manodopera 2 ore) aggiornata: ore e giornate restano la sua quantita'", () => {
    const old = item({ id: "old", title: "Manodopera", kind: "labor", quantity: 2, unit: "ore" });
    const plan = planMerge(
      [old],
      parseAiOutput({ add: [], update: [{ id: "old", title: null, detail: null, room: null, quantity: 3, unit: "ore", labor_qty: null, labor_unit: null, spoken_price: null }] }),
      "n",
    );
    expect(plan.updates).toEqual([{ id: "old", patch: { quantity: 3, unit: "ore" } }]);
  });
  it("tempo detto per una voce gia' presente toccata a mano: non si tocca", () => {
    const t = item({ id: "t", title: "Prese", touched: true });
    const plan = planMerge(
      [t],
      parseAiOutput({ add: [], update: [{ id: "t", title: null, detail: null, room: null, quantity: null, unit: null, labor_qty: 2, labor_unit: "ore", spoken_price: null }] }),
      "n",
    );
    expect(plan.updates).toEqual([]);
    expect(plan.skippedTouched).toBe(1);
  });
  it("abbinamento per oggetto: 'Sostituzione faretti' abbinata al materiale Faretto prende il tipo e l'acquisto", () => {
    const faretto: CatalogEntry = { id: "cat-f", name: "Faretto", unit: "pz", price: null, materialCost: 12, kind: "material", includedMaterial: null, materialIncluded: false, synonyms: [] };
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Sostituzione faretti", kind: "work", quantity: 2, unit: "pz", catalog_item_id: "cat-f" }], update: [] }),
      "n",
      [faretto],
    );
    expect(plan.inserts[0]).toMatchObject({ title: "Sostituzione faretti", kind: "material", catalogItemId: "cat-f", materialCost: 12, quantity: 2 });
  });
});

describe("planMerge: unita' diverse dal listino", () => {
  const pittura: CatalogEntry = { id: "cat-p", name: "Pittura lavabile", unit: "l", price: null, materialCost: 10, kind: "material", includedMaterial: null, materialIncluded: false, synonyms: [] };
  it("50 mq abbinati dall'AI a una voce al litro: solo suggerimento, nessun valore copiato", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Tinteggiatura pareti", quantity: 50, unit: "mq", catalog_item_id: "cat-p" }], update: [] }),
      "n",
      [pittura],
    );
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: null, catalogGuessId: "cat-p", materialCost: null, unitPrice: null, unit: "mq" });
  });
  it("stessa unita' scritta diversamente: abbinamento certo", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Pittura lavabile", quantity: 5, unit: "litri", catalog_item_id: "cat-p" }], update: [] }),
      "n",
      [pittura],
    );
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: "cat-p", materialCost: 10 });
  });
});

describe("planMerge: le note nascono private", () => {
  it("una riga context resta 'internal' anche se l'AI dice 'pdf'", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, ref: "c1", zone: "context", title: "Budget", visibility: "pdf" }], update: [] }), "note-1");
    expect(plan.inserts[0].visibility).toBe("internal");
  });

  it("una voce di lavoro mantiene la visibilita' dell'AI", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, ref: "v1", title: "Soffitto", visibility: "pdf" }], update: [] }), "note-1");
    expect(plan.inserts[0].visibility).toBe("pdf");
  });
});

describe("planMerge: tipo di voce e parole dette", () => {
  it("abbinata al listino: il tipo viene dal listino, le parole dette restano", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Presa schuko", said: "prese da incasso", kind: "material", quantity: 2, catalog_item_id: "cat-1" }], update: [] }),
      "n",
      catalog,
    );
    expect(plan.inserts[0]).toMatchObject({ kind: "work", spokenTitle: "prese da incasso", catalogItemId: "cat-1" });
  });
  it("voce non abbinata: le parole dette non servono", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Smaltimento macerie", said: "smaltimento delle macerie", kind: "expense" }], update: [] }), "n");
    expect(plan.inserts[0].spokenTitle).toBeNull();
  });
  it("parole dette uguali al titolo: non si ripetono", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Faretto", said: " faretto " }], update: [] }), "n");
    expect(plan.inserts[0].spokenTitle).toBeNull();
  });
  it("voce nuova: il tipo proposto dall'AI, senza tipo lavorazione", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, ref: "a", title: "Smaltimento macerie", kind: "expense" }, { ...emptyAdd, ref: "b", title: "Rasatura" }], update: [] }),
      "n",
    );
    expect(plan.inserts.map((i) => i.kind)).toEqual(["expense", "work"]);
  });
  it("attivita' e note non hanno tipo ne' parole dette", () => {
    const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, zone: "tasks", title: "Richiamare", said: "richiamalo", kind: "work" }], update: [] }), "n");
    expect(plan.inserts[0]).toMatchObject({ kind: null, spokenTitle: null });
  });

  describe("materiale compreso", () => {
    const tinteggio: CatalogEntry = { id: "cat-t", name: "Tinteggio pareti", unit: "mq", price: 9, materialCost: 3, kind: "work", includedMaterial: "pittura lavabile", materialIncluded: true, synonyms: [] };
    const upd = { id: "e1", title: null, detail: null, room: null, quantity: null, unit: null, spoken_price: null };

    it("detto nel vocale: resta sulla voce di lavoro", () => {
      const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Tinteggio sala", kind: "work", included_material: " lavabile bianca " }], update: [] }), "n");
      expect(plan.inserts[0]).toMatchObject({ includedMaterial: "lavabile bianca", materialIncluded: true });
    });
    it("detto solo 'materiale compreso': con materiale, senza nota", () => {
      const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Presa", kind: "work", included_material: "Materiale compreso" }], update: [] }), "n");
      expect(plan.inserts[0]).toMatchObject({ includedMaterial: null, materialIncluded: true });
    });
    it("listino con materiale ma senza nota: con materiale anche la riga", () => {
      const presa: CatalogEntry = { ...tinteggio, id: "cat-p", name: "Presa", unit: "pz", includedMaterial: null };
      const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Presa", quantity: 2, unit: "pz", catalog_item_id: "cat-p" }], update: [] }), "n", [presa]);
      expect(plan.inserts[0]).toMatchObject({ includedMaterial: null, materialIncluded: true });
    });
    it("niente detto e listino senza materiale: solo manodopera", () => {
      const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Tinteggio", kind: "work" }], update: [] }), "n");
      expect(plan.inserts[0]).toMatchObject({ includedMaterial: null, materialIncluded: false });
    });
    it("abbinata al listino senza materiale detto: prende quello del listino", () => {
      const plan = planMerge([], parseAiOutput({ add: [{ ...emptyAdd, title: "Tinteggio pareti", quantity: 30, unit: "mq", catalog_item_id: "cat-t" }], update: [] }), "n", [tinteggio]);
      expect(plan.inserts[0].includedMaterial).toBe("pittura lavabile");
    });
    it("quello detto vale piu' del listino", () => {
      const plan = planMerge(
        [],
        parseAiOutput({ add: [{ ...emptyAdd, title: "Tinteggio pareti", quantity: 30, unit: "mq", catalog_item_id: "cat-t", included_material: "smalto avorio" }], update: [] }),
        "n",
        [tinteggio],
      );
      expect(plan.inserts[0].includedMaterial).toBe("smalto avorio");
    });
    it("materiali, spese, note e attivita' non comprendono materiale", () => {
      const plan = planMerge(
        [],
        parseAiOutput({
          add: [
            { ...emptyAdd, ref: "a", title: "Pittura", kind: "material", included_material: "pittura" },
            { ...emptyAdd, ref: "b", title: "Noleggio", kind: "expense", included_material: "ponteggio" },
            { ...emptyAdd, ref: "c", zone: "tasks", title: "Richiamare", included_material: "pittura" },
          ],
          update: [],
        }),
        "n",
      );
      expect(plan.inserts.map((i) => [i.includedMaterial, i.materialIncluded])).toEqual([
        [null, false],
        [null, false],
        [null, false],
      ]);
    });
    it("un aggiornamento aggiunge il materiale a una voce di lavoro non toccata", () => {
      const plan = planMerge([item({ id: "e1", title: "Tinteggio", kind: "work" })], parseAiOutput({ add: [], update: [{ ...upd, included_material: "lavabile" }] }), "n");
      expect(plan.updates[0].patch).toEqual({ includedMaterial: "lavabile" });
    });
    it("un aggiornamento non mette materiale compreso su un materiale", () => {
      const plan = planMerge([item({ id: "e1", title: "Pittura", kind: "material" })], parseAiOutput({ add: [], update: [{ ...upd, included_material: "lavabile" }] }), "n");
      expect(plan.updates).toEqual([]);
    });
  });
});

describe("voci ridette e unità diverse", () => {
  const upd = (o: Record<string, unknown>) => ({ id: "e1", title: null, detail: null, room: null, quantity: null, unit: null, spoken_price: null, ...o });

  it("una voce già presente riproposta con le misure: le misure vanno nel suo dettaglio, la quantità no", () => {
    const existing = [item({ id: "e1", title: "Tinteggio Pareti", unit: "mq" })];
    const plan = planMerge(existing, parseAiOutput({ add: [{ ...emptyAdd, title: "Tinteggio Pareti", detail: "5 × 2,70 m", quantity: 13.5, unit: "mq" }], update: [] }), "n");
    expect(plan.inserts).toHaveLength(0);
    expect(plan.updates).toEqual([{ id: "e1", patch: { detail: "5 × 2,70 m, 13,5 mq" } }]);
  });

  it("non ripete nel dettaglio quello che c'è già, e non tocca le righe sistemate a mano", () => {
    const existing = [item({ id: "e1", title: "Tinteggio Pareti", detail: "5 × 2,70 m" }), item({ id: "e2", title: "Stuccatura", touched: true })];
    const ai = parseAiOutput({
      add: [
        { ...emptyAdd, title: "Tinteggio Pareti", detail: "5 × 2,70 m" },
        { ...emptyAdd, ref: "a2", title: "Stuccatura", detail: "crepe grandi" },
      ],
      update: [],
    });
    expect(planMerge(existing, ai, "n").updates).toEqual([]);
  });

  it("si somma a una modifica dello stesso vocale", () => {
    const existing = [item({ id: "e1", title: "Tinteggio Pareti", detail: "bianco" })];
    const ai = parseAiOutput({ add: [{ ...emptyAdd, title: "Tinteggio Pareti", detail: "5 × 2,70 m" }], update: [upd({ detail: "bianco opaco" })] });
    expect(planMerge(existing, ai, "n").updates).toEqual([{ id: "e1", patch: { detail: "bianco opaco; 5 × 2,70 m" } }]);
  });

  it("i litri della pittura non diventano la quantità di una tinteggiatura a mq", () => {
    const existing = [item({ id: "e1", title: "Tinteggio Pareti", unit: "Mq" })];
    expect(planMerge(existing, parseAiOutput({ add: [], update: [upd({ quantity: 2, unit: "litri" })] }), "n").updates).toEqual([]);
    // stessa unita' scritta diversa: va bene
    expect(planMerge(existing, parseAiOutput({ add: [], update: [upd({ quantity: 20, unit: "mq" })] }), "n").updates).toEqual([
      { id: "e1", patch: { quantity: 20, unit: "mq" } },
    ]);
  });
});
