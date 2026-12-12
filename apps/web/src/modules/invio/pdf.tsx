import path from "node:path";
import type { ReactNode } from "react";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { PDF_COLORS } from "@/modules/aspetto/theme";
import { formatEuro } from "@/modules/prezzi/format";
import { unitSymbol } from "@/modules/listino/units";
import { laborUnitOf } from "@/modules/prezzi/pricing";
import { lineNumbers } from "@/modules/preventivo/build";
import type { ClientGroup, ClientLine, ClientNote } from "@/modules/preventivo/types";
import { pdfText, type QuotePdfData } from "./data";

/** Il logo gia' letto dal bucket: solo PNG o JPG (il generatore non legge altro). */
export type PdfLogo = { data: Buffer; format: "png" | "jpg" };

// Bianco e neutro: il PDF non segue l'aspetto dell'app (decisione 2026-12-06). Source Serif 4 per nome, titoli e
// totali, Inter per il testo. I file sono nel progetto (licenza OFL, accanto).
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
    {
      src: path.join(FONTS, "source-serif-4-latin-400-normal.ttf"),
      fontWeight: 400,
    },
    {
      src: path.join(FONTS, "source-serif-4-latin-600-normal.ttf"),
      fontWeight: 600,
    },
    {
      src: path.join(FONTS, "source-serif-4-latin-400-italic.ttf"),
      fontWeight: 400,
      fontStyle: "italic",
    },
  ],
});
// Niente sillabazione: le parole italiane spezzate a meta' sembrano un errore.
Font.registerHyphenationCallback((word) => [word]);

const C = PDF_COLORS;

// Formato telefono (2026-12-10): il cliente apre il PDF sul telefono, che lo mostra largo quanto lo schermo. Un A4
// (595 pt) veniva rimpicciolito a ~60% e il testo diventava di 4-5 px; una pagina di 360 pt si vede quasi a grandezza
// reale, e il testo a 12 pt resta sui 13 px. Una colonna sola, si scorre solo in giu'. L'altezza e' fissa perche'
// il generatore non sa allungare la pagina sul contenuto; le pagine vanno a capo tra una voce e l'altra.
// Alta come un A4: stampata al 100% su un A4 esce come una colonna centrata, a grandezza giusta.
export const PAGE = { width: 360, height: 841.89 };
const PAD_X = 22;
const NUM_W = 16;
// Colonne della riga: quantita' e importo (con il prezzo unitario sotto).
const QTY_W = 58;
const AMOUNT_W = 80;

