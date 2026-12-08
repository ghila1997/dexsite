import { describe, expect, it } from "vitest";
import { buildClientQuote } from "@/modules/preventivo/build";
import { DEFAULT_SETTINGS } from "@/modules/preventivo/types";
import { buildPdfData } from "./data";
import { sendPatch } from "./send";

const NOW = new Date("2026-12-07T10:00:00Z");
const snap = buildPdfData({
  quote: buildClientQuote([], DEFAULT_SETTINGS),
  settings: DEFAULT_SETTINGS,
  business: null,
  client: { name: "Bianchi", address: null },
  workAddress: null,
  number: "2026-001",
  now: NOW,
});

describe("sendPatch: cosa cambia dopo la condivisione", () => {
  it("da preparare -> inviato con la data di oggi", () => {
    const p = sendPatch("draft", snap, NOW);
    expect(p).toMatchObject({ status: "sent", sent_at: NOW.toISOString(), decided_at: null, lost_reason: null });
    expect(p.sent_snapshot).toBe(snap);
  });

  it("gia' inviato: si aggiorna la data (Da risentire riparte), lo stato resta", () => {
    const p = sendPatch("sent", snap, NOW);
    expect(p).toEqual({ sent_at: NOW.toISOString(), sent_snapshot: snap });
  });

  it("accettato o perso: stato e data d'invio non si toccano", () => {
    for (const s of ["accepted", "lost"] as const) {
      expect(sendPatch(s, snap, NOW)).toEqual({ sent_snapshot: snap });
    }
  });
});
