import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { PDF_COLORS } from "@/modules/aspetto/theme";
import { formatEuro } from "@/modules/prezzi/format";
import { lineNumbers } from "@/modules/preventivo/build";
import type { ClientLine, ClientNote } from "@/modules/preventivo/types";
import { pdfText, type QuotePdfData } from "./data";

/** Il logo gia' letto dal bucket: solo PNG o JPG (il generatore non legge altro). */
export type PdfLogo = { data: Buffer; format: "png" | "jpg" };

// Bianco e neutro: il PDF non segue l'aspetto dell'app (decisione 2026-12-06).
const { ink: INK, soft: SOFT, line: LINE } = PDF_COLORS;

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 44, fontFamily: "Helvetica", fontSize: 10, color: INK, lineHeight: 1.35 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  logo: { width: 150, height: 52, objectFit: "contain", objectPositionX: 0, marginBottom: 6 },
  bizName: { fontFamily: "Helvetica-Bold", fontSize: 13 },
  soft: { color: SOFT },
  titleBox: { alignItems: "flex-end" },
  title: { fontFamily: "Helvetica-Bold", fontSize: 18, lineHeight: 1.2, marginBottom: 2 },
  forBox: { flexDirection: "row", borderTopWidth: 1, borderTopColor: LINE, borderBottomWidth: 1, borderBottomColor: LINE, paddingVertical: 8, marginBottom: 6 },
  forCol: { flex: 1, paddingRight: 16 },
  forSep: { flex: 1, paddingLeft: 16, borderLeftWidth: 0.5, borderLeftColor: LINE },
  label: { fontSize: 8, color: SOFT, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 2 },
  h3: { fontFamily: "Helvetica-Bold", fontSize: 11, marginTop: 10, marginBottom: 3 },
  line: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: LINE },
  lineNum: { width: 20, color: SOFT },
  lineText: { flex: 1, paddingRight: 12 },
  amount: { width: 90, textAlign: "right" },
  subtotal: { flexDirection: "row", justifyContent: "space-between", paddingTop: 5, fontFamily: "Helvetica-Bold" },
  totals: { marginTop: 12, marginLeft: "auto", width: 240 },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grand: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: INK, marginTop: 4, paddingTop: 6, fontFamily: "Helvetica-Bold", fontSize: 13 },
  bullet: { flexDirection: "row", marginBottom: 2 },
  sign: { flexDirection: "row", justifyContent: "space-between", marginTop: 26 },
  signBox: { width: 200, borderTopWidth: 0.8, borderTopColor: INK, paddingTop: 4, fontSize: 9, color: SOFT },
  footLeft: { position: "absolute", bottom: 24, left: 44, fontSize: 8, lineHeight: 1, color: SOFT },
  // lineHeight 1: con quella della pagina il testo calcolato (render) finisce fuori dal foglio.
  footRight: { position: "absolute", bottom: 24, right: 44, fontSize: 8, lineHeight: 1, color: SOFT },
});

const t = pdfText;

function qtyText(l: ClientLine): string | null {
  if (l.quantity === null) return null;
  const n = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 }).format(l.quantity);
  const qty = `${n}${l.unit ? " " + l.unit : ""}`;
  return l.showPrice && l.unitPrice !== null ? `${qty} × ${formatEuro(l.unitPrice)}` : qty;
}

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

