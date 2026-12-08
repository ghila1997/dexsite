import { describe, expect, it } from "vitest";
import { addDays, dueGroup, dueLabel, groupByDue, quickDays, romeDay, shortDay, urgentCount } from "./due";

describe("romeDay", () => {
  it("usa l'ora italiana, non UTC", () => {
    // 23:30 UTC del 7 dicembre = 00:30 dell'8 a Roma
    expect(romeDay(new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
    expect(romeDay(new Date("2026-12-08T10:00:00Z"))).toBe("2026-12-08");
  });
  it("tiene conto dell'ora legale", () => {
    expect(romeDay(new Date("2026-07-14T22:30:00Z"))).toBe("2026-07-15");
  });
});

describe("addDays", () => {
  it("passa mesi e anni", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("dueGroup", () => {
  const today = "2026-12-08";
  it("divide per giorno", () => {
    expect(dueGroup(null, today)).toBe("none");
    expect(dueGroup("2026-12-07", today)).toBe("late");
    expect(dueGroup(today, today)).toBe("today");
    expect(dueGroup("2026-12-09", today)).toBe("tomorrow");
    expect(dueGroup("2026-12-20", today)).toBe("later");
  });
});

describe("groupByDue", () => {
  it("ordina per giorno e ora, senza ora in fondo, e salta i gruppi vuoti", () => {
    const today = "2026-12-08";
    const t = (id: string, dueDate: string | null, dueTime: string | null = null) => ({ id, dueDate, dueTime });
    const groups = groupByDue([t("a", null), t("b", today), t("c", today, "09:00:00"), t("d", "2026-12-01"), t("e", "2026-12-30")], today);
    expect(groups.map((g) => g.group)).toEqual(["late", "today", "later", "none"]);
    expect(groups[1].tasks.map((x) => x.id)).toEqual(["c", "b"]);
  });
});

describe("dueLabel", () => {
  const today = "2026-12-08";
  it("parla come una persona", () => {
    expect(dueLabel(null, null, today)).toBeNull();
    expect(dueLabel(today, "17:00:00", today)).toBe("oggi 17:00");
    expect(dueLabel("2026-12-09", null, today)).toBe("domani");
    expect(dueLabel("2026-12-07", null, today)).toBe("ieri");
    expect(dueLabel("2026-12-05", null, today)).toBe("3 giorni fa");
    expect(dueLabel("2026-12-14", "09:30", today)).toBe(`${shortDay("2026-12-14")} 09:30`);
  });
  it("il giorno breve e' in italiano", () => {
    expect(shortDay("2026-12-14")).toBe("lun 14 dic");
  });
});

describe("quickDays", () => {
  it("di martedi': oggi, domani, lunedi' prossimo", () => {
    expect(quickDays("2026-12-08")).toEqual([
      { day: "2026-12-08", label: "Oggi" },
      { day: "2026-12-09", label: "Domani" },
      { day: "2026-12-14", label: "Lunedì" },
    ]);
  });
  it("di domenica lunedi' e' gia' domani", () => {
    expect(quickDays("2026-12-13").map((d) => d.label)).toEqual(["Oggi", "Domani"]);
  });
  it("di lunedi' propone il lunedi' dopo", () => {
    expect(quickDays("2026-12-14")[2]).toEqual({ day: "2026-12-21", label: "Lunedì" });
  });
});

describe("urgentCount", () => {
  it("conta solo le aperte scadute o di oggi", () => {
    const today = "2026-12-08";
    expect(
      urgentCount(
        [
          { done: false, dueDate: "2026-12-07" },
          { done: false, dueDate: today },
          { done: true, dueDate: today },
          { done: false, dueDate: "2026-12-09" },
          { done: false, dueDate: null },
        ],
        today,
      ),
    ).toBe(2);
  });
});
