import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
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

// A4: 595,28 x 841,89 pt. La pagina ha tre zone fisse (2026-12-08): intestazione e dati in alto, la tabella che riempie
// il foglio, e in fondo note, totali e firma. Con 3 righe o con 30 il foglio ha la stessa forma.
const PAGE_H = 841.89;
const BOX_GAP = 12;
const BOX_PAD = 14;
const BOX_OUTER = (595.28 - 2 * PAD_X - BOX_GAP) / 2;
const BOX_W = BOX_OUTER - 2 * BOX_PAD;
const s = StyleSheet.create({
  page: { paddingTop: 42, paddingBottom: 60, paddingHorizontal: PAD_X, fontFamily: "Inter", fontSize: 9, color: C.ink, lineHeight: 1.42 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", minHeight: 64, paddingBottom: 12 },
  logo: { width: 170, height: 52, objectFit: "contain", objectPositionX: 0 },
  biz: { fontFamily: "Serif", fontWeight: 600, fontSize: 22, lineHeight: 1.12 },
  soft: { color: C.soft },
  kick: { fontSize: 7, letterSpacing: 1.1, textTransform: "uppercase", color: C.soft, fontWeight: 500, marginBottom: 3 },
  docBox: { alignItems: "flex-end", minWidth: 150 },
  // Dati con l'etichetta sempre presente: se manca il valore resta lo spazio, come in un modulo.
  field: { flexDirection: "row", alignItems: "baseline", marginTop: 1.5 },
  fieldLabel: { width: 52, fontSize: 7.5, lineHeight: 1.3, color: C.soft },
  fieldValue: { fontSize: 8.5, lineHeight: 1.3, color: C.body },
  docNum: { fontFamily: "Serif", fontSize: 24, lineHeight: 1.05, marginBottom: 8 },
  // Azienda e cliente in due riquadri affiancati (variante C, 2026-12-08).
  meta: { flexDirection: "row", justifyContent: "space-between" },
  box: { width: BOX_OUTER, backgroundColor: C.tint, paddingVertical: 12, paddingHorizontal: BOX_PAD },
  party: { fontFamily: "Serif", fontWeight: 600, fontSize: 11.5, lineHeight: 1.25, marginBottom: 3 },
  place: { marginTop: 7, paddingTop: 6, borderTopWidth: 0.75, borderTopColor: C.rule },
  metaCol: { flex: 1, paddingRight: 20 },
  strong: { fontWeight: 600 },
  intro: { fontFamily: "Serif", fontStyle: "italic", fontSize: 10, lineHeight: 1.45, color: C.body, paddingTop: 12 },
  th: { flexDirection: "row", marginTop: 14, paddingBottom: 5, borderBottomWidth: 1.2, borderBottomColor: C.ink },
  thText: { fontSize: 7, letterSpacing: 1, textTransform: "uppercase", color: C.soft, fontWeight: 500 },
  room: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingTop: 12, paddingBottom: 3, borderBottomWidth: 0.75, borderBottomColor: C.rule },
  roomName: { fontFamily: "Serif", fontSize: 11.5, lineHeight: 1.2 },
  roomTotal: { fontFamily: "Serif", fontSize: 10.5, lineHeight: 1.2 },
  roomNote: { fontFamily: "Serif", fontStyle: "italic", fontSize: 9, color: C.body, paddingTop: 4 },
  row: { flexDirection: "row", paddingVertical: 6, borderBottomWidth: 0.75, borderBottomColor: C.line },
  num: { width: W.num, color: C.faint },
  desc: { flex: 1, paddingRight: 10 },
  sub: { fontSize: 8, color: C.soft, marginTop: 1 },
  cell: { textAlign: "right" },
  // Lo spazio vuoto sotto la tabella: spinge in fondo al foglio la zona dei totali.
  grow: { flexGrow: 1, minHeight: 18 },
  bottom: { borderTopWidth: 0.75, borderTopColor: C.rule, paddingTop: 14 },
  bottomRow: { flexDirection: "row", minHeight: 84 },
  notes: { flex: 1, paddingRight: 28, fontSize: 8, lineHeight: 1.45, color: C.body },
  noteBlock: { marginBottom: 9 },
  totals: { width: 218 },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grand: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 6, paddingVertical: 7, borderTopWidth: 1.2, borderTopColor: C.ink },
  grandText: { fontFamily: "Serif", fontSize: 15, lineHeight: 1.1 },
  // Doppia riga sotto il totale, come nei conti scritti a mano.
  double: { borderTopWidth: 0.9, borderTopColor: C.ink, borderBottomWidth: 0.9, borderBottomColor: C.ink, height: 2.6 },
  bullet: { flexDirection: "row", marginBottom: 1.5 },
  sign: { flexDirection: "row", justifyContent: "space-between", marginTop: 26 },
  signBox: { width: 190, borderTopWidth: 0.75, borderTopColor: C.ink, paddingTop: 4, fontSize: 7.5, color: C.soft },
  // lineHeight 1: con quella della pagina il testo calcolato (render) finisce fuori dal foglio.
  footLeft: { position: "absolute", bottom: 26, left: PAD_X, fontSize: 7, lineHeight: 1, letterSpacing: 0.3, color: C.faint },
  // Il numero di pagina (render) si misura vuoto: larghezza fissa per allinearlo a destra, e misurato dall'alto
  // perche' con "bottom" finirebbe fuori dal foglio.
  footRight: { position: "absolute", top: PAGE_H - 26 - 7, right: PAD_X, width: 140, textAlign: "right", fontSize: 7, lineHeight: 1, letterSpacing: 0.3, color: C.faint },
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

/** La zona in fondo al foglio: note e condizioni a sinistra, totali a destra, poi la firma. C'e' sempre, anche vuota a sinistra. */
function Bottom({ data }: { data: QuotePdfData }) {
  const q = data.quote;
  const notIncluded = q.notIncluded.length > 0 || data.excludedNotes;
  return (
    <View style={s.bottom}>
      <View style={s.bottomRow}>
        <View style={s.notes}>
          {data.includedNotes && (
            <View style={s.noteBlock}>
              <Text style={s.kick}>Compreso nel prezzo</Text>
              <Text>{t(data.includedNotes)}</Text>
            </View>
          )}
          {notIncluded && (
            <View style={s.noteBlock}>
              <Text style={s.kick}>Non compreso</Text>
              {q.notIncluded.map((x, i) => (
                <View key={i} style={s.bullet}>
                  <Text>• </Text>
                  <Text style={{ flex: 1 }}>{t(x)}</Text>
                </View>
              ))}
              {data.excludedNotes && <Text>{t(data.excludedNotes)}</Text>}
            </View>
          )}
          {data.conditions && (
            <View style={s.noteBlock}>
              <Text style={s.kick}>Condizioni</Text>
              <Text>{t(data.conditions)}</Text>
            </View>
          )}
        </View>
        <Totals data={data} />
      </View>
      {data.signature !== false && (
        <View style={s.sign}>
          <Text style={s.signBox}>Data</Text>
          <Text style={s.signBox}>Firma per accettazione</Text>
        </View>
      )}
    </View>
  );
}

/**
 * L'ultima riga, lo spazio che resta e la zona in fondo vanno insieme: riempiono il foglio fino in fondo, e se non
 * ci stanno passano insieme alla pagina dopo (i totali non restano mai da soli).
 */
function Tail({
  last,
  head,
  numbers,
  prices,
  data,
}: {
  last?: ClientLine;
  /** Il gruppo dell'ultima riga, se e' anche la sua prima: il titolo non resta staccato dalla riga. */
  head?: ClientGroup;
  numbers: Record<string, number>;
  prices: boolean;
  data: QuotePdfData;
}) {
  return (
    <View wrap={false} style={{ flexGrow: 1 }}>
      {head && <GroupHead g={head} />}
      {last && <Line l={last} n={numbers[last.id]} prices={prices} />}
      <View style={s.grow} />
      <Bottom data={data} />
    </View>
  );
}

/** Un dato con la sua etichetta: "P.IVA  01234567890", o solo "P.IVA" se non c'e'. */
// Il valore ha una larghezza esplicita (span): con flex il testo viene misurato stretto.
function Field({ label, value, span }: { label: string; value: string | null | undefined; span: number }) {
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{label}</Text>
      <Text style={[s.fieldValue, { width: span - 52 }]}>{value ? t(value) : " "}</Text>
    </View>
  );
}

