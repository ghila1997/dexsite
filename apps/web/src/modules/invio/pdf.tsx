import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { PDF_COLORS } from "@/modules/aspetto/theme";
import { formatEuro } from "@/modules/prezzi/format";
import { laborUnitOf } from "@/modules/prezzi/pricing";
import { lineNumbers } from "@/modules/preventivo/build";
import type { ClientGroup, ClientLine, ClientNote } from "@/modules/preventivo/types";
import { pdfText, type QuotePdfData } from "./data";

/** Il logo gia' letto dal bucket: solo PNG o JPG (il generatore non legge altro). */
export type PdfLogo = { data: Buffer; format: "png" | "jpg" };

// Bianco e neutro: il PDF non segue l'aspetto dell'app (decisione 2026-12-06). Grafica "A · Classico" (2026-12-08):
// Source Serif 4 per nome, titoli e totale, Inter per il testo. I file sono nel progetto (licenza OFL, accanto).
const FONTS = path.join(process.cwd(), "src", "modules", "invio", "fonts");
Font.register({
  family: "Inter",
  fonts: [
    { src: path.join(FONTS, "inter-latin-400-normal.ttf"), fontWeight: 400 },
    { src: path.join(FONTS, "inter-latin-500-normal.ttf"), fontWeight: 500 },
    { src: path.join(FONTS, "inter-latin-600-normal.ttf"), fontWeight: 600 },
  ],
});
Font.register({
  family: "Serif",
  fonts: [
    { src: path.join(FONTS, "source-serif-4-latin-400-normal.ttf"), fontWeight: 400 },
    { src: path.join(FONTS, "source-serif-4-latin-600-normal.ttf"), fontWeight: 600 },
    { src: path.join(FONTS, "source-serif-4-latin-400-italic.ttf"), fontWeight: 400, fontStyle: "italic" },
  ],
});
// Niente sillabazione: le parole italiane spezzate a meta' sembrano un errore.
Font.registerHyphenationCallback((word) => [word]);

