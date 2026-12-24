import { describe, expect, it } from "vitest";

import { freshLaterFilter, isFreshLater, laterCutoff } from "./later";

const DAY = "2026-12-24";
const row = (day_key: string, due_date: string | null = null, is_hard = false) => ({ day_key, due_date, is_hard });

describe("isFreshLater", () => {
  it("14 dni jeszcze widać, 15 już nie", () => {
    expect(laterCutoff(DAY)).toBe("2026-12-10");
    expect(isFreshLater(row("2026-12-10"), DAY)).toBe(true);
    expect(isFreshLater(row("2026-12-09"), DAY)).toBe(false);
  });

  it("stara sprawa z datą dziś lub później nie znika", () => {
    expect(isFreshLater(row("2026-11-01", DAY), DAY)).toBe(true);
    expect(isFreshLater(row("2026-11-01", "2027-01-15"), DAY)).toBe(true);
  });

  it("miniony twardy termin nie znika (reguła 7), miniona zwykła data znika z wiekiem", () => {
    expect(isFreshLater(row("2026-11-01", "2026-11-05", true), DAY)).toBe(true);
    expect(isFreshLater(row("2026-11-01", "2026-11-05", false), DAY)).toBe(false);
  });

  it("filtr dla bazy ma te same trzy warunki", () => {
    expect(freshLaterFilter(DAY)).toBe(
      "day_key.gte.2026-12-10,due_date.gte.2026-12-24,and(is_hard.eq.true,due_date.not.is.null)",
    );
  });
});
