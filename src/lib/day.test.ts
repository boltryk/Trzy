import { describe, expect, it } from "vitest";

import { addDays, dayKey, isDueByTomorrow } from "./day";

describe("dayKey", () => {
  it("zimą (UTC+1): 3:59 w Warszawie to jeszcze poprzedni dzień, 4:00 już nowy", () => {
    expect(dayKey(new Date("2026-11-28T02:59:00Z"))).toBe("2026-11-27");
    expect(dayKey(new Date("2026-11-28T03:00:00Z"))).toBe("2026-11-28");
  });

  it("latem (UTC+2): granica 4:00 czasu lokalnego, nie UTC", () => {
    expect(dayKey(new Date("2026-07-15T01:59:00Z"))).toBe("2026-07-14");
    expect(dayKey(new Date("2026-07-15T02:00:00Z"))).toBe("2026-07-15");
  });

  it("noc zmiany czasu na letni (29.03.2026): 4:00 CEST to już niedziela", () => {
    expect(dayKey(new Date("2026-03-29T01:59:00Z"))).toBe("2026-03-28");
    expect(dayKey(new Date("2026-03-29T02:00:00Z"))).toBe("2026-03-29");
  });

  it("sylwester: 0:30 w nocy 1.01 to jeszcze 31.12, 4:00 to już nowy rok", () => {
    expect(dayKey(new Date("2026-12-31T23:30:00Z"))).toBe("2026-12-31");
    expect(dayKey(new Date("2027-01-01T03:00:00Z"))).toBe("2027-01-01");
  });
});

describe("addDays", () => {
  it("przechodzi przez koniec miesiąca i roku", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("isDueByTomorrow", () => {
  it("dziś i jutro tak, pojutrze nie; termin miniony też tak", () => {
    expect(isDueByTomorrow("2026-11-28", "2026-11-28")).toBe(true);
    expect(isDueByTomorrow("2026-11-29", "2026-11-28")).toBe(true);
    expect(isDueByTomorrow("2026-11-30", "2026-11-28")).toBe(false);
    expect(isDueByTomorrow("2026-11-20", "2026-11-28")).toBe(true);
  });
});
