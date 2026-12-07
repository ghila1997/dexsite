import { describe, expect, it } from "vitest";
import type { DocItem } from "@/modules/documento/types";
import { inferKind } from "@/modules/listino/kind";
import { buildClientQuote, internalTotals, lineNumbers, parseGroupSettings, ALL_KEY } from "./build";
import { DEFAULT_SETTINGS, type QuoteSettings } from "./types";

let seq = 0;
function item(p: Partial<DocItem>): DocItem {
  seq++;
  // Il tipo, se non dato, si deduce dai valori come per le righe vere.
  const kind = p.kind ?? inferKind({ unit: p.unit ?? null, unitPrice: p.unitPrice ?? null, materialCost: p.materialCost ?? null });
  return {
    id: `id-${seq}`,
    zone: "items",
    title: `Voce ${seq}`,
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
    sortOrder: seq,
    catalogItemId: null,
    catalogGuessId: null,
    unitPrice: null,
    materialCost: null,
    spokenPrice: null,
    spokenTitle: null,
    ...p,
    kind,
  };
}

const settings = (p: Partial<QuoteSettings> = {}): QuoteSettings => ({ ...DEFAULT_SETTINGS, ...p });

describe("margine con voci da prezzare", () => {
  it("una voce senza prezzo non porta il suo costo nel margine", () => {
    const rows = [item({ title: "Spesa", unitPrice: 90, kind: "expense" }), item({ title: "Lavoro", quantity: 3, materialCost: 8, kind: "work" })];
    const t = internalTotals(rows, buildClientQuote(rows, settings()), null);
    expect(t).toMatchObject({ taxable: 90, cost: 90, margin: 0 });
  });
});

describe("buildClientQuote: cosa vede il cliente", () => {
  it("solo le Voci: Contesto e Attivita' restano fuori", () => {
    const q = buildClientQuote(
      [item({ zone: "context", title: "Cliente vuole finire per Natale" }), item({ zone: "tasks", title: "Richiamare" }), item({ title: "Presa", unitPrice: 50 })],
      settings(),
    );
    const titles = q.groups.flatMap((g) => g.lines.map((l) => l.title));
    expect(titles).toEqual(["Presa"]);
  });

  it("una riga interna non compare mai, neanche tra i non compresi, e non entra nel totale", () => {
    const q = buildClientQuote(
      [
        item({ title: "Presa", unitPrice: 50 }),
        item({ title: "Ricarico segreto", unitPrice: 100, visibility: "internal" }),
        item({ title: "Nota interna esclusa", visibility: "internal", excluded: true }),
      ],
      settings(),
    );
    const json = JSON.stringify(q.groups) + JSON.stringify(q.notIncluded);
    expect(json).not.toContain("Ricarico segreto");
    expect(json).not.toContain("Nota interna esclusa");
    expect(q.subtotal).toBe(50);
    expect(q.warnings.internalPriced.map((w) => w.title)).toEqual(["Ricarico segreto"]);
  });

  it("voci escluse: fuori dal totale e nella sezione Non compreso", () => {
    const q = buildClientQuote([item({ title: "Presa", unitPrice: 50 }), item({ title: "Tinteggiatura", unitPrice: 300, excluded: true })], settings());
    expect(q.subtotal).toBe(50);
    expect(q.notIncluded).toEqual(["Tinteggiatura"]);
    expect(q.groups.flatMap((g) => g.lines).map((l) => l.title)).toEqual(["Presa"]);
  });

  it("senza quantita' vale 1; senza prezzo resta fuori dal totale ma e' segnalata", () => {
    const q = buildClientQuote(
      [item({ title: "A corpo", unitPrice: 200 }), item({ title: "Prese", quantity: 3, unitPrice: 50 }), item({ id: "np", title: "Da prezzare" })],
      settings(),
    );
    expect(q.subtotal).toBe(350);
    expect(q.warnings.unpriced).toEqual([{ id: "np", title: "Da prezzare" }]);
    const np = q.groups[0].lines.find((l) => l.title === "Da prezzare");
    expect(np?.amount).toBeNull();
  });

  it("l'ordine delle righe segue sort_order", () => {
    const q = buildClientQuote([item({ title: "B", sortOrder: 20 }), item({ title: "A", sortOrder: 10 })], settings());
    expect(q.groups[0].lines.map((l) => l.title)).toEqual(["A", "B"]);
  });
});

