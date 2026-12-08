import { writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { DocItem } from "@/modules/documento/types";
import { buildClientQuote } from "@/modules/preventivo/build";
import { DEFAULT_SETTINGS } from "@/modules/preventivo/types";
import { buildPdfData, imageFormat } from "./data";
import { renderQuotePdf } from "./pdf";

// PNG 1x1 valido.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

let seq = 0;
function item(p: Partial<DocItem>): DocItem {
  seq++;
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
    kind: "work",
    ...p,
  };
}

/** Testo scritto nelle pagine (i flussi sono compressi): basta per cercare una parola. */
function text(pdf: Buffer): string {
  const raw = pdf.toString("latin1");
  let out = "";
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    try {
      const page = inflateSync(Buffer.from(m[1], "latin1")).toString("latin1");
      for (const h of page.matchAll(/<([0-9a-f]+)>/g)) out += Buffer.from(h[1], "hex").toString("latin1");
    } catch {
      // non e' un flusso di pagina
    }
  }
  return out;
}

function pages(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length;
}

function sample(n: number) {
  const rooms = ["Cucina", "Bagno", "Camera da letto"];
  const items = Array.from({ length: n }, (_, i) =>
    item({
      title: i % 7 === 0 ? `Rasatura e tinteggiatura pareti e soffitto con idropittura traspirante, due mani, colore già scelto dal cliente (${i})` : `Punto luce ${i}`,
      room: rooms[i % 3],
      quantity: (i % 4) + 1,
      unit: "pz",
      unitPrice: 12.5 + i,
      detail: i % 5 === 0 ? "Città − perché è così 👍" : null,
    }),
  );
  items.push(item({ title: "Smaltimento macerie", excluded: true }));
  items.push(item({ zone: "context", title: "Muffa sul soffitto", detail: "angolo nord", visibility: "pdf", room: null }));
  const settings = { ...DEFAULT_SETTINGS, groupMode: "room" as const, discount: 50, conditions: "Validità 30 giorni.\nAcconto 30% all'inizio lavori.", excludedNotes: "Ponteggi" };
  return buildPdfData({
    quote: buildClientQuote(items, settings),
    settings,
    business: { business_name: "Rossi Imbiancature di Niccolò Rossi", vat_number: "IT01234567890", phone: "333 1234567", contact_email: "info@rossi.it", address: "Via Garibaldi 12, Bergamo" },
    client: { name: "Famiglia D'Angelo", address: "Via Verdi 3, Bergamo", taxCode: "DNGMRA70A01A794X", vatNumber: null },
    workAddress: "Via Roma 1, Seriate",
    number: "2026-007",
    now: new Date("2026-12-07T10:00:00Z"),
  });
}

describe("renderQuotePdf", () => {
  it("un preventivo corto sta in una pagina, anche con il logo", async () => {
    const pdf = await renderQuotePdf({ ...sample(3), conditions: null }, { data: PNG, format: "png" });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT.replace(".pdf", "-corto.pdf"), pdf);
    expect(pages(pdf)).toBe(1);
  });

  it("60 righe vanno su piu' pagine; accenti, € e caratteri strani non lo rompono", async () => {
    const pdf = await renderQuotePdf(sample(60), null);
    expect(pages(pdf)).toBeGreaterThan(1);
    expect(text(pdf)).toContain("Pagina 2 di");
    expect(text(pdf)).toContain("LUOGO DEI LAVORIVia Roma 1, Seriate");
    expect(text(pdf)).toContain("C.F. DNGMRA70A01A794X");
    if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT, pdf);
  }, 20_000);

  it("firma per accettazione: c'e' di base, sparisce se tolta dal profilo", async () => {
    expect(text(await renderQuotePdf(sample(1), null))).toContain("Firma per accettazione");
    expect(text(await renderQuotePdf({ ...sample(1), signature: false }, null))).not.toContain("Firma per accettazione");
    // Fotografie salvate prima del campo: la firma resta.
    const { signature: _drop, ...old } = sample(1);
    void _drop;
    expect(text(await renderQuotePdf(old, null))).toContain("Firma per accettazione");
  });

  it("materiale compreso sotto la voce, in ogni vista", async () => {
    const items = [
      item({ title: "Tinteggio pareti", kind: "work", quantity: 30, unit: "mq", unitPrice: 9, materialIncluded: true, includedMaterial: "pittura lavabile bianca" }),
      item({ title: "Stucco", kind: "material", quantity: 2, unit: "sacchi", unitPrice: 12 }),
    ];
    for (const groupMode of ["none", "room", "kind"] as const) {
      for (const totalOnly of [false, true]) {
        const settings = { ...DEFAULT_SETTINGS, groupMode, groupSettings: { "*": { totalOnly }, "tipo:work": { totalOnly } } };
        const d = buildPdfData({
          quote: buildClientQuote(items, settings),
          settings,
          business: { business_name: "Rossi" },
          client: { name: "Anna", address: null },
          workAddress: null,
          number: "2026-001",
          now: new Date("2026-12-07T10:00:00Z"),
        });
        const out = text(await renderQuotePdf(d, null));
        expect(out).toContain("Materiale compreso: pittura lavabile bianca");
        if (groupMode === "kind") expect(out).toContain("Materiali");
      }
    }
  }, 20_000);

  it("bozza senza numero e senza impresa", async () => {
    const d = { ...sample(1), number: null, business: { name: null, vatNumber: null, phone: null, email: null, address: null } };
    const pdf = await renderQuotePdf(d, null);
    expect(pages(pdf)).toBe(1);
  });
});

describe("imageFormat", () => {
  it("riconosce PNG e JPG dai byte, non dal nome", () => {
    expect(imageFormat(PNG)).toBe("png");
    expect(imageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(imageFormat(new TextEncoder().encode("RIFF....WEBP"))).toBeNull();
    expect(imageFormat(new Uint8Array())).toBeNull();
  });
});