function Notes({ notes }: { notes: ClientNote[] }) {
  return (
    <View>
      {notes.map((n) => (
        <View key={n.id} style={s.bullet}>
          <Text>• </Text>
          <Text style={{ flex: 1 }}>
            {n.detail ? (
              <>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>{t(n.title)}</Text>
                {` · ${t(n.detail)}`}
              </>
            ) : (
              t(n.title)
            )}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View wrap={false}>
      <Text style={s.h3}>{title}</Text>
      {children}
    </View>
  );
}

export function QuotePdf({ data, logo }: { data: QuotePdfData; logo: PdfLogo | null }) {
  const { business: b, client: c, quote: q } = data;
  const contacts = [b.phone, b.email].filter(Boolean).join(" · ");
  // Lo stesso numero che l'artigiano vede sulla riga nella scheda del sopralluogo.
  const numbers = lineNumbers(q);
  const title = data.number ? `Preventivo n. ${data.number}` : "Preventivo (bozza)";
  return (
    <Document title={title} author={b.name ?? undefined} creator="Cantiere" producer="Cantiere" language="it">
      <Page size="A4" style={s.page}>
        <View style={s.head}>
          <View style={{ maxWidth: 270 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- Image del PDF, non un'immagine HTML */}
            {logo && <Image style={s.logo} src={{ data: logo.data, format: logo.format }} />}
            {b.name && <Text style={s.bizName}>{t(b.name)}</Text>}
            {b.address && <Text style={s.soft}>{t(b.address)}</Text>}
            {b.vatNumber && <Text style={s.soft}>P.IVA {t(b.vatNumber)}</Text>}
            {contacts && <Text style={s.soft}>{t(contacts)}</Text>}
          </View>
          <View style={s.titleBox}>
            <Text style={s.title}>{data.number ? "Preventivo" : "Preventivo (bozza)"}</Text>
            {data.number && <Text>n. {data.number}</Text>}
            <Text style={s.soft}>{longDate(data.date)}</Text>
          </View>
        </View>

        <View style={s.forBox}>
          <View style={s.forCol}>
            <Text style={s.label}>Cliente</Text>
            {c.name && <Text style={{ fontFamily: "Helvetica-Bold" }}>{t(c.name)}</Text>}
            {c.address && <Text>{t(c.address)}</Text>}
            {c.taxCode && <Text style={s.soft}>C.F. {t(c.taxCode)}</Text>}
            {c.vatNumber && <Text style={s.soft}>P.IVA {t(c.vatNumber)}</Text>}
          </View>
          {data.workAddress && (
            <View style={s.forSep}>
              <Text style={s.label}>Luogo dei lavori</Text>
              <Text>{t(data.workAddress)}</Text>
            </View>
          )}
        </View>

        {q.intro.length > 0 && (
          <Block title="Stato dei luoghi">
            <Notes notes={q.intro} />
          </Block>
        )}

        {q.groups.map((g) => (
          <View key={g.key} style={{ marginTop: 6 }}>
            <View wrap={false}>
              {g.label && <Text style={s.h3}>{t(g.label)}</Text>}
              {g.notes.length > 0 && <Notes notes={g.notes} />}
            </View>
            {g.lines.map((l) => {
              const qty = qtyText(l);
              const sub = [qty, l.detail ? t(l.detail) : null].filter(Boolean).join(" · ");
              return (
                <View key={l.id} style={s.line} wrap={false}>
                  <Text style={s.lineNum}>{numbers[l.id]}</Text>
                  <View style={s.lineText}>
                    <Text>{t(l.title)}</Text>
                    {sub && <Text style={[s.soft, { fontSize: 9 }]}>{sub}</Text>}
                    {l.includedMaterial !== undefined && (
                      <Text style={[s.soft, { fontSize: 9 }]}>{l.includedMaterial ? `Materiale compreso: ${t(l.includedMaterial)}` : "Materiale compreso"}</Text>
                    )}
                  </View>
                  {l.showPrice && <Text style={s.amount}>{l.amount !== null ? formatEuro(l.amount) : ""}</Text>}
                </View>
              );
            })}
            {(g.label || g.totalOnly) && (
              <View style={s.subtotal} wrap={false}>
                <Text>{g.label ? `Totale ${t(g.label)}` : "Totale lavori"}</Text>
                <Text>{formatEuro(g.total)}</Text>
              </View>
            )}
          </View>
        ))}

        <View style={s.totals} wrap={false}>
          {q.discount > 0 && (
            <>
              <View style={s.totRow}>
                <Text>Totale lavori</Text>
                <Text>{formatEuro(q.subtotal)}</Text>
              </View>
              <View style={s.totRow}>
                <Text>Sconto</Text>
                <Text>- {formatEuro(q.discount)}</Text>
              </View>
            </>
          )}
          <View style={s.totRow}>
            <Text>Imponibile</Text>
            <Text>{formatEuro(q.taxable)}</Text>
          </View>
          <View style={s.totRow}>
            <Text>IVA {q.vatRate}%</Text>
            <Text>{formatEuro(q.vat)}</Text>
          </View>
          <View style={s.grand}>
            <Text>Totale IVA inclusa</Text>
            <Text>{formatEuro(q.total)}</Text>
          </View>
        </View>

        {data.includedNotes && (
          <Block title="Compreso nel prezzo">
            <Text>{t(data.includedNotes)}</Text>
          </Block>
        )}
        {(q.notIncluded.length > 0 || data.excludedNotes) && (
          <Block title="Non compreso">
            {q.notIncluded.map((x, i) => (
              <View key={i} style={s.bullet}>
                <Text>• </Text>
                <Text style={{ flex: 1 }}>{t(x)}</Text>
              </View>
            ))}
            {data.excludedNotes && <Text>{t(data.excludedNotes)}</Text>}
          </Block>
        )}
        {data.conditions && (
          <Block title="Condizioni">
            <Text>{t(data.conditions)}</Text>
          </Block>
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