describe("conti: sconto e IVA", () => {
  it("IVA calcolata una volta sul totale, non riga per riga", () => {
    const rows = [1, 2, 3].map(() => item({ unitPrice: 33.33 }));
    const q = buildClientQuote(rows, settings({ vatRate: 10 }));
    expect(q.subtotal).toBe(99.99);
    expect(q.taxable).toBe(99.99);
    expect(q.vat).toBe(10); // 9,999 -> 10,00
    expect(q.total).toBe(109.99);
  });

  it("lo sconto si toglie prima dell'IVA", () => {
    const q = buildClientQuote([item({ unitPrice: 1000 })], settings({ vatRate: 22, discount: 50 }));
    expect(q.discount).toBe(50);
    expect(q.taxable).toBe(950);
    expect(q.vat).toBe(209);
    expect(q.total).toBe(1159);
  });

  it("sconto piu' grande dell'imponibile: limitato e segnalato", () => {
    const q = buildClientQuote([item({ unitPrice: 100 })], settings({ discount: 150 }));
    expect(q.discount).toBe(100);
    expect(q.taxable).toBe(0);
    expect(q.total).toBe(0);
    expect(q.warnings.discountTooHigh).toBe(true);
  });

  it("IVA 0", () => {
    const q = buildClientQuote([item({ unitPrice: 100 })], settings({ vatRate: 0 }));
    expect(q.vat).toBe(0);
    expect(q.total).toBe(100);
  });
});

describe("gruppi", () => {
  it("senza raggruppamento: un solo gruppo senza titolo", () => {
    const q = buildClientQuote([item({ room: "Cucina", unitPrice: 10 }), item({ room: "Bagno", unitPrice: 20 })], settings());
    expect(q.groups).toHaveLength(1);
    expect(q.groups[0].label).toBeNull();
    expect(q.groups[0].key).toBe(ALL_KEY);
    expect(q.groups[0].total).toBe(30);
  });

  it("per ambiente: 'Cucina' e ' cucina ' sono lo stesso gruppo; Generale in fondo", () => {
    const q = buildClientQuote(
      [item({ room: null, unitPrice: 5 }), item({ room: "Cucina", unitPrice: 10 }), item({ room: " cucina ", unitPrice: 20 }), item({ room: "Bagno", unitPrice: 7 })],
      settings({ groupMode: "room" }),
    );
    expect(q.groups.map((g) => g.label)).toEqual(["Cucina", "Bagno", "Generale"]);
    expect(q.groups[0].total).toBe(30);
    expect(q.groups[0].key).toBe("cucina");
  });

  it("solo totale: le righe non mostrano il prezzo, il gruppo si'", () => {
    const q = buildClientQuote(
      [item({ room: "Cucina", quantity: 3, unitPrice: 10 }), item({ room: "Bagno", unitPrice: 7 })],
      settings({ groupMode: "room", groupSettings: { cucina: { totalOnly: true } } }),
    );
    const cucina = q.groups.find((g) => g.key === "cucina")!;
    expect(cucina.totalOnly).toBe(true);
    expect(cucina.lines[0].showPrice).toBe(false);
    expect(cucina.lines[0].quantity).toBe(3);
    expect(cucina.total).toBe(30);
    expect(q.groups.find((g) => g.key === "bagno")!.lines[0].showPrice).toBe(true);
  });

  it("solo totale anche senza raggruppamento (preventivo a corpo)", () => {
    const q = buildClientQuote([item({ unitPrice: 10 })], settings({ groupSettings: { [ALL_KEY]: { totalOnly: true } } }));
    expect(q.groups[0].lines[0].showPrice).toBe(false);
  });

  it("un gruppo con sole voci escluse non compare", () => {
    const q = buildClientQuote([item({ room: "Cucina", unitPrice: 10 }), item({ room: "Bagno", excluded: true })], settings({ groupMode: "room" }));
    expect(q.groups.map((g) => g.label)).toEqual(["Cucina"]);
  });
});

