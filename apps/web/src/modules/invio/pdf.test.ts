import { writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { DocItem } from "@/modules/documento/types";
import { buildClientQuote } from "@/modules/preventivo/build";
import { DEFAULT_SETTINGS } from "@/modules/preventivo/types";
import { buildPdfData, imageFormat } from "./data";
import { PAGE, quantityText, renderQuotePdf, unitPriceText } from "./pdf";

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
    subject: "Ristrutturazione appartamento",
  });
}

describe("renderQuotePdf", () => {
  it("un preventivo corto sta in una pagina, anche con il logo", async () => {
    const items = [
      item({ title: "Punto luce", detail: "sul soffitto", room: "Cucina", quantity: 2, unit: "pz", unitPrice: 70 }),
      item({ title: "Tinteggio pareti", room: "Cucina", quantity: 25, unit: "mq", unitPrice: 9, materialIncluded: true }),
      item({ title: "Sostituzione rubinetto", room: "Bagno", quantity: 1, unit: "pz", unitPrice: 120 }),
    ];
    const settings = { ...DEFAULT_SETTINGS, groupMode: "room" as const, conditions: "Validità 30 giorni." };
    const d = sample(1);
    const short = { ...d, quote: buildClientQuote(items, settings), excludedNotes: null, conditions: settings.conditions };
    const pdf = await renderQuotePdf(short, { data: PNG, format: "png" });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT.replace(".pdf", "-corto.pdf"), pdf);
    expect(pages(pdf)).toBe(1);
  });

  it("pagina larga come un telefono, alta come un A4", async () => {
    const box = (await renderQuotePdf(sample(1), null)).toString("latin1").match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
    expect(Number(box?.[1])).toBe(PAGE.width);
    expect(Number(box?.[2])).toBeCloseTo(841.89, 1);
  });

  it("intestazione: impresa e cliente con i dati completi, luogo dei lavori, oggetto, poi le colonne; il totale solo in fondo", async () => {
    const out = text(await renderQuotePdf(sample(3), null));
    expect(out).toMatch(
      /^Rossi Imbiancature di Niccolò RossiPreventivo n\. 2026-0077 dicembre 2026IMPRESARossi Imbiancature di Niccolò RossiVia Garibaldi 12, BergamoP\.IVA IT01234567890333 1234567info@rossi\.itCLIENTEFamiglia D'AngeloVia Verdi 3, BergamoC\.F\. DNGMRA70A01A794XLavori: Via Roma 1, SeriateOGGETTORistrutturazione appartamentoNOTE/,
    );
    expect(out).toContain("DESCRIZIONEQ.TÀIMPORTO");
    expect(out.match(/Totale IVA inclusa/g)).toHaveLength(1);
    expect(out).toContain("NOTEMuffa sul soffitto: angolo nord.");
    // Descrizione, quantita', importo e sotto il prezzo unitario.
    expect(out).toMatch(/1 pz12,50\u00a0€12,50\u00a0€\/pz/);
  });

  it("senza oggetto (lavoro senza titolo, copie vecchie) l'intestazione non lo nomina", async () => {
    const { subject: _drop, ...old } = sample(1);
    void _drop;
    for (const d of [old, { ...sample(1), subject: null }]) {
      const out = text(await renderQuotePdf(d, null));
      expect(out).not.toContain("OGGETTO");
      expect(out).toContain("7 dicembre 2026IMPRESARossi");
    }
  });

  it("i dati che mancano non lasciano righe vuote", async () => {
    const d = sample(1);
    const out = text(await renderQuotePdf({ ...d, business: { ...d.business, vatNumber: null, email: "  " }, client: { name: "Anna", address: null } }, null));
    expect(out).toContain("IMPRESARossi Imbiancature di Niccolò RossiVia Garibaldi 12, Bergamo333 1234567CLIENTEAnnaLavori: Via Roma 1, Seriate");
    expect(out).not.toContain("P.IVA");
    expect(out).not.toContain("C.F.");
  });

  it("60 righe vanno su piu' pagine; accenti, € e caratteri strani non lo rompono", async () => {
    const pdf = await renderQuotePdf(sample(60), null);
    expect(pages(pdf)).toBeGreaterThan(1);
    expect(text(pdf)).toContain("Pagina 2 di");
    expect(text(pdf)).toContain("Lavori: Via Roma 1, Seriate");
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

  it("«Preparato con dexsite»: c'e' nei preventivi nuovi, mai nelle fotografie salvate prima", async () => {
    expect(text(await renderQuotePdf({ ...sample(1), brand: true }, null))).toContain("Preparato con dexsite");
    expect(text(await renderQuotePdf({ ...sample(1), brand: false }, null))).not.toContain("dexsite");
    const { brand: _drop, ...old } = { ...sample(1), brand: true };
    void _drop;
    expect(text(await renderQuotePdf(old, null))).not.toContain("dexsite");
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
      // Il totale c'e' anche in cima alla prima pagina: conta l'ultimo, quello dei conti.
      const withTotal = pageTexts(pdf).filter((p) => p.includes("Totale IVA inclusa")).at(-1)!;
      // Sulla stessa pagina del totale c'e' almeno una riga del preventivo.
      expect(withTotal, `${n} righe`).toMatch(/\d pz/);
    }
  }, 60_000);

  it("bozza senza numero e senza impresa", async () => {
    const d = { ...sample(1), conditions: null, number: null, business: { name: null, vatNumber: null, phone: null, email: null, address: null } };
    const pdf = await renderQuotePdf(d, null);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    // Senza nessun dato dell'impresa il blocco non c'e'.
    expect(text(pdf)).not.toContain("IMPRESA");
  });

  it("la firma non resta mai da sola su una pagina", async () => {
    for (let n = 1; n <= 16; n++) {
      const pdf = await renderQuotePdf(sample(n), null);
      const withSign = pageTexts(pdf).find((p) => p.includes("Firma per accettazione"))!;
      expect(withSign, `${n} righe`).toContain("CONDIZIONI");
      // Senza sezioni di testo va con i conti.
      const bare = await renderQuotePdf({ ...sample(n), conditions: null, excludedNotes: null, quote: { ...sample(n).quote, notIncluded: [] } }, null);
      expect(pageTexts(bare).find((p) => p.includes("Firma per accettazione")), `${n} righe, senza note`).toContain("IVA 22%");
    }
  }, 120_000);

  it("lo sconto compare solo se c'e'", async () => {
    const d = sample(2);
    expect(text(await renderQuotePdf(d, null))).toContain("Totale lavori39,50\u00a0€Sconto- 39,50\u00a0€Imponibile");
    const settings = { ...DEFAULT_SETTINGS, discount: 0 };
    const none = text(await renderQuotePdf({ ...d, quote: buildClientQuote([item({ title: "Punto luce", quantity: 1, unit: "pz", unitPrice: 70 })], settings) }, null));
    expect(none).not.toContain("Sconto");
    expect(none).not.toContain("Totale lavori");
  });

  it("luogo dei lavori a parte solo se diverso dall'indirizzo del cliente", async () => {
    const d = sample(1);
    expect(text(await renderQuotePdf({ ...d, workAddress: " via verdi 3,  Bergamo" }, null))).not.toContain("Lavori:");
    expect(text(await renderQuotePdf({ ...d, workAddress: null }, null))).not.toContain("Lavori:");
    expect(text(await renderQuotePdf({ ...d, client: { name: "Anna", address: null } }, null))).toContain("CLIENTEAnnaLavori: Via Roma 1, Seriate");
    // Senza nessun dato del cliente il luogo dei lavori ha la sua colonna.
    expect(text(await renderQuotePdf({ ...d, client: { name: null, address: null } }, null))).toContain("LUOGO DEI LAVORIVia Roma 1, Seriate");
  });
});