const C = PDF_COLORS;
const PAD_X = 48;
// Colonne della tabella: numero, descrizione (il resto), quantita', prezzo, importo.
const W = { num: 18, qty: 62, price: 62, amount: 74 };

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 58, paddingHorizontal: PAD_X, fontFamily: "Inter", fontSize: 9, color: C.ink, lineHeight: 1.42 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 16, borderBottomWidth: 0.9, borderBottomColor: C.ink },
  logo: { width: 150, height: 52, objectFit: "contain", objectPositionX: 0, marginBottom: 8 },
  biz: { fontFamily: "Serif", fontWeight: 600, fontSize: 19, lineHeight: 1.15, marginBottom: 4 },
  bizSmall: { fontFamily: "Serif", fontWeight: 600, fontSize: 13, lineHeight: 1.2, marginBottom: 3 },
  soft: { color: C.soft },
  kick: { fontSize: 7, letterSpacing: 1.1, textTransform: "uppercase", color: C.soft, fontWeight: 500 },
  docNum: { fontFamily: "Serif", fontSize: 22, lineHeight: 1.1, marginTop: 3 },
  meta: { flexDirection: "row", paddingVertical: 12, borderBottomWidth: 0.75, borderBottomColor: C.line },
  metaCol: { flex: 1, paddingRight: 16 },
  strong: { fontWeight: 600 },
  intro: { fontFamily: "Serif", fontStyle: "italic", fontSize: 10, lineHeight: 1.45, color: C.body, paddingTop: 11 },
  th: { flexDirection: "row", marginTop: 12, paddingBottom: 5, borderBottomWidth: 0.9, borderBottomColor: C.ink },
  thText: { fontSize: 7, letterSpacing: 1, textTransform: "uppercase", color: C.soft, fontWeight: 500 },
  room: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingTop: 11, paddingBottom: 3, borderBottomWidth: 0.75, borderBottomColor: C.rule },
  roomName: { fontFamily: "Serif", fontSize: 11.5, lineHeight: 1.2 },
  roomTotal: { fontFamily: "Serif", fontSize: 10.5, lineHeight: 1.2 },
  roomNote: { fontFamily: "Serif", fontStyle: "italic", fontSize: 9, color: C.body, paddingTop: 4 },
  row: { flexDirection: "row", paddingVertical: 4.5, borderBottomWidth: 0.75, borderBottomColor: C.line },
  num: { width: W.num, color: C.faint },
  desc: { flex: 1, paddingRight: 10 },
  sub: { fontSize: 8, color: C.soft, marginTop: 1 },
  cell: { textAlign: "right" },
  totals: { marginTop: 14, marginLeft: "auto", width: 218 },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grand: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 6, paddingVertical: 7, borderTopWidth: 0.9, borderTopColor: C.ink },
  grandText: { fontFamily: "Serif", fontSize: 15, lineHeight: 1.1 },
  // Doppia riga sotto il totale, come nei conti scritti a mano.
  double: { borderTopWidth: 0.9, borderTopColor: C.ink, borderBottomWidth: 0.9, borderBottomColor: C.ink, height: 2.6 },
  cols: { flexDirection: "row", marginTop: 18, fontSize: 8, lineHeight: 1.45, color: C.body },
  col: { flex: 1, paddingRight: 16 },
  colHead: { marginBottom: 4 },
  bullet: { flexDirection: "row", marginBottom: 1.5 },
  sign: { flexDirection: "row", justifyContent: "space-between", marginTop: 28 },
  signBox: { width: 172, borderTopWidth: 0.75, borderTopColor: C.ink, paddingTop: 4, fontSize: 7.5, color: C.soft },
  // lineHeight 1: con quella della pagina il testo calcolato (render) finisce fuori dal foglio.
  footLeft: { position: "absolute", bottom: 26, left: PAD_X, fontSize: 7, lineHeight: 1, letterSpacing: 0.3, color: C.faint },
  // Il numero di pagina (render) si misura vuoto: larghezza fissa per allinearlo a destra, e misurato dall'alto
  // (A4 alto 841,89 pt) perche' con "bottom" finirebbe fuori dal foglio.
  footRight: { position: "absolute", top: 841.89 - 26 - 7, right: PAD_X, width: 140, textAlign: "right", fontSize: 7, lineHeight: 1, letterSpacing: 0.3, color: C.faint },
});

const t = pdfText;
const qtyFormat = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

/** "42 mq", "8 ore", e al singolare "1 ora", "1 giornata". */
export function quantityText(quantity: number | null, unit: string | null): string {
  if (quantity === null) return "";
  const labor = laborUnitOf(unit);
  const u = quantity === 1 && labor ? (labor === "hour" ? "ora" : "giornata") : unit;
  return `${qtyFormat.format(quantity)}${u ? ` ${u}` : ""}`;
}

/** Il prezzo unitario senza il simbolo: le colonne si leggono meglio, l'euro sta nell'importo. */
const plain = (n: number) => new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" }).format(n);

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Note come frase: "Muffa sul soffitto (angolo nord); crepe sottili." */
function sentence(notes: ClientNote[]): string {
  const clean = (x: string) => t(x).trim().replace(/[.;]+$/, "");
  return notes.map((n) => (n.detail ? `${clean(n.title)} (${clean(n.detail)})` : clean(n.title))).join("; ");
}