describe("avvisi", () => {
  it("preventivo vuoto", () => {
    expect(buildClientQuote([], settings()).warnings.empty).toBe(true);
    expect(buildClientQuote([item({ excluded: true })], settings()).warnings.empty).toBe(true);
  });

  it("attivita' che bloccano il prezzo ancora da fare", () => {
    const voce = item({ id: "v1", title: "Pittura soggiorno", unitPrice: 300 });
    const q = buildClientQuote(
      [
        voce,
        item({ zone: "tasks", title: "Conferma colore", blocksPrice: true, linkedItemId: "v1" }),
        item({ zone: "tasks", title: "Fatta", blocksPrice: true, linkedItemId: "v1", done: true }),
      ],
      settings(),
    );
    expect(q.warnings.blockingTasks).toEqual([{ id: expect.any(String), title: "Conferma colore", itemTitle: "Pittura soggiorno" }]);
  });
});

describe("parseGroupSettings", () => {
  it("valore non valido -> nessuna impostazione, senza errori", () => {
    expect(parseGroupSettings(null)).toEqual({});
    expect(parseGroupSettings("x")).toEqual({});
    expect(parseGroupSettings([1, 2])).toEqual({});
  });
  it("tiene le voci valide e scarta le altre", () => {
    expect(parseGroupSettings({ cucina: { totalOnly: true }, bagno: { totalOnly: "si" }, x: 3 })).toEqual({ cucina: { totalOnly: true } });
  });
});

describe("buildClientQuote: prezzi calcolati (ricarico e tariffa)", () => {
  it("acquisto + ricarico e Manodopera a tariffa; il cliente vede solo il prezzo finale", () => {
    const q = buildClientQuote(
      [item({ title: "Pittura lavabile", quantity: 3, unit: "l", materialCost: 10 }), item({ title: "Manodopera", quantity: 16, unit: "ore" })],
      settings({ markup: 25, hourlyRate: 35 }),
    );
    const lines = q.groups[0].lines;
    expect(lines.map((l) => [l.title, l.unitPrice, l.amount])).toEqual([
      ["Pittura lavabile", 12.5, 37.5],
      ["Manodopera", 35, 560],
    ]);
    expect(q.subtotal).toBe(597.5);
    expect(JSON.stringify(q.groups)).not.toContain("materialCost");
  });

  it("ricarico vuoto: materiale al costo", () => {
    const q = buildClientQuote([item({ quantity: 3, materialCost: 10 })], settings());
    expect(q.subtotal).toBe(30);
  });

  it("il prezzo scritto non segue il ricarico", () => {
    const q = buildClientQuote([item({ quantity: 3, materialCost: 10, unitPrice: 12 })], settings({ markup: 50 }));
    expect(q.subtotal).toBe(36);
  });

  it("Manodopera senza ore: non compare al cliente, avviso, non conta come 'senza prezzo'", () => {
    const q = buildClientQuote([item({ title: "Manodopera", unit: "ore" }), item({ title: "Presa", unitPrice: 50 })], settings({ hourlyRate: 35 }));
    expect(q.groups[0].lines.map((l) => l.title)).toEqual(["Presa"]);
    expect(q.warnings.missingQuantity.map((m) => m.title)).toEqual(["Manodopera"]);
    expect(q.warnings.unpriced).toEqual([]);
    expect(q.warnings.empty).toBe(false);
  });

  it("senza tariffa la Manodopera con ore va tra 'manca la tariffa'", () => {
    const q = buildClientQuote([item({ title: "Manodopera", unit: "ore", quantity: 8 })], settings());
    expect(q.warnings.missingRate.map((u) => u.title)).toEqual(["Manodopera"]);
    expect(q.warnings.unpriced).toEqual([]);
  });
});

