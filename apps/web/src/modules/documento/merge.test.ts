import { describe, expect, it } from "vitest";
import { parseAiOutput, planMerge } from "./merge";
import type { DocItem } from "./types";

function item(over: Partial<DocItem> & { id: string }): DocItem {
  return {
    zone: "items",
    title: "Voce",
    detail: null,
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
    catalogItemId: null, catalogGuessId: null, unitPrice: null, materialCost: null, laborHours: null, spokenPrice: null,
    ...over,
  };
}

const emptyAdd = {
  ref: "a1",
  zone: "items",
  title: "Imbiancatura",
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

const catalog = [
  { id: "cat-1", name: "Presa schuko", unit: "pz", price: 55, materialCost: 8, laborHours: 0.5, synonyms: [] },
  { id: "cat-2", name: "Faretto a incasso", unit: "pz", price: 40, materialCost: null, laborHours: null, synonyms: ["faretto"] },
];

describe("planMerge con listino e prezzi detti", () => {
  it("abbinata al listino: copia prezzo, costo e ore", () => {
    const plan = planMerge(
      [],
      parseAiOutput({ add: [{ ...emptyAdd, title: "Presa schuko", quantity: 2, unit: null, catalog_item_id: "cat-1" }], update: [] }),
      "n",
      catalog,
    );
    expect(plan.inserts[0]).toMatchObject({ catalogItemId: "cat-1", unitPrice: 55, materialCost: 8, laborHours: 0.5, unit: "pz" });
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

describe("planMerge: il tempo va solo sulla Manodopera", () => {
  const labor = item({ id: "lab", title: "Manodopera", unit: "giornate" });
  const ai = (addUnit: string, updUnit = "ore") =>
    parseAiOutput({
      add: [{ ...emptyAdd, title: "Sistemazione macchia soffitto", quantity: 4, unit: addUnit }],
      update: [{ id: "lab", title: null, detail: null, room: null, quantity: 4, unit: updUnit, spoken_price: null }],
    });

  it("se l'AI aggiorna la Manodopera, la nuova voce non porta le stesse ore (niente doppio conteggio)", () => {
    const plan = planMerge([labor], ai("ore"), "n");
    expect(plan.updates).toEqual([{ id: "lab", patch: { quantity: 4, unit: "ore" } }]);
    expect(plan.inserts[0]).toMatchObject({ title: "Sistemazione macchia soffitto", quantity: null, unit: null });
  });
  it("vale anche per le giornate", () => {
    const plan = planMerge([labor], ai("giorni", "giornate"), "n");
    expect(plan.inserts[0]).toMatchObject({ quantity: null, unit: null });
  });
  it("le voci con altre unita' restano intatte", () => {
    const plan = planMerge([labor], ai("mq"), "n");
    expect(plan.inserts[0]).toMatchObject({ quantity: 4, unit: "mq" });
  });
  it("senza aggiornamento della Manodopera, una voce a ore resta com'e'", () => {
    const plan = planMerge([labor], parseAiOutput({ add: [{ ...emptyAdd, quantity: 4, unit: "ore" }], update: [] }), "n");
    expect(plan.inserts[0]).toMatchObject({ quantity: 4, unit: "ore" });
  });
});

describe("planMerge: unita' diverse dal listino", () => {
  const pittura = { id: "cat-p", name: "Pittura lavabile", unit: "l", price: null, materialCost: 10, laborHours: null, synonyms: [] };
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

describe("planMerge: una riga Manodopera nuova non si somma alle ore delle altre", () => {
  it("rubinetto 2 ore + scarico 2 ore + Manodopera 2 ore 'in tutto': restano solo le 2 ore della Manodopera", () => {
    const plan = planMerge(
      [],
      parseAiOutput({
        add: [
          { ...emptyAdd, ref: "r1", title: "Sostituzione rubinetto", quantity: 2, unit: "ore" },
          { ...emptyAdd, ref: "r2", title: "Sistemazione scarico", quantity: 2, unit: "ore" },
          { ...emptyAdd, ref: "r3", title: "Manodopera", quantity: 2, unit: "ore" },
        ],
        update: [],
      }),
      "n",
    );
    expect(plan.inserts.map((i) => [i.title, i.quantity, i.unit])).toEqual([
      ["Sostituzione rubinetto", null, null],
      ["Sistemazione scarico", null, null],
      ["Manodopera", 2, "ore"],
    ]);
  });
  it("senza riga Manodopera, due lavori a ore restano ciascuno con le sue ore", () => {
    const plan = planMerge(
      [],
      parseAiOutput({
        add: [
          { ...emptyAdd, ref: "r1", title: "Riparazione porta", quantity: 1.5, unit: "ore" },
          { ...emptyAdd, ref: "r2", title: "Montaggio lampadario", quantity: 2, unit: "ore" },
        ],
        update: [],
      }),
      "n",
    );
    expect(plan.inserts.map((i) => i.quantity)).toEqual([1.5, 2]);
  });
});

describe("planMerge: ore dette per ogni lavoro", () => {
  it("rubinetto 1 ora, scarico 2 ore, Manodopera 3 giornate per il resto: restano tutti e tre i tempi", () => {
    const plan = planMerge(
      [],
      parseAiOutput({
        add: [
          { ...emptyAdd, ref: "r1", title: "Sostituzione rubinetto", quantity: 1, unit: "ore" },
          { ...emptyAdd, ref: "r2", title: "Sistemazione scarico", quantity: 2, unit: "ore" },
          { ...emptyAdd, ref: "r3", title: "Manodopera", quantity: 3, unit: "giornate" },
        ],
        update: [],
      }),
      "n",
    );
    expect(plan.inserts.map((i) => [i.quantity, i.unit])).toEqual([
      [1, "ore"],
      [2, "ore"],
      [3, "giornate"],
    ]);
  });
  it("Manodopera esistente aggiornata a 3 ore, voce nuova a 1 ora: tempi diversi, restano", () => {
    const labor = item({ id: "lab", title: "Manodopera", unit: "ore" });
    const plan = planMerge(
      [labor],
      parseAiOutput({
        add: [{ ...emptyAdd, title: "Cambio presa", quantity: 1, unit: "ore" }],
        update: [{ id: "lab", title: null, detail: null, room: null, quantity: 3, unit: null, spoken_price: null }],
      }),
      "n",
    );
    expect(plan.inserts[0]).toMatchObject({ quantity: 1, unit: "ore" });
  });
});