const s = StyleSheet.create({
  page: {
    paddingTop: 22,
    paddingBottom: 32,
    paddingHorizontal: PAD_X,
    fontFamily: "Inter",
    fontSize: 12,
    color: C.ink,
    lineHeight: 1.4,
  },
  soft: { color: C.soft },
  small: { fontSize: 10, color: C.soft },
  kick: {
    fontSize: 8.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: C.soft,
    fontWeight: 500,
    lineHeight: 1.2,
    marginBottom: 4,
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  // Il logo comanda l'intestazione: fino a 56 pt di altezza, allineato a sinistra.
  logo: { width: 180, height: 56, objectFit: "contain", objectPositionX: 0, objectPositionY: 0 },
  biz: { fontFamily: "Serif", fontWeight: 600, fontSize: 15, lineHeight: 1.2 },
  docBox: { alignItems: "flex-end" },
  docNum: { fontSize: 10.5, fontWeight: 500, color: C.body },
  head: { marginTop: 16, paddingTop: 12, borderTopWidth: 1.2, borderTopColor: C.ink },
  subjectBox: { marginTop: 14, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: C.tint },
  subject: { fontFamily: "Serif", fontSize: 15, lineHeight: 1.25 },
  headRow: { flexDirection: "row" },
  headCol: { flex: 1, paddingRight: 10 },
  intro: { marginTop: 16 },
  // Le note per il cliente, una per riga: osservazioni, avvertenze, cose da decidere insieme.
  noteLine: { fontSize: 11, lineHeight: 1.45, color: C.body, marginBottom: 3 },
  firstRule: {
    marginTop: 3,
    borderBottomWidth: 1.2,
    borderBottomColor: C.ink,
  },
  group: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 16,
    paddingBottom: 4,
    borderBottomWidth: 1.2,
    borderBottomColor: C.ink,
  },
  groupName: {
    fontFamily: "Serif",
    fontSize: 15,
    lineHeight: 1.2,
    flex: 1,
    paddingRight: 10,
  },
  groupTotal: { fontFamily: "Serif", fontSize: 13, lineHeight: 1.2 },
  // Le note di un ambiente sotto il suo titolo, come le Note in alto ma un passo piu' piccole.
  groupNote: { fontSize: 10.5, lineHeight: 1.4, color: C.body, paddingTop: 5 },
  line: {
    flexDirection: "row",
    paddingVertical: 7,
    borderBottomWidth: 0.75,
    borderBottomColor: C.line,
  },
  num: { width: NUM_W, fontSize: 10, lineHeight: 1.65, color: C.faint },
  lineBody: { flex: 1 },
  lineTitle: { fontSize: 12.5, fontWeight: 500, lineHeight: 1.3 },
  lineSub: { fontSize: 10.5, color: C.soft, marginTop: 1.5, lineHeight: 1.35 },
  qty: { width: QTY_W, fontSize: 12, fontWeight: 600, lineHeight: 1.3, textAlign: "right", paddingLeft: 4 },
  amountCol: { width: AMOUNT_W, alignItems: "flex-end" },
  amount: { fontSize: 12, lineHeight: 1.3, textAlign: "right" },
  unitPrice: { fontSize: 9, color: C.soft, marginTop: 2, textAlign: "right" },
  colsHead: { flexDirection: "row", marginTop: 16 },
  colsDesc: { flex: 1, paddingLeft: NUM_W, marginBottom: 0 },
  colsQty: { fontSize: 8.5, fontWeight: 500, marginBottom: 0 },
  sums: { marginTop: 10 },
  sumRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  grand: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1.2,
    borderTopColor: C.ink,
  },
  grandLabel: { fontFamily: "Serif", fontSize: 15 },
  grandValue: { fontFamily: "Serif", fontSize: 18 },
  // Doppia riga sotto il totale, come nei conti scritti a mano.
  double: {
    marginTop: 6,
    borderTopWidth: 0.9,
    borderTopColor: C.ink,
    borderBottomWidth: 0.9,
    borderBottomColor: C.ink,
    height: 2.6,
  },
  section: { marginTop: 16 },
  noteText: { fontSize: 11, lineHeight: 1.45, color: C.body },
  bullet: { flexDirection: "row", marginBottom: 1.5 },
  party: { fontSize: 12, fontWeight: 500, marginBottom: 2 },
  field: { fontSize: 10.5, lineHeight: 1.4, color: C.body, marginTop: 1 },
  fieldLabel: { fontSize: 9.5, color: C.soft },
  // Lo spazio sopra le righe serve per firmare a penna.
  sign: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 48,
  },
  signBox: {
    width: 148,
    borderTopWidth: 0.75,
    borderTopColor: C.ink,
    paddingTop: 4,
    fontSize: 9,
    color: C.soft,
  },
  // lineHeight 1: con quella della pagina il testo calcolato (render) finisce fuori dal foglio.
  footLeft: {
    position: "absolute",
    bottom: 18,
    left: PAD_X,
    width: 220,
    fontSize: 8,
    lineHeight: 1,
    color: C.faint,
  },
  // Il numero di pagina (render) si misura vuoto: larghezza fissa per allinearlo a destra, e misurato dall'alto
  // perche' con "bottom" finirebbe fuori dal foglio.
  footRight: {
    position: "absolute",
    top: PAGE.height - 18 - 8,
    right: PAD_X,
    width: 90,
    textAlign: "right",
    fontSize: 8,
    lineHeight: 1,
    color: C.faint,
  },
  // "Preparato con dexsite": sotto le due righe di piede, centrato e piccolo, su ogni pagina.
  footBrand: {
    position: "absolute",
    bottom: 7,
    left: PAD_X,
    right: PAD_X,
    textAlign: "center",
    fontSize: 7,
    lineHeight: 1,
    color: C.faint,
  },
  footBrandName: {
    fontWeight: 600,
    color: C.brand,
  },
});

const t = pdfText;
const qtyFormat = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

/** "42 m²", "8 ore", e al singolare "1 ora", "1 giornata": le sigle ufficiali (`unitSymbol`). */
export function quantityText(quantity: number | null, unit: string | null): string {
  if (quantity === null) return "";
  const labor = laborUnitOf(unit);
  const u = quantity === 1 && labor ? (labor === "hour" ? "ora" : "giornata") : unitSymbol(unit);
  return `${qtyFormat.format(quantity)}${u ? ` ${u}` : ""}`;
}

