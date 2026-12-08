import { writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { DocItem } from "@/modules/documento/types";
import { buildClientQuote } from "@/modules/preventivo/build";
import { DEFAULT_SETTINGS } from "@/modules/preventivo/types";
import { buildPdfData, imageFormat } from "./data";
import { quantityText, renderQuotePdf } from "./pdf";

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

/** Gli oggetti del PDF con il loro flusso gia' decompresso. */
function objects(pdf: Buffer): Map<string, { dict: string; stream: string | null }> {
  const raw = pdf.toString("latin1");
  const out = new Map<string, { dict: string; stream: string | null }>();
  // Si legge la lunghezza dichiarata del flusso: nei dati compressi possono comparire "stream" o "endobj".
  const head = /(\d+) 0 obj/g;
  let m: RegExpExecArray | null;
  while ((m = head.exec(raw))) {
    const start = head.lastIndex;
    const end = raw.indexOf("endobj", start);
    const at = raw.indexOf("stream", start);
    if (at < 0 || at > end) {
      out.set(m[1], { dict: raw.slice(start, end), stream: null });
      continue;
    }
    const dict = raw.slice(start, at);
    const len = dict.match(/\/Length (\d+)(?! \d+ R)/);
    let from = at + 6;
    if (raw[from] === "\r") from++;
    if (raw[from] === "\n") from++;
    let stream: string | null = null;
    if (len) {
      const data = raw.slice(from, from + Number(len[1]));
      try {
        stream = inflateSync(Buffer.from(data, "latin1")).toString("latin1");
      } catch {
        stream = null;
      }
      head.lastIndex = from + Number(len[1]);
    }
    out.set(m[1], { dict, stream });
  }
  return out;
}

/** Tabella glifo -> testo di un font incorporato (ToUnicode). */
function cmap(text: string): Map<string, string> {
  const map = new Map<string, string>();
  const hex = (h: string) => String.fromCodePoint(...(h.match(/.{4}/g) ?? []).map((x) => parseInt(x, 16)));
  for (const b of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const m of b[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) map.set(m[1].toLowerCase(), hex(m[2]));
  for (const b of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
    for (const m of b[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(\[[^\]]*\]|<[0-9a-fA-F]+>)/g)) {
      const lo = parseInt(m[1], 16);
      const hi = parseInt(m[2], 16);
      const dst = m[3].startsWith("[") ? [...m[3].matchAll(/<([0-9a-fA-F]+)>/g)].map((x) => x[1]) : null;
      for (let g = lo; g <= hi; g++) {
        const key = g.toString(16).padStart(m[1].length, "0");
        if (dst) {
          if (dst[g - lo]) map.set(key, hex(dst[g - lo]));
        }
        else map.set(key, String.fromCodePoint(parseInt(m[3].slice(1, -1), 16) + (g - lo)));
      }
    }
  return map;
}

/** Testo scritto nelle pagine: segue il font in uso e lo decodifica con la sua tabella. */
function text(pdf: Buffer): string {
  return pageTexts(pdf).join("");
}

/** Il testo di ogni flusso di pagina, in ordine. */
function pageTexts(pdf: Buffer): string[] {
  const objs = objects(pdf);
  const fonts = new Map<string, Map<string, string>>();
  for (const { dict } of objs.values())
    for (const m of dict.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
      const font = objs.get(m[2]);
      const ref = font?.dict.match(/\/ToUnicode (\d+) 0 R/);
      const tu = ref ? objs.get(ref[1])?.stream : null;
      if (tu) fonts.set(m[1], cmap(tu));
    }
  const pages: string[] = [];
  for (const { stream } of objs.values()) {
    if (!stream || !stream.includes(" Tf")) continue;
    let out = "";
    let map: Map<string, string> | undefined;
    for (const m of stream.matchAll(/\/(F\d+) [\d.]+ Tf|<([0-9a-fA-F]+)>/g)) {
      if (m[1]) map = fonts.get(m[1]);
      else if (map) out += (m[2].match(/.{4}/g) ?? []).map((g) => map!.get(g.toLowerCase()) ?? "").join("");
      else out += Buffer.from(m[2], "hex").toString("latin1");
    }
    pages.push(out);
  }
  return pages;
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
    expect(text(pdf)).toContain("LUOGO DEI LAVORI IndirizzoVia Roma 1, Seriate");
    expect(text(pdf)).toContain("C.F.DNGMRA70A01A794X");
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

  it("il totale non resta mai da solo in cima a una pagina", async () => {
    for (let n = 14; n <= 40; n += 2) {
      const pdf = await renderQuotePdf({ ...sample(n), conditions: null, excludedNotes: null }, null);
      const withTotal = pageTexts(pdf).find((p) => p.includes("Totale IVA inclusa"))!;
      // Sulla stessa pagina del totale c'e' almeno una riga del preventivo.
      expect(withTotal, `${n} righe`).toMatch(/\d pz/);
    }
  }, 60_000);

  it("bozza senza numero e senza impresa", async () => {
    const d = { ...sample(1), number: null, business: { name: null, vatNumber: null, phone: null, email: null, address: null } };
    const pdf = await renderQuotePdf(d, null);
    expect(pages(pdf)).toBe(1);
  });
});

describe("quantityText", () => {
  it("ore e giornate al singolare con 1", () => {
    expect(quantityText(1, "giornate")).toBe("1 giornata");
    expect(quantityText(1, "ore")).toBe("1 ora");
    expect(quantityText(8, "ore")).toBe("8 ore");
    expect(quantityText(2.5, "mq")).toBe("2,5 mq");
    expect(quantityText(1, "pz")).toBe("1 pz");
    expect(quantityText(null, "pz")).toBe("");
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
