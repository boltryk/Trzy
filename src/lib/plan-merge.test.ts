import { describe, expect, it } from "vitest";

import { confirmLater, moveToLater, moveToToday, swapToday } from "./adjust-proposal";
import {
  dayRows,
  type DayItem,
  type DayProposal,
  doneInPlan,
  hasNew,
  mergeIntoPlan,
  type PlannedItem,
  planRequest,
  readPlanned,
  rejoinPlan,
  waitingForPlace,
} from "./plan-merge";

const DAY = "2026-12-26";

const planned = (id: string, status: PlannedItem["status"] = "active", over: Partial<PlannedItem> = {}) => ({
  id,
  title: `Plan ${id}`,
  next_action: "krok",
  is_hard: false,
  due_date: null,
  status,
  ...over,
});

const fresh = (title: string, bucket: DayItem["bucket"] = "today", over: Partial<DayItem> = {}): DayItem => ({
  title,
  next_action: "krok",
  source_text: title,
  bucket,
  is_hard: false,
  due_date: null,
  ...over,
});

const titles = (items: { title: string }[]) => items.map((item) => item.title);
const shown = (plan: PlannedItem[], proposal: DayProposal) =>
  dayRows(plan, proposal.today).map((row) => (row.done ? `✓ ${row.item.title}` : row.item.title));

describe("mergeIntoPlan (FR-021)", () => {
  it("nowa sprawa dołącza za tymi z planu", () => {
    const merged = mergeIntoPlan([planned("a")], { today: [fresh("Kawa")], later: [fresh("Książki", "later")] }, DAY);
    expect(titles(merged.today)).toEqual(["Plan a", "Kawa"]);
    expect(titles(merged.later)).toEqual(["Książki"]);
  });

  it("pełny plan: nowe czekają na początku „Później”, a plan się nie zmienia (reguła 1)", () => {
    const plan = [planned("a"), planned("b"), planned("c")];
    const merged = mergeIntoPlan(plan, { today: [fresh("Kawa")], later: [fresh("Książki", "later")] }, DAY);
    expect(titles(merged.today)).toEqual(["Plan a", "Plan b", "Plan c"]);
    expect(merged.later.map((item) => [item.title, item.bucket])).toEqual([
      ["Kawa", "later"],
      ["Książki", "later"],
    ]);
  });

  it("mówi, że coś czeka na miejsce, tylko gdy sprawa miała być na dziś", () => {
    const plan = [planned("a"), planned("b")];
    const next = (...today: DayItem[]) => ({ today, later: [fresh("Książki", "later")] });
    const waits = (proposal: DayProposal) => titles(waitingForPlace(mergeIntoPlan(plan, proposal, DAY)));
    expect(waits(next(fresh("Kawa")))).toEqual([]);
    expect(waits(next(fresh("Kawa"), fresh("Herbata")))).toEqual(["Herbata"]);
  });

  it("sprawa wpisana drugi raz jest tylko w planie, a zrobioną można wpisać od nowa", () => {
    const plan = [planned("a"), planned("b", "done")];
    const again = { today: [fresh(" plan A "), fresh("Plan b")], later: [] };
    expect(shown(plan, mergeIntoPlan(plan, again, DAY))).toEqual(["Plan a", "✓ Plan b", "Plan b"]);
    expect(hasNew(mergeIntoPlan(plan, { today: [fresh("Plan a")], later: [] }, DAY))).toBe(false);
    // Ten sam tytuł z inną datą to inna sprawa (jak w „Później”).
    const dated = { today: [fresh("Plan a", "today", { due_date: "2026-12-30" })], later: [] };
    expect(hasNew(mergeIntoPlan(plan, dated, DAY))).toBe(true);
  });

  it("jedno wolne miejsce dostaje termin na dziś, choć jest dalej na liście", () => {
    const urgent = fresh("Raport", "today", { is_hard: true, due_date: DAY });
    const merged = mergeIntoPlan([planned("a"), planned("b")], { today: [fresh("Kawa"), urgent], later: [] }, DAY);
    expect(titles(merged.today)).toEqual(["Plan a", "Plan b", "Raport"]);
    expect(titles(merged.later)).toEqual(["Kawa"]);
  });
});