const plain = (n: number) =>
  new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: "always",
  }).format(n);

/** Il prezzo unitario sotto l'importo: "12,00 €/m²", "35,00 €/ora"; vuoto se il prezzo non si mostra o manca. */
export function unitPriceText(l: Pick<ClientLine, "unit" | "unitPrice" | "showPrice">, prices: boolean): string {
  if (!prices || !l.showPrice || l.unitPrice === null) return "";
  const labor = laborUnitOf(l.unit);
  const per = labor ? (labor === "hour" ? "ora" : "giornata") : unitSymbol(l.unit);
  // Spazio indivisibile prima di € (come negli importi): l'euro non va mai a capo da solo.
  const price = `${plain(l.unitPrice)}\u00a0€`;
  return per && !/\s/.test(per) ? `${price}/${per}` : price;
}

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Prima lettera maiuscola: ambienti e dettagli arrivano dal parlato in minuscolo ("cucina", "in bagno"). */
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** Una nota per il cliente come frase compiuta: "Muffa sul soffitto: angolo nord." */
function noteText(n: ClientNote): string {
  const clean = (x: string) => t(x).trim().replace(/[.;:]+$/, "");
  return `${cap(clean(n.title))}${n.detail ? `: ${clean(n.detail)}` : ""}.`;
}


/** Una riga in colonne: descrizione, quantita' in grassetto, importo con il prezzo unitario sotto. */
function Line({ l, n, prices }: { l: ClientLine; n: number | undefined; prices: boolean }) {
  const amount = prices && l.showPrice && l.amount !== null ? formatEuro(l.amount) : "";
  const unit = unitPriceText(l, prices);
  return (
    <View style={s.line} wrap={false}>
      <Text style={s.num}>{n ?? ""}</Text>
      <View style={s.lineBody}>
        <Text style={s.lineTitle}>{t(l.title)}</Text>
        {l.detail && <Text style={s.lineSub}>{cap(t(l.detail))}</Text>}
        {l.includedMaterial !== undefined && (
          <Text style={s.lineSub}>{l.includedMaterial ? `Materiale compreso: ${t(l.includedMaterial)}` : "Materiale compreso"}</Text>
        )}
        {l.laborNote && <Text style={s.lineSub}>{t(l.laborNote)}</Text>}
      </View>
      <Text style={s.qty}>{quantityText(l.quantity, l.unit)}</Text>
      {prices && (
        <View style={s.amountCol}>
          <Text style={s.amount}>{amount}</Text>
          {unit && <Text style={s.unitPrice}>{unit}</Text>}
        </View>
      )}
    </View>
  );
}

/** Le intestazioni delle colonne, una volta sola sopra le righe. */
function ColumnsHead({ prices }: { prices: boolean }) {
  return (
    <View style={s.colsHead} minPresenceAhead={60}>
      <Text style={[s.kick, s.colsDesc]}>Descrizione</Text>
      <Text style={[s.kick, s.qty, s.colsQty]}>Q.tà</Text>
      {prices && <Text style={[s.kick, s.amountCol, { textAlign: "right" }]}>Importo</Text>}
    </View>
  );
}

function GroupHead({ g, first }: { g: ClientGroup; first?: boolean }) {
  if (!g.label) return null;
  return (
    <View>
      {/* Il primo gruppo sta subito sotto le intestazioni delle colonne. */}
      <View style={first ? [s.group, { marginTop: 6 }] : s.group}>
        <Text style={s.groupName}>{cap(t(g.label))}</Text>
        {g.showTotal && <Text style={s.groupTotal}>{formatEuro(g.total)}</Text>}
      </View>
      {g.notes.map((n) => (
        <Text key={n.id} style={s.groupNote}>
          {noteText(n)}
        </Text>
      ))}
    </View>
  );
}

function Sums({ data }: { data: QuotePdfData }) {
  const q = data.quote;
  return (
    <View style={s.sums}>
      {q.discount > 0 && (
        <>
          <View style={s.sumRow}>
            <Text style={s.small}>Totale lavori</Text>
            <Text>{formatEuro(q.subtotal)}</Text>
          </View>
          <View style={s.sumRow}>
            <Text style={s.small}>Sconto</Text>
            <Text>- {formatEuro(q.discount)}</Text>
          </View>
        </>
      )}
      <View style={s.sumRow}>
        <Text style={s.small}>Imponibile</Text>
        <Text>{formatEuro(q.taxable)}</Text>
      </View>
      <View style={s.sumRow}>
        <Text style={s.small}>IVA {q.vatRate}%</Text>
        <Text>{formatEuro(q.vat)}</Text>
      </View>
      <View style={s.grand}>
        <Text style={s.grandLabel}>Totale IVA inclusa</Text>
        <Text style={s.grandValue}>{formatEuro(q.total)}</Text>
      </View>
      <View style={s.double} />
    </View>
  );
}

