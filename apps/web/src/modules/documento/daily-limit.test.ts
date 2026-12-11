import { describe, expect, it } from "vitest";
import { dailyVoiceLimit, DEFAULT_DAILY_VOICE_LIMIT, limitNote, overLimit, romeDayStart } from "./daily-limit";

describe("limite di vocali al giorno", () => {
  it("il giorno e' quello italiano: d'inverno parte alle 23 UTC del giorno prima", () => {
    expect(romeDayStart(new Date("2026-12-11T10:00:00Z"))).toBe("2026-12-10T23:00:00.000Z");
    // Alle 00:30 italiane e' gia' il giorno dopo.
    expect(romeDayStart(new Date("2026-12-11T23:30:00Z"))).toBe("2026-12-11T23:00:00.000Z");
  });

  it("d'estate parte alle 22 UTC", () => {
    expect(romeDayStart(new Date("2026-07-01T12:00:00Z"))).toBe("2026-06-30T22:00:00.000Z");
  });

  it("si blocca quando gli altri vocali di oggi sono gia' al limite (il vocale riprovato non conta due volte)", () => {
    expect(overLimit(39, 40)).toBe(false);
    expect(overLimit(40, 40)).toBe(true);
  });

  it("40 di base; si cambia con VOICE_DAILY_LIMIT, valori strani ignorati", () => {
    expect(dailyVoiceLimit({})).toBe(DEFAULT_DAILY_VOICE_LIMIT);
    expect(DEFAULT_DAILY_VOICE_LIMIT).toBe(40);
    expect(dailyVoiceLimit({ VOICE_DAILY_LIMIT: "2" })).toBe(2);
    expect(dailyVoiceLimit({ VOICE_DAILY_LIMIT: "0" })).toBe(40);
    expect(dailyVoiceLimit({ VOICE_DAILY_LIMIT: "tanti" })).toBe(40);
  });

  it("il messaggio dice il numero e che il vocale e' salvato", () => {
    expect(limitNote(40)).toBe("Hai fatto 40 vocali oggi: da domani riparte. Il vocale è salvato, tocca Riprova.");
  });
});