describe("zrobione robią miejsce (decyzja autora 26.12)", () => {
  const plan = [planned("a"), planned("b", "done"), planned("c")];

  it("zostają na swoim miejscu, dopóki jest wolne", () => {
    const only = mergeIntoPlan(plan, { today: [], later: [] }, DAY);
    expect(shown(plan, only)).toEqual(["Plan a", "✓ Plan b", "Plan c"]);
    expect(doneInPlan(plan, only.today.length).leaving).toEqual([]);
  });

  it("schodzą, gdy nowa sprawa potrzebuje miejsca, i wracają po jej odłożeniu", () => {
    const merged = mergeIntoPlan(plan, { today: [fresh("Kawa")], later: [] }, DAY);
    expect(shown(plan, merged)).toEqual(["Plan a", "Plan c", "Kawa"]);
    expect(titles(doneInPlan(plan, merged.today.length).leaving)).toEqual(["Plan b"]);

    const back = moveToLater(merged, merged.today[2], false);
    expect(shown(plan, back)).toEqual(["Plan a", "✓ Plan b", "Plan c"]);
  });

  it("z dwóch zrobionych schodzi pierwsza, a druga stoi przed nową sprawą", () => {
    const done = [planned("a", "done"), planned("b", "done"), planned("c")];
    const merged = mergeIntoPlan(done, { today: [fresh("Kawa")], later: [] }, DAY);
    expect(shown(done, merged)).toEqual(["✓ Plan b", "Plan c", "Kawa"]);
  });

  it("nigdy nie ma więcej niż trzech wierszy", () => {
    const statuses = ["active", "done"] as const;
    for (let size = 0; size <= 3; size++) {
      for (let mask = 0; mask < 8; mask++) {
        const some = Array.from({ length: size }, (_, n) => planned(String(n), statuses[(mask >> n) & 1]));
        for (let added = 0; added <= 3; added++) {
          const next = { today: Array.from({ length: added }, (_, n) => fresh(`Nowa ${String(n)}`)), later: [] };
          const merged = mergeIntoPlan(some, next, DAY);
          const rows = dayRows(some, merged.today);
          expect(rows.length).toBeLessThanOrEqual(3);
          // Żadna sprawa do zrobienia nie ginie: jest na dziś albo w „Później”.
          const open = some.filter((item) => item.status === "active").length + added;
          expect(merged.today.length + merged.later.length).toBe(open);
        }
      }
    }
  });
});

