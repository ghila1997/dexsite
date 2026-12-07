import { describe, expect, it } from "vitest";
import { FOLLOW_UP_DAYS, calendarDaysAgo, dayGroup, daysSince, needsFollowUp, relativeDay, statusPatch, toLostReason, toStatus } from "./status";

const now = new Date("2026-12-10T12:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();

describe("stato del preventivo", () => {
  it("valori sconosciuti tornano a 'da preparare' o a nessun motivo", () => {
    expect(toStatus("boh")).toBe("draft");
    expect(toStatus(null)).toBe("draft");
    expect(toStatus("sent")).toBe("sent");
    expect(toLostReason("price")).toBe("price");
    expect(toLostReason("x")).toBeNull();
  });

  it("il follow-up scatta solo per gli inviati senza risposta da almeno 7 giorni", () => {
    expect(needsFollowUp("sent", ago(FOLLOW_UP_DAYS), now)).toBe(true);
    expect(needsFollowUp("sent", ago(FOLLOW_UP_DAYS - 1), now)).toBe(false);
    expect(needsFollowUp("accepted", ago(30), now)).toBe(false);
    expect(needsFollowUp("lost", ago(30), now)).toBe(false);
    expect(needsFollowUp("draft", null, now)).toBe(false);
    expect(needsFollowUp("sent", null, now)).toBe(false);
  });

  it("date mancanti, rotte o future non danno giorni negativi", () => {
    expect(daysSince(null, now)).toBe(0);
    expect(daysSince("non una data", now)).toBe(0);
    expect(daysSince(ago(-3), now)).toBe(0);
    expect(daysSince(ago(9), now)).toBe(9);
  });

  it("passando di stato date e motivo restano coerenti", () => {
    expect(statusPatch("sent", null, now)).toMatchObject({ status: "sent", sent_at: now.toISOString(), decided_at: null, lost_reason: null });
    expect(statusPatch("accepted", null, now)).toMatchObject({ status: "accepted", decided_at: now.toISOString(), lost_reason: null });
    expect(statusPatch("lost", "price", now)).toMatchObject({ status: "lost", decided_at: now.toISOString(), lost_reason: "price" });
    expect(statusPatch("draft", "price", now)).toMatchObject({ status: "draft", sent_at: null, decided_at: null, lost_reason: null });
  });

  it("il motivo non si salva se il preventivo non e' perso", () => {
    expect(statusPatch("sent", "price", now).lost_reason).toBeNull();
    expect(statusPatch("accepted", "price", now).lost_reason).toBeNull();
  });

  it("data a parole", () => {
    expect(relativeDay(ago(0), now)).toBe("oggi");
    expect(relativeDay(ago(1), now)).toBe("ieri");
    expect(relativeDay(ago(20), now)).toMatch(/nov/);
  });

  it("giorni di calendario a Roma, non 24 ore: a mezzanotte cambia il giorno", () => {
    // 23:30 e 00:30 ora di Roma (UTC+1 in inverno): un'ora di distanza, ma ieri e oggi.
    const late = "2026-12-09T22:30:00Z";
    const justAfter = new Date("2026-12-09T23:30:00Z");
    expect(calendarDaysAgo(late, justAfter)).toBe(1);
    expect(relativeDay(late, justAfter)).toBe("ieri");
    // 00:10 e 23:50 dello stesso giorno: quasi 24 ore, ma oggi.
    expect(calendarDaysAgo("2026-12-09T23:10:00Z", new Date("2026-12-10T22:50:00Z"))).toBe(0);
    expect(calendarDaysAgo("non una data", now)).toBe(0);
  });

  it("gruppi della Home: oggi, ultimi 7 giorni, prima", () => {
    expect(dayGroup(ago(0), now)).toBe("today");
    expect(dayGroup(ago(1), now)).toBe("week");
    expect(dayGroup(ago(6), now)).toBe("week");
    expect(dayGroup(ago(7), now)).toBe("earlier");
    expect(dayGroup(ago(-1), now)).toBe("today"); // orologio avanti: mai nel futuro
  });
});
