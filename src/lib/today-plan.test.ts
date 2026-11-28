import { describe, expect, it } from "vitest";

import { latestPlan, type TodayItem } from "./today-plan";

const row = (dump: string, position: number, created: string): TodayItem => ({
  id: `${dump}-${String(position)}`,
  dump_id: dump,
  title: `${dump} ${String(position)}`,
  next_action: "krok",
  is_hard: false,
  due_date: null,
  position,
  created_at: created,
});

describe("latestPlan", () => {
  it("zwraca pustą listę bez planu", () => {
    expect(latestPlan([])).toEqual([]);
  });

  it("po dwóch planach jednego dnia pokazuje tylko najnowszy (reguła 1)", () => {
    const rows = [
      row("drugi", 2, "2026-11-28T12:00:00Z"),
      row("drugi", 0, "2026-11-28T12:00:00Z"),
      row("drugi", 1, "2026-11-28T12:00:00Z"),
      row("pierwszy", 0, "2026-11-28T08:00:00Z"),
      row("pierwszy", 1, "2026-11-28T08:00:00Z"),
      row("pierwszy", 2, "2026-11-28T08:00:00Z"),
    ];
    expect(latestPlan(rows).map((r) => r.id)).toEqual(["drugi-0", "drugi-1", "drugi-2"]);
  });

  it("nigdy nie zwraca więcej niż 3 pozycji", () => {
    const rows = [0, 1, 2, 3].map((p) => row("jeden", p, "2026-11-28T08:00:00Z"));
    expect(latestPlan(rows)).toHaveLength(3);
  });
});