describe("buildClientQuote: ore e giornate", () => {
  it("ogni riga prende la tariffa della sua unita', senza conversioni", () => {
    const q = buildClientQuote(
      [item({ title: "Manodopera", unit: "giornate", quantity: 3 }), item({ title: "Ritocchi", unit: "ore", quantity: 4 })],
      settings({ hourlyRate: 40, dailyRate: 250 }),
    );
    expect(q.groups[0].lines.map((l) => [l.title, l.unitPrice, l.amount])).toEqual([
      ["Manodopera", 250, 750],
      ["Ritocchi", 40, 160],
    ]);
  });
  it("4 ore senza tariffa oraria: avviso dedicato, non 'senza prezzo', mai 250/8", () => {
    const q = buildClientQuote([item({ title: "Manodopera", unit: "ore", quantity: 4 })], settings({ dailyRate: 250 }));
    expect(q.warnings.missingRate).toEqual([expect.objectContaining({ title: "Manodopera", kind: "hour" })]);
    expect(q.warnings.unpriced).toEqual([]);
    expect(q.subtotal).toBe(0);
  });
});

describe("internalTotals: scheda e preventivo danno lo stesso numero", () => {
  const rows = () => [
    item({ title: "Pittura", quantity: 10, unit: "l", materialCost: 10 }),
    item({ title: "Tinteggiatura", quantity: 2, unit: "giornate" }),
    item({ title: "Nota interna con prezzo", unitPrice: 100, materialCost: 50, visibility: "internal" }),
    item({ title: "Esclusa", unitPrice: 300, materialCost: 100, excluded: true }),
    item({ title: "Ritocchi", unit: "ore" }),
  ];
  const s = settings({ markup: 20, dailyRate: 250, discount: 20 });

  it("imponibile = quello del preventivo (sconto compreso; interne, escluse e lavori senza ore fuori)", () => {
    const r = rows();
    const q = buildClientQuote(r, s);
    const t = internalTotals(r, q, 25);
    expect(q.taxable).toBe(120 + 500 - 20);
    expect(t.taxable).toBe(q.taxable);
    expect(t.discount).toBe(20);
  });
  it("costi solo delle voci nel preventivo; margine sull'imponibile", () => {
    const r = rows();
    const q = buildClientQuote(r, s);
    const t = internalTotals(r, q, 25);
    expect(t).toMatchObject({ materials: 100, labor: 400, cost: 500, margin: 100 });
    expect(t.marginPct).toBeCloseTo(100 / 600);
  });
  it("senza costo orario e con lavoro a tempo: margine nascosto", () => {
    const r = rows();
    expect(internalTotals(r, buildClientQuote(r, s), null).laborWithoutCost).toBe(true);
  });
});

describe("buildClientQuote: note per il cliente", () => {
  const voce = (room: string) => item({ title: `Lavoro ${room}`, room, unitPrice: 10, quantity: 1, unit: "pz" });

  it("una nota 'Solo io' non compare mai", () => {
    const q = buildClientQuote([item({ zone: "context", title: "Budget stretto", visibility: "internal" }), voce("Bagno")], settings());
    expect(q.intro).toEqual([]);
    expect(q.groups.every((g) => g.notes.length === 0)).toBe(true);
  });

  it("una nota del cliente senza ambiente va nell'introduzione", () => {
    const q = buildClientQuote([item({ zone: "context", title: "Inizio lavori", detail: "a marzo", visibility: "pdf" }), voce("Bagno")], settings());
    expect(q.intro).toHaveLength(1);
    expect(q.intro[0]).toMatchObject({ title: "Inizio lavori", detail: "a marzo" });
  });

  it("la nota di un ambiente va sotto il suo gruppo", () => {
    const q = buildClientQuote(
      [item({ zone: "context", title: "Pavimento irregolare", room: " bagno ", visibility: "pdf" }), voce("Bagno")],
      settings({ groupMode: "room" }),
    );
    expect(q.intro).toEqual([]);
    expect(q.groups[0].notes.map((n) => n.title)).toEqual(["Pavimento irregolare"]);
  });

  it("senza raggruppamento la nota d'ambiente va nell'introduzione col nome della stanza", () => {
    const q = buildClientQuote([item({ zone: "context", title: "Pavimento irregolare", room: "Bagno", visibility: "pdf" }), voce("Bagno")], settings());
    expect(q.intro.map((n) => n.title)).toEqual(["Bagno: Pavimento irregolare"]);
  });

  it("la nota di un ambiente senza lavori va nell'introduzione", () => {
    const q = buildClientQuote(
      [item({ zone: "context", title: "Muro umido", room: "Cantina", visibility: "pdf" }), voce("Bagno")],
      settings({ groupMode: "room" }),
    );
    expect(q.intro.map((n) => n.title)).toEqual(["Cantina: Muro umido"]);
  });

  it("le note non cambiano i totali", () => {
    const base = [voce("Bagno")];
    const a = buildClientQuote(base, settings());
    const b = buildClientQuote([...base, item({ zone: "context", title: "x", visibility: "pdf" })], settings());
    expect(b.total).toBe(a.total);
  });
});