function Line({ l, n, prices }: { l: ClientLine; n: number | undefined; prices: boolean }) {
  const show = prices && l.showPrice;
  return (
    <View style={s.row} wrap={false}>
      <Text style={s.num}>{n ?? ""}</Text>
      <View style={s.desc}>
        <Text>{t(l.title)}</Text>
        {l.detail && <Text style={s.sub}>{t(l.detail)}</Text>}
        {l.includedMaterial !== undefined && (
          <Text style={s.sub}>{l.includedMaterial ? `Materiale compreso: ${t(l.includedMaterial)}` : "Materiale compreso"}</Text>
        )}
      </View>
      <Text style={[s.cell, { width: W.qty }]}>{t(quantityText(l.quantity, l.unit))}</Text>
      {prices && <Text style={[s.cell, { width: W.price }]}>{show && l.unitPrice !== null ? plain(l.unitPrice) : ""}</Text>}
      {prices && <Text style={[s.cell, { width: W.amount }]}>{show && l.amount !== null ? formatEuro(l.amount) : ""}</Text>}
    </View>
  );
}

function Totals({ data }: { data: QuotePdfData }) {
  const q = data.quote;
  return (
    <View style={s.totals}>
      {q.discount > 0 && (
        <>
          <View style={s.totRow}>
            <Text style={s.soft}>Totale lavori</Text>
            <Text>{formatEuro(q.subtotal)}</Text>
          </View>
          <View style={s.totRow}>
            <Text style={s.soft}>Sconto</Text>
            <Text>- {formatEuro(q.discount)}</Text>
          </View>
        </>
      )}
      <View style={s.totRow}>
        <Text style={s.soft}>Imponibile</Text>
        <Text>{formatEuro(q.taxable)}</Text>
      </View>
      <View style={s.totRow}>
        <Text style={s.soft}>IVA {q.vatRate}%</Text>
        <Text>{formatEuro(q.vat)}</Text>
      </View>
      <View style={s.grand}>
        <Text style={s.grandText}>Totale IVA inclusa</Text>
        <Text style={s.grandText}>{formatEuro(q.total)}</Text>
      </View>
      <View style={s.double} />
    </View>
  );
}

function Group({ g, numbers, prices, tail }: { g: ClientGroup; numbers: Record<string, number>; prices: boolean; tail?: ReactNode }) {
  const lines = tail ? g.lines.slice(0, -1) : g.lines;
  const last = tail ? g.lines[g.lines.length - 1] : undefined;
  return (
    <View>
      {g.label && (
        <View wrap={false}>
          <View style={s.room}>
            <Text style={s.roomName}>{t(g.label)}</Text>
            <Text style={s.roomTotal}>{formatEuro(g.total)}</Text>
          </View>
          {g.notes.length > 0 && <Text style={s.roomNote}>{sentence(g.notes)}.</Text>}
        </View>
      )}
      {lines.map((l) => (
        <Line key={l.id} l={l} n={numbers[l.id]} prices={prices} />
      ))}
      {/* L'ultima riga e i totali vanno a capo insieme: il totale non resta mai da solo in cima a una pagina. */}
      {tail && (
        <View wrap={false}>
          {last && <Line l={last} n={numbers[last.id]} prices={prices} />}
          {tail}
        </View>
      )}
    </View>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.col} wrap={false}>
      <Text style={[s.kick, s.colHead]}>{title}</Text>
      {children}
    </View>
  );
}