describe("rejoinPlan: szkic i plan zmieniony gdzie indziej", () => {
  const plan = [planned("a"), planned("b"), planned("c")];

  it("ten sam plan: przeniesienia użytkownika zostają", () => {
    const merged = mergeIntoPlan(plan, { today: [fresh("Kawa")], later: [] }, DAY);
    const swapped = swapToday(merged, merged.today[1], merged.later[0], false);
    expect(rejoinPlan(swapped, plan, DAY)).toBe(swapped);
  });

  it("inny plan: łączymy od nowa same nowe sprawy", () => {
    const merged = mergeIntoPlan(plan, { today: [fresh("Kawa")], later: [fresh("Książki", "later")] }, DAY);
    const swapped = swapToday(merged, merged.today[1], merged.later[0], false);
    const smaller = [planned("a"), planned("c", "done")];
    const again = rejoinPlan(swapped, smaller, DAY);
    expect(shown(smaller, again)).toEqual(["Plan a", "✓ Plan c", "Kawa"]);
    expect(titles(again.later)).toEqual(["Książki"]);
  });

  it("propozycja bez planu dołącza do planu, który doszedł, a po wyczyszczeniu planu zostaje sama", () => {
    const alone = { today: [fresh("Kawa")], later: [] };
    expect(rejoinPlan(alone, [], DAY)).toBe(alone);
    const joined = rejoinPlan(alone, [planned("a")], DAY);
    expect(titles(joined.today)).toEqual(["Plan a", "Kawa"]);
    expect(titles(rejoinPlan(joined, [], DAY).today)).toEqual(["Kawa"]);
  });

  it("czekała tylko z braku miejsca: wchodzi, gdy miejsce się zwolni", () => {
    const merged = mergeIntoPlan(plan, { today: [fresh("Kawa")], later: [fresh("Książki", "later")] }, DAY);
    const ticked = [planned("a", "done"), planned("b"), planned("c")];
    const again = rejoinPlan(merged, ticked, DAY);
    expect(shown(ticked, again)).toEqual(["Plan b", "Plan c", "Kawa"]);
    expect(titles(again.later)).toEqual(["Książki"]);
    expect(planRequest(ticked, again).items).toEqual([fresh("Kawa"), fresh("Książki", "later")]);
  });

  it("karta otwarta od wczoraj: plan jest pusty, więc nowe sprawy są na dziś", () => {
    const merged = mergeIntoPlan(plan, { today: [fresh("Kawa"), fresh("Herbata")], later: [] }, DAY);
    expect(titles(merged.today)).toEqual(["Plan a", "Plan b", "Plan c"]);
    const again = rejoinPlan(merged, [], DAY);
    expect(titles(again.today)).toEqual(["Kawa", "Herbata"]);
    expect(again.later).toEqual([]);
  });

  it("nową odłożoną ręcznie zostawia w „Później”", () => {
    const merged = mergeIntoPlan([planned("a")], { today: [fresh("Kawa")], later: [] }, DAY);
    const put = moveToLater(merged, merged.today[1], false);
    expect(titles(rejoinPlan(put, [], DAY).later)).toEqual(["Kawa"]);
  });

  it("czekająca, którą użytkownik odłożył mimo terminu, już nie wraca sama", () => {
    const urgent = fresh("Raport", "today", { is_hard: true, due_date: DAY });
    const merged = mergeIntoPlan(plan, { today: [urgent], later: [] }, DAY);
    expect(titles(waitingForPlace(merged))).toEqual(["Raport"]);
    const put = confirmLater(merged, merged.later[0]);
    expect(waitingForPlace(put)).toEqual([]);
    const again = rejoinPlan(put, [planned("a"), planned("b"), planned("c", "done")], DAY);
    expect(titles(again.today)).toEqual(["Plan a", "Plan b"]);
    expect(titles(again.later)).toEqual(["Raport"]);
  });

  it("nic nie czeka, gdy jest wolne miejsce, a wzięta na dziś i znów odłożona nie wraca sama", () => {
    const merged = mergeIntoPlan(plan, { today: [fresh("Kawa")], later: [] }, DAY);
    const room = moveToLater(merged, merged.today[2], false);
    expect(waitingForPlace(room)).toEqual([]);
    const taken = moveToToday(room, room.later[1]);
    expect(titles(taken.today)).toEqual(["Plan a", "Plan b", "Kawa"]);
    expect(taken.today[2]).not.toHaveProperty("waiting");
  });

  it("sprawa z planu odłożona ręcznie nie wraca sama, gdy odhaczono inną", () => {
    const urgent = [planned("a", "active", { is_hard: true, due_date: DAY }), planned("b"), planned("c")];
    const merged = mergeIntoPlan(urgent, { today: [fresh("Kawa")], later: [] }, DAY);
    const swapped = swapToday(merged, merged.today[0], merged.later[0], true);
    const ticked = [urgent[0], planned("b", "done"), urgent[2]];
    const again = rejoinPlan(swapped, ticked, DAY);
    expect(shown(ticked, again)).toEqual(["✓ Plan b", "Plan c", "Kawa"]);
    expect(again.later.map((item) => [item.plan_id, item.bucket, item.later_confirmed])).toEqual([
      ["a", "later", true],
    ]);
    expect(planRequest(ticked, again).plan.confirmed).toEqual(["a"]);
  });

  it("podrobiony szkic z czterema sprawami na dziś wraca do limitu", () => {
    const four = { today: ["A", "B", "C", "D"].map((title) => fresh(title)), later: [] };
    expect(rejoinPlan(four, [], DAY).today).toHaveLength(3);
  });
});

describe("planRequest: co wysyła „Biorę to”", () => {
  const plan = [planned("a"), planned("b", "done"), planned("c", "active", { is_hard: true, due_date: DAY })];

  it("nowe sprawy osobno, a z planu tylko id i miejsca", () => {
    const merged = mergeIntoPlan(plan.slice(0, 2), { today: [fresh("Kawa")], later: [] }, DAY);
    expect(planRequest(plan.slice(0, 2), merged)).toEqual({
      items: [fresh("Kawa")],
      plan: {
        seen: ["a", "b"],
        done: ["b"],
        keep: [
          { id: "a", position: 0 },
          { id: "b", position: 1 },
        ],
        confirmed: [],
      },
    });
  });

  it("odłożony termin niesie potwierdzenie, a nowa sprawa zajmuje jego miejsce", () => {
    const merged = mergeIntoPlan(plan, { today: [], later: [fresh("Kawa", "later")] }, DAY);
    const swapped = swapToday(merged, merged.today[1], merged.later[0], true);
    const { items, plan: change } = planRequest(plan, swapped);
    expect(titles(items)).toEqual(["Kawa"]);
    expect(change.confirmed).toEqual(["c"]);
    expect(change.seen).toEqual(["a", "b", "c"]);
    expect(change.keep.map((item) => item.id)).toEqual(["a", "b"]);
  });
});

describe("readPlanned", () => {
  it("przyjmuje plan z odpowiedzi, a zły kształt odrzuca w całości", () => {
    const plan = [planned("a"), planned("b", "done")];
    expect(readPlanned(plan)).toEqual(plan);
    expect(readPlanned([])).toEqual([]);
    expect(readPlanned([planned("a"), { id: 1 }])).toBeNull();
    expect(readPlanned([{ ...planned("a"), status: "archived" }])).toBeNull();
    expect(readPlanned(undefined)).toBeNull();
  });
});
