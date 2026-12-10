import { pdfFileName, type QuotePdfData } from "./data";

/** Risposta con il PDF: si apre nel browser, ha un nome leggibile e non resta in nessuna cache. */
export function pdfResponse(pdf: Buffer, data: QuotePdfData): Response {
  const name = pdfFileName(data.number, data.client.name);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name.replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "X-File-Name": encodeURIComponent(name),
      // L'oggetto scritto nel PDF: il pannello di invio lo mostra e lo fa correggere.
      "X-Subject": encodeURIComponent(data.subject ?? ""),
      "Cache-Control": "private, no-store",
    },
  });
}
