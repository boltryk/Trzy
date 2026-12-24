import { describe, expect, it } from "vitest";

import {
  confirmLater,
  isTodayFull,
  isUrgent,
  moveToLater,
  moveToToday,
  swapToday,
  unconfirmedDeadline,
} from "./adjust-proposal";
import { MAX_MANUAL } from "./fragments";
import { MAX_TODAY, type PlanDraftItem, validatePlan, validateProposal } from "./proposal";

const DAY = "2026-12-24";

const item = (title: string, bucket: "today" | "later", over: Partial<PlanDraftItem> = {}): PlanDraftItem => ({
  title,
  next_action: "Zacznij.",
  source_text: title,
  bucket,
  is_hard: false,
  due_date: null,
  ...over,
});
const due = (title: string, bucket: "today" | "later", date = DAY) =>
  item(title, bucket, { is_hard: true, due_date: date });
const titles = (items: PlanDraftItem[]) => items.map((i) => i.title);

const [a, b, c] = ["Sprawa A", "Sprawa B", "Sprawa C"].map((t) => item(t, "today"));
const [x, y] = ["Sprawa X", "Sprawa Y"].map((t) => item(t, "later"));
const full = { today: [a, b, c], later: [x, y] };

describe("przenoszenie (FR-007)", () => {
  it("do „Później”: sprawa jest tam pierwsza i ma nowy koszyk", () => {
    const next = moveToLater(full, b, false);
    expect(titles(next.today)).toEqual(["Sprawa A", "Sprawa C"]);
    expect(titles(next.later)).toEqual(["Sprawa B", "Sprawa X", "Sprawa Y"]);
    expect(next.later[0].bucket).toBe("later");
    expect(next.later[0].later_confirmed).toBeUndefined();
  });

  it("na dziś: na koniec listy", () => {
    const next = moveToToday({ today: [a], later: [x, y] }, y);
    expect(titles(next.today)).toEqual(["Sprawa A", "Sprawa Y"]);
    expect(titles(next.later)).toEqual(["Sprawa X"]);
    expect(next.today[1].bucket).toBe("today");
  });

  it("czwarta sprawa nie wchodzi na dziś (reguła 1)", () => {
    expect(MAX_MANUAL).toBe(MAX_TODAY);
    expect(isTodayFull(full)).toBe(true);
    expect(moveToToday(full, x)).toBe(full);
  });

  it("zamiana: nowa sprawa zajmuje miejsce odłożonej, dalej są trzy", () => {
    const next = swapToday(full, b, x, false);
    expect(titles(next.today)).toEqual(["Sprawa A", "Sprawa X", "Sprawa C"]);
    expect(titles(next.later)).toEqual(["Sprawa B", "Sprawa Y"]);
  });

  it("sprawa spoza listy niczego nie zmienia", () => {
    expect(moveToLater(full, x, false)).toBe(full);
    expect(swapToday(full, x, y, false)).toBe(full);
  });
});

describe("twardy termin (FR-008, reguła 7)", () => {
  it("pilny: na dziś i miniony; nie jutro i nie data bez twardego terminu", () => {
    expect(isUrgent(due("T", "today"), DAY)).toBe(true);
    expect(isUrgent(due("T", "today", "2026-12-20"), DAY)).toBe(true);
    expect(isUrgent(due("T", "today", "2026-12-25"), DAY)).toBe(false);
    expect(isUrgent(item("T", "today", { due_date: DAY }), DAY)).toBe(false);
  });

  it("odłożony bez potwierdzenia jest wykryty, z potwierdzeniem nie", () => {
    const t = due("Termin", "today");
    const start = { today: [a, t], later: [x] };
    expect(unconfirmedDeadline(start, DAY)).toBeNull();
    const unconfirmed = moveToLater(start, t, false);
    const found = unconfirmedDeadline(unconfirmed, DAY);
    expect(found?.title).toBe("Termin");
    expect(unconfirmedDeadline(moveToLater(start, t, true), DAY)).toBeNull();
    expect(found && unconfirmedDeadline(confirmLater(unconfirmed, found), DAY)).toBeNull();
  });

  it("powrót na dziś kasuje potwierdzenie", () => {
    const t = due("Termin", "today");
    const moved = moveToLater({ today: [t], later: [] }, t, true);
    expect(moveToToday(moved, moved.later[0]).today[0].later_confirmed).toBeUndefined();
  });

  it("nadmiar pilnych terminów nie wymaga pytania, dopóki „Dzisiaj” wypełniają same pilne", () => {
    const [t1, t2, t3] = ["T1", "T2", "T3"].map((t) => due(t, "today"));
    const extra = due("T4", "later");
    const start = { today: [t1, t2, t3], later: [extra, x] };
    expect(unconfirmedDeadline(start, DAY)).toBeNull();
    // Zamiana pilnego na zwykłą sprawę: T4 mógłby teraz wejść, więc o niego też trzeba zapytać.
    expect(unconfirmedDeadline(swapToday(start, t1, x, true), DAY)?.title).toBe("T4");
  });
});

describe("validatePlan: podział ustala człowiek, serwer pilnuje reguł", () => {
  const DUMP = "Sprawa A, Sprawa B, Sprawa C, Sprawa X, Sprawa Y, Termin";
  const check = (items: unknown[]) => validatePlan({ items }, DUMP, DAY);

  it("zachowuje podział i kolejność użytkownika", () => {
    const plan = check([c, a, y, x]);
    expect(plan.ok && [titles(plan.today), titles(plan.later)]).toEqual([
      ["Sprawa C", "Sprawa A"],
      ["Sprawa Y", "Sprawa X"],
    ]);
  });

  it("cztery na dziś → odmowa, bez cichego obcinania", () => {
    expect(check([a, b, c, item("Sprawa X", "today")])).toEqual({ ok: false, reason: "limit" });
  });

  it("odłożony termin → odmowa bez potwierdzenia, zgoda z potwierdzeniem", () => {
    const t = due("Termin", "later");
    expect(check([a, t])).toEqual({ ok: false, reason: "deadline" });
    const plan = check([a, { ...t, later_confirmed: true }]);
    expect(plan.ok && titles(plan.later)).toEqual(["Termin"]);
  });

  it("model nie może potwierdzić za człowieka: pole znika z propozycji", () => {
    const proposal = validateProposal(
      { items: [{ ...due("Termin", "later", "2026-12-25"), later_confirmed: true }] },
      DUMP,
      DAY,
    );
    expect(proposal.later).toHaveLength(1);
    expect(proposal.later[0]).not.toHaveProperty("later_confirmed");
  });
});