describe("vista Per tipo", () => {
  it("divide le voci in Lavori, Materiali, Manodopera e Spese, in quest'ordine, con i totali", () => {
    const q = buildClientQuote(
      [
        item({ title: "Pittura", kind: "material", quantity: 2, unit: "l", unitPrice: 10 }),
        item({ title: "Tinteggio", kind: "work", quantity: 10, unit: "mq", unitPrice: 9 }),
        item({ title: "Smaltimento", kind: "expense", quantity: 1, unitPrice: 80 }),
        item({ title: "Stucco", kind: "work", quantity: 1, unitPrice: 30 }),
      ],
      settings({ groupMode: "kind", discount: 10 }),
    );
    expect(q.groups.map((g) => [g.label, g.lines.map((l) => l.title), g.total])).toEqual([
      ["Lavori", ["Tinteggio", "Stucco"], 120],
      ["Materiali", ["Pittura"], 20],
      ["Spese", ["Smaltimento"], 80],
    ]);
    expect(q.subtotal).toBe(220);
    expect(q.taxable).toBe(210);
  });
  it("manodopera a ore e a misura insieme in Lavori; righe vecchie senza tipo dal tipo dedotto", () => {
    const q = buildClientQuote(
      [item({ title: "Ore", quantity: 2, unit: "ore", unitPrice: 40 }), item({ title: "Tinteggio", kind: "work", quantity: 1, unitPrice: 9 })],
      settings({ groupMode: "kind" }),
    );
    expect(q.groups.map((g) => [g.label, g.lines.map((l) => l.title)])).toEqual([["Lavori", ["Ore", "Tinteggio"]]]);
  });
  it("solo il totale per un tipo: le righe restano senza prezzo", () => {
    const q = buildClientQuote(
      [item({ title: "Pittura", kind: "material", quantity: 1, unitPrice: 10 }), item({ title: "Tinteggio", kind: "work", quantity: 1, unitPrice: 9 })],
      settings({ groupMode: "kind", groupSettings: { "tipo:material": { totalOnly: true } } }),
    );
    const mat = q.groups.find((g) => g.label === "Materiali")!;
    expect(mat.totalOnly).toBe(true);
    expect(mat.lines.every((l) => !l.showPrice)).toBe(true);
    expect(q.groups.find((g) => g.label === "Lavori")!.lines[0].showPrice).toBe(true);
  });
  it("le note di una stanza vanno nell'introduzione", () => {
    const q = buildClientQuote(
      [item({ title: "Tinteggio", kind: "work", room: "Bagno", quantity: 1, unitPrice: 9 }), item({ zone: "context", title: "Muffa", room: "Bagno", visibility: "pdf" })],
      settings({ groupMode: "kind" }),
    );
    expect(q.intro.map((n) => n.title)).toEqual(["Bagno: Muffa"]);
  });
});