function GroupHead({ g }: { g: ClientGroup }) {
  if (!g.label) return null;
  return (
    <View wrap={false}>
      <View style={s.room}>
        <Text style={s.roomName}>{t(g.label)}</Text>
        {g.showTotal && <Text style={s.roomTotal}>{formatEuro(g.total)}</Text>}
      </View>
      {g.notes.length > 0 && <Text style={s.roomNote}>{sentence(g.notes)}.</Text>}
    </View>
  );
}

export function QuotePdf({ data, logo }: { data: QuotePdfData; logo: PdfLogo | null }) {
  const { business: b, client: c, quote: q } = data;
  // Lo stesso numero che l'artigiano vede sulla riga nella scheda del sopralluogo.
  const numbers = lineNumbers(q);
  // "Solo il totale" ovunque: le colonne dei prezzi non servono.
  const prices = q.groups.some((g) => !g.totalOnly);
  const title = data.number ? `Preventivo n. ${data.number}` : "Preventivo (bozza)";
  const groups = q.groups;
  const lastGroup = groups[groups.length - 1];
  const lastLine = lastGroup?.lines[lastGroup.lines.length - 1];
  return (
    <Document title={title} author={b.name ?? undefined} creator="Cantiere" producer="Cantiere" language="it">
      <Page size="A4" style={s.page}>
        {/* In alto il marchio e il numero; sotto azienda e cliente in due riquadri, con le righe alla stessa altezza. */}
        <View style={s.top}>
          <View style={{ width: 320 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- Image del PDF, non un'immagine HTML */}
            {logo ? <Image style={s.logo} src={{ data: logo.data, format: logo.format }} /> : <Text style={s.biz}>{b.name ? t(b.name) : " "}</Text>}
          </View>
          <View style={s.docBox}>
            <Text style={s.kick}>Preventivo</Text>
            <Text style={s.docNum}>{data.number ? `N. ${data.number}` : "Bozza"}</Text>
            <Text style={s.fieldValue}>
              <Text style={s.fieldLabel}>Data </Text>
              {longDate(data.date)}
            </Text>
          </View>
        </View>

        <View style={s.meta}>
          <View style={s.box}>
            <Text style={s.kick}>Azienda</Text>
            <Text style={s.party}>{b.name ? t(b.name) : " "}</Text>
            <Field label="Indirizzo" value={b.address} span={BOX_W} />
            <Field label="P.IVA" value={b.vatNumber} span={BOX_W} />
            <Field label="Telefono" value={b.phone} span={BOX_W} />
            <Field label="Email" value={b.email} span={BOX_W} />
          </View>
          <View style={s.box}>
            <Text style={s.kick}>Cliente</Text>
            <Text style={s.party}>{c.name ? t(c.name) : " "}</Text>
            <Field label="Indirizzo" value={c.address} span={BOX_W} />
            <Field label="P.IVA" value={c.vatNumber} span={BOX_W} />
            <Field label="Telefono" value={c.phone} span={BOX_W} />
            <Field label="Email" value={c.email} span={BOX_W} />
            <Field label="C.F." value={c.taxCode} span={BOX_W} />
            <View style={s.place}>
              <Text style={s.kick}>Luogo dei lavori</Text>
              <Text style={s.fieldValue}>{t(data.workAddress || c.address || "") || " "}</Text>
            </View>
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

        {groups.map((g) => {
          const lines = g.lines.filter((l) => l !== lastLine);
          // Gruppo con la sola ultima riga: titolo e riga vanno nella coda, insieme ai totali.
          if (lines.length === 0 && g === lastGroup) return null;
          const [first, ...rest] = lines;
          return (
            <View key={g.key}>
              {/* Il titolo del gruppo va a capo con la sua prima riga: mai da solo in fondo alla pagina. */}
              <View wrap={false}>
                <GroupHead g={g} />
                {first && <Line l={first} n={numbers[first.id]} prices={prices} />}
              </View>
              {rest.map((l) => (
                <Line key={l.id} l={l} n={numbers[l.id]} prices={prices} />
              ))}
            </View>
          );
        })}
        <Tail last={lastLine} head={lastGroup && lastGroup.lines.length === 1 ? lastGroup : undefined} numbers={numbers} prices={prices} data={data} />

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