describe("unitPriceText", () => {
  it("prezzo unitario con l'unita', vuoto se il prezzo non si mostra", () => {
    const l = { unit: "pz", unitPrice: 55, showPrice: true };
    expect(unitPriceText(l, true)).toBe("55,00\u00a0€/pz");
    expect(unitPriceText({ ...l, unit: "giornate", unitPrice: 1250 }, true)).toBe("1.250,00\u00a0€/giornata");
    expect(unitPriceText({ ...l, unit: "ore" }, true)).toBe("55,00\u00a0€/ora");
    expect(unitPriceText({ ...l, unit: "a corpo" }, true)).toBe("55,00\u00a0€");
    expect(unitPriceText({ ...l, unit: null }, true)).toBe("55,00\u00a0€");
    expect(unitPriceText({ ...l, showPrice: false }, true)).toBe("");
    expect(unitPriceText(l, false)).toBe("");
    expect(unitPriceText({ ...l, unitPrice: null }, true)).toBe("");
  });
});

describe("quantityText", () => {
  it("ore e giornate al singolare con 1", () => {
    expect(quantityText(1, "giornate")).toBe("1 giornata");
    expect(quantityText(1, "ore")).toBe("1 ora");
    expect(quantityText(8, "ore")).toBe("8 ore");
    expect(quantityText(2.5, "mq")).toBe("2,5 m²");
    expect(quantityText(5, "l")).toBe("5 L");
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