describe("materiale compreso", () => {
  it("passa al cliente sulla manodopera con materiale; manca la chiave se non c'e'", () => {
    const q = buildClientQuote(
      [
        item({ title: "Tinteggio", kind: "work", quantity: 1, unitPrice: 9, materialIncluded: true, includedMaterial: " lavabile bianca " }),
        item({ title: "Pittura", kind: "material", quantity: 1, unitPrice: 9, materialIncluded: true, includedMaterial: "strano" }),
        item({ title: "Stucco", kind: "work", quantity: 1, unitPrice: 9 }),
        item({ title: "Presa", kind: "work", quantity: 1, unitPrice: 9, materialIncluded: true }),
        item({ title: "Vecchia", kind: "work", quantity: 1, unitPrice: 9, materialIncluded: false, includedMaterial: "nota rimasta" }),
      ],
      settings(),
    );
    const [a, b, c, d, e] = q.groups[0].lines;
    expect(a.includedMaterial).toBe("lavabile bianca");
    expect("includedMaterial" in b).toBe(false);
    expect("includedMaterial" in c).toBe(false);
    expect(d.includedMaterial).toBe("");
    expect("includedMaterial" in e).toBe(false);
  });
});

describe("costo d'acquisto obbligatorio", () => {
  it("materiale senza acquisto e manodopera con materiale senza costo: bloccano; manodopera semplice no", () => {
    const q = buildClientQuote(
      [
        item({ id: "m", title: "Stucco", kind: "material", quantity: 2, unit: "sacchi", unitPrice: 12 }),
        item({ id: "t", title: "Tinteggio", kind: "work", materialIncluded: true, quantity: 30, unit: "mq", unitPrice: 9 }),
        item({ id: "p", title: "Presa", kind: "work", quantity: 3, unit: "pz", unitPrice: 55 }),
        item({ id: "s", title: "Smaltimento", kind: "expense", quantity: 1, unitPrice: 80 }),
      ],
      settings(),
    );
    expect(q.warnings.missingPurchase).toEqual([
      { id: "m", title: "Stucco", material: true },
      { id: "t", title: "Tinteggio", material: false },
    ]);
  });
  it("escluse e interne non bloccano", () => {
    const q = buildClientQuote(
      [item({ kind: "material", unitPrice: 5, excluded: true }), item({ kind: "material", unitPrice: 5, visibility: "internal" })],
      settings(),
    );
    expect(q.warnings.missingPurchase).toEqual([]);
  });
  it("manodopera a ore con materiale ancora senza ore: il costo serve lo stesso", () => {
    const q = buildClientQuote([item({ id: "h", title: "Silicone", kind: "labor", unit: "ore", materialIncluded: true })], settings());
    expect(q.warnings.missingPurchase.map((m) => m.id)).toEqual(["h"]);
  });
  it("prezzo scritto sotto l'acquisto: segnalato; al costo no", () => {
    const q = buildClientQuote(
      [
        item({ id: "a", title: "Pittura", kind: "material", quantity: 2, unit: "l", unitPrice: 7, materialCost: 8 }),
        item({ id: "b", title: "Colla", kind: "material", quantity: 1, unit: "pz", materialCost: 8 }),
        item({ id: "c", title: "Tinteggio", kind: "work", materialIncluded: true, quantity: 30, unit: "mq", unitPrice: 2, materialCost: 80 / 30 }),
      ],
      settings({ markup: null }),
    );
    expect(q.warnings.belowCost).toEqual([
      { id: "a", title: "Pittura" },
      { id: "c", title: "Tinteggio" },
    ]);
  });
});

describe("lineNumbers: il numero della riga come nel PDF", () => {
  it("segue l'ordine dei gruppi; interne ed escluse senza numero", () => {
    const rows = [
      item({ id: "a", room: "Cucina", unitPrice: 10, quantity: 1, unit: "pz" }),
      item({ id: "b", room: "Bagno", unitPrice: 10, quantity: 1, unit: "pz" }),
      item({ id: "c", room: "Cucina", unitPrice: 10, quantity: 1, unit: "pz" }),
      item({ id: "d", visibility: "internal", unitPrice: 10 }),
      item({ id: "e", excluded: true, unitPrice: 10 }),
    ];
    expect(lineNumbers(buildClientQuote(rows, settings()))).toEqual({ a: 1, b: 2, c: 3 });
    expect(lineNumbers(buildClientQuote(rows, settings({ groupMode: "room" })))).toEqual({ a: 1, c: 2, b: 3 });
  });
});