export function QuotePdf({ data, logo }: { data: QuotePdfData; logo: PdfLogo | null }) {
  const { business: b, client: c, quote: q } = data;
  const contacts = [b.phone, b.email].filter(Boolean).join(" · ");
  const place = [b.address, b.vatNumber ? `P.IVA ${b.vatNumber}` : null].filter(Boolean).join(" · ");
  // Lo stesso numero che l'artigiano vede sulla riga nella scheda del sopralluogo.
  const numbers = lineNumbers(q);
  // "Solo il totale" ovunque: le colonne dei prezzi non servono.
  const prices = q.groups.some((g) => !g.totalOnly);
  const title = data.number ? `Preventivo n. ${data.number}` : "Preventivo (bozza)";
  const lastGroup = q.groups.length - 1;
  const notIncluded = q.notIncluded.length > 0 || data.excludedNotes;
  return (
    <Document title={title} author={b.name ?? undefined} creator="Cantiere" producer="Cantiere" language="it">
      <Page size="A4" style={s.page}>
        <View style={s.top}>
          <View style={{ maxWidth: 300 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- Image del PDF, non un'immagine HTML */}
            {logo && <Image style={s.logo} src={{ data: logo.data, format: logo.format }} />}
            {b.name && <Text style={logo ? s.bizSmall : s.biz}>{t(b.name)}</Text>}
            {place && <Text style={s.soft}>{t(place)}</Text>}
            {contacts && <Text style={s.soft}>{t(contacts)}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.kick}>Preventivo</Text>
            <Text style={s.docNum}>{data.number ? `N. ${data.number}` : "Bozza"}</Text>
          </View>
        </View>

        <View style={s.meta}>
          <View style={s.metaCol}>
            <Text style={s.kick}>Cliente</Text>
            {c.name && <Text style={s.strong}>{t(c.name)}</Text>}
            {c.address && <Text>{t(c.address)}</Text>}
            {c.taxCode && <Text style={s.soft}>C.F. {t(c.taxCode)}</Text>}
            {c.vatNumber && <Text style={s.soft}>P.IVA {t(c.vatNumber)}</Text>}
          </View>
          <View style={s.metaCol}>
            {data.workAddress && (
              <>
                <Text style={s.kick}>Luogo dei lavori</Text>
                <Text>{t(data.workAddress)}</Text>
              </>
            )}
          </View>
          <View style={[s.metaCol, { paddingRight: 0 }]}>
            <Text style={s.kick}>Data</Text>
            <Text>{longDate(data.date)}</Text>
          </View>
        </View>

        {q.intro.length > 0 && <Text style={s.intro}>Stato dei luoghi: {sentence(q.intro)}.</Text>}

        <View style={s.th} wrap={false}>
          <Text style={[s.thText, { width: W.num }]}>#</Text>
          <Text style={[s.thText, { flex: 1 }]}>Descrizione</Text>
          <Text style={[s.thText, s.cell, { width: W.qty }]}>Quantità</Text>
          {prices && <Text style={[s.thText, s.cell, { width: W.price }]}>Prezzo</Text>}
          {prices && <Text style={[s.thText, s.cell, { width: W.amount }]}>Importo</Text>}
        </View>

        {q.groups.map((g, i) => (
          <Group key={g.key} g={g} numbers={numbers} prices={prices} tail={i === lastGroup ? <Totals data={data} /> : undefined} />
        ))}
        {q.groups.length === 0 && <Totals data={data} />}

        {(data.includedNotes || notIncluded || data.conditions) && (
          <View style={s.cols}>
            {data.includedNotes && (
              <Column title="Compreso nel prezzo">
                <Text>{t(data.includedNotes)}</Text>
              </Column>
            )}
            {notIncluded && (
              <Column title="Non compreso">
                {q.notIncluded.map((x, i) => (
                  <View key={i} style={s.bullet}>
                    <Text>• </Text>
                    <Text style={{ flex: 1 }}>{t(x)}</Text>
                  </View>
                ))}
                {data.excludedNotes && <Text>{t(data.excludedNotes)}</Text>}
              </Column>
            )}
            {data.conditions && (
              <Column title="Condizioni">
                <Text>{t(data.conditions)}</Text>
              </Column>
            )}
          </View>
        )}

        {data.signature !== false && (
          <View style={s.sign} wrap={false}>
            <Text style={s.signBox}>Data</Text>
            <Text style={s.signBox}>Firma per accettazione</Text>
          </View>
        )}

        <Text style={s.footLeft} fixed>
          {t([b.name, data.number ? `Preventivo n. ${data.number}` : "Bozza"].filter(Boolean).join(" · "))}
        </Text>
        <Text style={s.footRight} fixed render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`} />
      </Page>
    </Document>
  );
}

export function renderQuotePdf(data: QuotePdfData, logo: PdfLogo | null): Promise<Buffer> {
  return renderToBuffer(<QuotePdf data={data} logo={logo} />);
}