/**
 * Un dato su una riga, come nell'intestazione di una lettera: l'etichetta solo dove il valore non si riconosce da solo
 * (P.IVA, C.F.). Se manca il valore la riga non c'e': su un telefono le righe vuote sono solo spazio perso.
 */
function Field({ label, value }: { label?: string; value: string | null | undefined }) {
  if (!value?.trim()) return null;
  return (
    <Text style={s.field}>
      {label && <Text style={s.fieldLabel}>{label} </Text>}
      {t(value)}
    </Text>
  );
}

/** Un blocco di testo con il suo titolo: il titolo non resta mai da solo in fondo alla pagina. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.kick} minPresenceAhead={40}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export function QuotePdf({ data, logo }: { data: QuotePdfData; logo: PdfLogo | null }) {
  const { business: b, client: c, quote: q } = data;
  // Lo stesso numero che l'artigiano vede sulla riga nella scheda del sopralluogo.
  const numbers = lineNumbers(q);
  // "Solo il totale" ovunque: i prezzi delle righe non servono.
  const prices = q.groups.some((g) => !g.totalOnly);
  const title = data.number ? `Preventivo n. ${data.number}` : "Preventivo (bozza)";
  // Il luogo dei lavori a parte solo se non e' l'indirizzo del cliente (che sta gia' nella sua colonna).
  const norm = (x: string | null | undefined) => (x ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const workPlace = data.workAddress?.trim() && norm(data.workAddress) !== norm(c.address) ? data.workAddress : null;
  const groups = q.groups;
  const lastGroup = groups[groups.length - 1];
  const lastLine = lastGroup?.lines[lastGroup.lines.length - 1];
  const notIncluded = q.notIncluded.length > 0 || data.excludedNotes;
  const filled = (xs: (string | null | undefined)[]) => xs.some((x) => x?.trim());
  const hasBusiness = filled([b.name, b.address, b.vatNumber, b.phone, b.email]);
  const hasClient = filled([c.name, c.address, c.taxCode, c.vatNumber, c.phone, c.email]);

  const sign =
    data.signature !== false ? (
      <View style={s.sign}>
        <Text style={s.signBox}>Data</Text>
        <Text style={s.signBox}>Firma per accettazione</Text>
      </View>
    ) : null;

  // Le sezioni di testo in fondo, nell'ordine, solo quelle che ci sono.
  const sections: ReactNode[] = [];
  if (data.includedNotes)
    sections.push(
      <Section key="inc" title="Compreso nel prezzo">
        <Text style={s.noteText}>{t(data.includedNotes)}</Text>
      </Section>,
    );
  if (notIncluded)
    sections.push(
      <Section key="exc" title="Non compreso">
        {q.notIncluded.map((x, i) => (
          <View key={i} style={s.bullet}>
            <Text style={s.noteText}>• </Text>
            <Text style={[s.noteText, { flex: 1 }]}>{t(x)}</Text>
          </View>
        ))}
        {data.excludedNotes && <Text style={s.noteText}>{t(data.excludedNotes)}</Text>}
      </Section>,
    );
  if (data.conditions)
    sections.push(
      <Section key="cond" title="Condizioni">
        <Text style={s.noteText}>{t(data.conditions)}</Text>
      </Section>,
    );

  return (
    <Document title={title} author={b.name ?? undefined} creator="Dexsite" producer="Dexsite" language="it">
      <Page size={PAGE} style={s.page}>
        <View style={s.top}>
          <View style={{ width: 190, minHeight: 56 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- Image del PDF, non un'immagine HTML */}
            {logo ? <Image style={s.logo} src={{ data: logo.data, format: logo.format }} /> : <Text style={s.biz}>{b.name ? t(b.name) : " "}</Text>}
          </View>
          <View style={s.docBox}>
            <Text style={s.docNum}>{data.number ? `Preventivo n. ${data.number}` : "Preventivo (bozza)"}</Text>
            <Text style={s.small}>{longDate(data.date)}</Text>
          </View>
        </View>

        {/* Come nell'intestazione di un preventivo su carta: l'oggetto, poi chi lo fa e per chi, con i dati completi. */}
        <View style={s.head}>
          {(hasBusiness || hasClient) && (
            <View style={s.headRow}>
              <View style={s.headCol}>
                {hasBusiness && (
                  <>
                    <Text style={s.kick}>Impresa</Text>
                    {b.name && <Text style={s.party}>{t(b.name)}</Text>}
                    <Field value={b.address} />
                    <Field label="P.IVA" value={b.vatNumber} />
                    <Field value={b.phone} />
                    <Field value={b.email} />
                  </>
                )}
              </View>
              <View style={s.headCol}>
                {hasClient && (
                  <>
                    <Text style={s.kick}>Cliente</Text>
                    {c.name && <Text style={s.party}>{t(c.name)}</Text>}
                    <Field value={c.address} />
                    <Field label="C.F." value={c.taxCode} />
                    <Field label="P.IVA" value={c.vatNumber} />
                    <Field value={c.phone} />
                    <Field value={c.email} />
                    {workPlace && <Field label="Lavori:" value={workPlace} />}
                  </>
                )}
              </View>
            </View>
          )}
          {workPlace && !hasClient && (
            <View style={s.headCol}>
              <Text style={s.kick}>Luogo dei lavori</Text>
              <Field value={workPlace} />
            </View>
          )}
        </View>

        {/* L'oggetto dopo chi e per chi, nel riquadro: dice di che lavoro si parla prima delle righe. */}
        {data.subject && (
          <View style={s.subjectBox} wrap={false}>
            <Text style={s.kick}>Oggetto</Text>
            <Text style={s.subject}>{t(data.subject)}</Text>
          </View>
        )}

        {q.intro.length > 0 && (
          <View style={s.intro}>
            <Text style={s.kick}>Note</Text>
            {q.intro.map((n) => (
              <Text key={n.id} style={s.noteLine}>
                {noteText(n)}
              </Text>
            ))}
          </View>
        )}

        {groups.length > 0 && <ColumnsHead prices={prices} />}
        {groups.length > 0 && !groups[0].label && <View style={s.firstRule} />}

        {groups.map((g) => {
          const lines = g.lines.filter((l) => l !== lastLine);
          // Gruppo con la sola ultima riga: titolo e riga vanno insieme ai totali.
          if (lines.length === 0 && g === lastGroup) return null;
          const [first, ...rest] = lines;
          return (
            <View key={g.key}>
              {/* Il titolo del gruppo va a capo con la sua prima riga: mai da solo in fondo alla pagina. */}
              <View wrap={false}>
                <GroupHead g={g} first={g === groups[0]} />
                {first && <Line l={first} n={numbers[first.id]} prices={prices} />}
              </View>
              {rest.map((l) => (
                <Line key={l.id} l={l} n={numbers[l.id]} prices={prices} />
              ))}
            </View>
          );
        })}

        {/* L'ultima riga e i totali vanno a capo insieme: i totali non restano mai da soli in cima a una pagina. */}
        <View wrap={false}>
          {lastGroup && lastGroup.lines.length === 1 && <GroupHead g={lastGroup} first={lastGroup === groups[0]} />}
          {lastLine && <Line l={lastLine} n={numbers[lastLine.id]} prices={prices} />}
          <Sums data={data} />
          {/* Senza sezioni di testo la firma va con i conti. */}
          {sections.length === 0 && sign}
        </View>

        {/* L'ultima sezione e la firma vanno a capo insieme: la firma non resta mai da sola su una pagina. */}
        {sections.slice(0, -1)}
        {sections.length > 0 && (
          <View wrap={false}>
            {sections[sections.length - 1]}
            {sign}
          </View>
        )}

        <Text style={s.footLeft} fixed>
          {t([b.name, data.number ? `n. ${data.number}` : "Bozza"].filter(Boolean).join(" · "))}
        </Text>
        <Text style={s.footRight} fixed render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`} />
        {data.brand === true && (
          <Text style={s.footBrand} fixed>
            Preparato con <Text style={s.footBrandName}>dexsite</Text>
          </Text>
        )}
      </Page>
    </Document>
  );
}

export function renderQuotePdf(data: QuotePdfData, logo: PdfLogo | null): Promise<Buffer> {
  return renderToBuffer(<QuotePdf data={data} logo={logo} />);
}
