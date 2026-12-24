import { describe, expect, it } from "vitest";

import type { SupabaseClient } from "@supabase/supabase-js";

import { freshLaterFilter, isFreshLater } from "./later";
import {
  continuationFrom,
  dayView,
  dueFromLater,
  isLater,
  laterFrom,
  latestPlan,
  loadDay,
  planOrder,
  type DayRow,
} from "./today-plan";

const DAY = "2026-11-29";
const YESTERDAY = "2026-11-28";

const row = (
  dump: string,
  position: number,
  created: string,
  bucket: DayRow["bucket"] = "today",
  status = "active",
  over: Partial<DayRow> = {},
): DayRow => ({
  id: `${dump}-${String(position)}`,
  dump_id: dump,
  title: `${dump} ${String(position)}`,
  next_action: "krok",
  is_hard: false,
  due_date: null,
  position,
  created_at: created,
  bucket,
  status,
  day_key: DAY,
  planned_at: created,
  ...over,
});

const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe("planOrder", () => {
  it("sortuje planned_at desc, potem created_at desc, potem dump_id asc", () => {
    const rows = [
      row("b", 0, "2026-11-29T08:00:00Z"),
      row("a", 0, "2026-11-29T08:00:00Z"),
      row("c", 0, "2026-11-29T09:00:00Z", "today", "active", { planned_at: "2026-11-29T07:00:00Z" }),
      row("d", 0, "2026-11-29T06:00:00Z", "today", "active", { planned_at: "2026-11-29T10:00:00Z" }),
    ];
    expect(ids([...rows].sort(planOrder))).toEqual(["d-0", "a-0", "b-0", "c-0"]);
  });

  // F3 z przeglądu implementacji: PostgREST obcina zera ułamka sekundy, a localeCompare stawia „.” przed „+”.
  // Kolejność ma być czasowa, jak `order by planned_at desc` w take_for_today.
  it("porównuje znaczniki czasu jako czas, także z ułamkiem sekundy i bez niego", () => {
    const rows = [
      row("whole", 0, "2026-12-04T11:00:00+00:00", "today", "active", { planned_at: "2026-12-04T12:00:00+00:00" }),
      row("frac", 0, "2026-12-04T11:00:00+00:00", "today", "active", { planned_at: "2026-12-04T12:00:00.5+00:00" }),
    ];
    expect(ids([...rows].sort(planOrder))).toEqual(["frac-0", "whole-0"]);
  });
});

describe("latestPlan", () => {
  it("zwraca pustą listę bez planu", () => {
    expect(latestPlan([], DAY)).toEqual([]);
  });

  it("po dwóch planach jednego dnia pokazuje tylko najnowszy (reguła 1)", () => {
    const rows = [
      row("drugi", 2, "2026-11-29T12:00:00Z"),
      row("drugi", 0, "2026-11-29T12:00:00Z"),
      row("drugi", 1, "2026-11-29T12:00:00Z"),
      row("pierwszy", 0, "2026-11-29T08:00:00Z"),
      row("pierwszy", 1, "2026-11-29T08:00:00Z"),
      row("pierwszy", 2, "2026-11-29T08:00:00Z"),
    ];
    expect(ids(latestPlan(rows, DAY))).toEqual(["drugi-0", "drugi-1", "drugi-2"]);
  });

  it("nigdy nie zwraca więcej niż 3 pozycji", () => {
    const rows = [0, 1, 2, 3].map((p) => row("jeden", p, "2026-11-29T08:00:00Z"));
    expect(ids(latestPlan(rows, DAY))).toEqual(["jeden-0", "jeden-1", "jeden-2"]);
  });

  it("najnowszy plan bez pozycji na dziś daje puste „Dzisiaj”, nie wskrzesza starszego (F1)", () => {
    const rows = [
      row("wieczorny", 0, "2026-11-29T18:00:00Z", "later"),
      row("wieczorny", 1, "2026-11-29T18:00:00Z", "later"),
      row("poranny", 0, "2026-11-29T08:00:00Z"),
      row("poranny", 1, "2026-11-29T08:00:00Z"),
    ];
    // Strażnik: bez wieczornego planu poranny jest planem dnia.
    expect(ids(latestPlan(rows.slice(2), DAY))).toEqual(["poranny-0", "poranny-1"]);
    expect(latestPlan(rows, DAY)).toEqual([]);
  });

  it("pomija wiersze z innego dnia", () => {
    const rows = [
      row("dzis", 0, "2026-11-29T08:00:00Z"),
      row("wczoraj", 0, "2026-11-28T20:00:00Z", "today", "active", { day_key: YESTERDAY }),
    ];
    expect(ids(latestPlan(rows, DAY))).toEqual(["dzis-0"]);
    expect(latestPlan(rows.slice(1), DAY)).toEqual([]);
  });

  it("zwraca zrobione pozycje planu razem z ich statusem", () => {
    const rows = [row("jeden", 0, "2026-11-29T08:00:00Z"), row("jeden", 1, "2026-11-29T08:00:00Z", "today", "done")];
    expect(latestPlan(rows, DAY).map((r) => [r.id, r.status])).toEqual([
      ["jeden-0", "active"],
      ["jeden-1", "done"],
    ]);
  });

  it("pomija pozycje „Później”, odrzucone i zarchiwizowane z najnowszego planu", () => {
    const rows = [
      row("jeden", 0, "2026-11-29T08:00:00Z"),
      row("jeden", 1, "2026-11-29T08:00:00Z", "today", "dismissed"),
      row("jeden", 2, "2026-11-29T08:00:00Z", "today", "archived"),
      row("jeden", 3, "2026-11-29T08:00:00Z", "later"),
    ];
    // Strażnik: ta sama funkcja widzi aktywną pozycję z tego planu.
    expect(ids(latestPlan(rows, DAY))).toEqual(["jeden-0"]);
  });

  it("limit 3 liczy też zrobione", () => {
    const rows = [
      row("jeden", 0, "2026-11-29T08:00:00Z", "today", "done"),
      row("jeden", 1, "2026-11-29T08:00:00Z", "today", "done"),
      row("jeden", 2, "2026-11-29T08:00:00Z"),
      row("jeden", 3, "2026-11-29T08:00:00Z"),
    ];
    expect(latestPlan(rows, DAY).map((r) => [r.id, r.status])).toEqual([
      ["jeden-0", "done"],
      ["jeden-1", "done"],
      ["jeden-2", "active"],
    ]);
  });

  it("zwraca pozycje bez pól bucket, day_key i planned_at, ze statusem", () => {
    const [item] = latestPlan([row("jeden", 0, "2026-11-29T08:00:00Z")], DAY);
    expect(item.status).toBe("active");
    expect(Object.keys(item)).not.toContain("bucket");
    expect(Object.keys(item)).not.toContain("day_key");
    expect(Object.keys(item)).not.toContain("planned_at");
  });
});

describe("isLater", () => {
  const plan = new Set(["w-planie"]);
  it("„Później” = aktywna z koszyka later albo „today” spoza planu dnia", () => {
    const base = row("x", 0, "2026-11-29T08:00:00Z");
    expect(isLater({ ...base, id: "w-planie" }, plan)).toBe(false);
    expect(isLater({ ...base, id: "poza" }, plan)).toBe(true);
    expect(isLater({ ...base, id: "pozniej", bucket: "later" }, plan)).toBe(true);
    expect(isLater({ ...base, id: "zrobiona", status: "done" }, plan)).toBe(false);
    expect(isLater({ ...base, id: "odrzucona", bucket: "later", status: "dismissed" }, plan)).toBe(false);
  });
});

describe("dueFromLater (reguła 7: termin na dziś z „Później”)", () => {
  const due = (id: string, dueDate: string | null, over: Partial<DayRow> = {}): DayRow => ({
    ...row(id, 0, "2026-11-28T20:00:00Z", "later"),
    id,
    title: `Termin ${id}`,
    is_hard: true,
    due_date: dueDate,
    ...over,
  });

  it("pokazuje termin na dziś i miniony, najwcześniejszy pierwszy; jutro i bez terminu nie", () => {
    const rows = [due("dzis", DAY), due("jutro", "2026-11-30"), due("minal", "2026-11-27"), due("brak", null)];
    expect(ids(dueFromLater(rows, DAY, []))).toEqual(["minal", "dzis"]);
  });

  it("zwraca terminy ze statusem active, bez pola bucket", () => {
    const [item] = dueFromLater([due("dzis", DAY)], DAY, []);
    expect(item.status).toBe("active");
    expect(Object.keys(item)).not.toContain("bucket");
  });

  it("pomija pozycje z planu dnia, zrobione i bez is_hard", () => {
    const planned = due("a", DAY, { bucket: "today" });
    const plan = [{ ...planned, title: "Inny tytuł", status: "active" as const }];
    const rows = [due("ok", DAY), planned, due("b", DAY, { status: "done" }), due("c", DAY, { is_hard: false })];
    // Strażnik: aktywny termin z „Później” przechodzi, reszta odpada.
    expect(ids(dueFromLater(rows, DAY, plan))).toEqual(["ok"]);
  });

  it("pozycja „today” spoza planu dnia jest w terminach (isLater)", () => {
    expect(ids(dueFromLater([due("stary", DAY, { bucket: "today" })], DAY, []))).toEqual(["stary"]);
  });

  it("nie dubluje tej samej sprawy z planu dnia ani z dwóch zrzutów", () => {
    const plan = [{ ...due("p", DAY), title: "Oddać raport", status: "active" as const }];
    const rows = [
      due("x", DAY, { title: "Oddać raport" }),
      due("y", DAY, { title: "Zapłacić za prąd" }),
      due("z", DAY, { title: "zapłacić za prąd " }),
    ];
    expect(ids(dueFromLater(rows, DAY, plan))).toEqual(["y"]);
  });
});

describe("dayView (nowy dzień o 4:00, S-05)", () => {
  const yesterday = (dump: string, position: number, status = "active", over: Partial<DayRow> = {}) =>
    row(dump, position, "2026-11-28T09:00:00Z", "today", status, { day_key: YESTERDAY, ...over });

  it("plan z wczoraj: dziś pusty, niezrobione w kontynuacji, zrobione nie", () => {
    const rows = [yesterday("wczoraj", 0), yesterday("wczoraj", 1, "done"), yesterday("wczoraj", 2)];
    const view = dayView(rows, DAY);
    expect(view.plan).toEqual([]);
    expect(view.due).toEqual([]);
    expect(ids(view.continuation)).toEqual(["wczoraj-0", "wczoraj-2"]);
  });

  it("kontynuacja bierze tylko najnowszy plan sprzed dnia", () => {
    const rows = [
      row("przedwczoraj", 0, "2026-11-27T09:00:00Z", "today", "active", { day_key: "2026-11-27" }),
      yesterday("rano", 0, "active", { planned_at: "2026-11-28T08:00:00Z" }),
      yesterday("wieczor", 0, "active", { planned_at: "2026-11-28T19:00:00Z" }),
    ];
    expect(ids(dayView(rows, DAY).continuation)).toEqual(["wieczor-0"]);
  });

  it("dwa plany dziś: starszy aktywny „today” jest w „Później”, a jego is_hard ≤ dziś w terminach (F2)", () => {
    const older = [
      row("poranny", 0, "2026-11-29T08:00:00Z", "today", "active", { is_hard: true, due_date: DAY }),
      row("poranny", 1, "2026-11-29T08:00:00Z"),
      row("poranny", 2, "2026-11-29T08:00:00Z", "today", "done", { is_hard: true, due_date: DAY }),
    ];
    const newer = [row("popoludniowy", 0, "2026-11-29T14:00:00Z"), row("popoludniowy", 1, "2026-11-29T14:00:00Z")];
    const view = dayView([...older, ...newer], DAY);
    const planIds = new Set(ids(view.plan));
    expect(ids(view.plan)).toEqual(["popoludniowy-0", "popoludniowy-1"]);
    expect(isLater(older[0], planIds)).toBe(true);
    expect(isLater(older[1], planIds)).toBe(true);
    expect(isLater(newer[0], planIds)).toBe(false);
    expect(ids(view.due)).toEqual(["poranny-0"]);
    expect(view.continuation).toEqual([]);
  });

  it("is_hard z wczoraj z terminem ≤ dziś jest w terminach, nie w kontynuacji", () => {
    const rows = [
      yesterday("wczoraj", 0, "active", { is_hard: true, due_date: DAY }),
      yesterday("wczoraj", 1, "active", { is_hard: true, due_date: YESTERDAY }),
      yesterday("wczoraj", 2),
    ];
    const view = dayView(rows, DAY);
    expect(ids(view.due)).toEqual(["wczoraj-1", "wczoraj-0"]);
    expect(ids(view.continuation)).toEqual(["wczoraj-2"]);
  });

  it("zrobione (z wczoraj, ze starszego planu dnia, z „Później”) nie wracają ani do terminów, ani do kontynuacji", () => {
    const hard = { is_hard: true, due_date: DAY };
    const rows = [
      yesterday("wczoraj", 0, "done", hard),
      yesterday("wczoraj", 1, "done"),
      row("poranny", 0, "2026-11-29T08:00:00Z", "today", "done", hard),
      row("poranny", 1, "2026-11-29T08:00:00Z", "later", "done", hard),
      row("popoludniowy", 0, "2026-11-29T14:00:00Z"),
    ];
    const view = dayView(rows, DAY);
    expect(ids(view.plan)).toEqual(["popoludniowy-0"]);
    expect(view.due).toEqual([]);
    expect(view.continuation).toEqual([]);
    // Strażnik: te same wiersze jako aktywne trafiają do terminów i kontynuacji.
    const active = dayView(
      rows.map((r) => ({ ...r, status: r.dump_id === "popoludniowy" ? r.status : "active" })),
      DAY,
    );
    expect(ids(active.due)).toEqual(["wczoraj-0", "poranny-0", "poranny-1"]);
    expect(ids(active.continuation)).toEqual(["wczoraj-1"]);
  });

  it("najnowszy plan dnia bez pozycji „today” daje pusty plan (F1)", () => {
    const rows = [
      row("poranny", 0, "2026-11-29T08:00:00Z"),
      row("wieczorny", 0, "2026-11-29T18:00:00Z", "later"),
      yesterday("wczoraj", 0),
    ];
    const view = dayView(rows, DAY);
    expect(view.plan).toEqual([]);
    expect(ids(view.continuation)).toEqual(["wczoraj-0"]);
  });

  it("grupa przeniesiona (stary dump i created_at, nowy planned_at) wygrywa z dzisiejszym planem bez „today”", () => {
    const moved = [0, 1].map((p) =>
      row("wczorajszy", p, "2026-11-28T09:00:00Z", "today", "active", { planned_at: "2026-11-29T15:00:00Z" }),
    );
    const todayLater = row("dzisiejszy", 0, "2026-11-29T10:00:00Z", "later");
    // Strażnik: bez nowego planned_at przeniesiona grupa przegrywa (stare created_at) i plan jest pusty.
    const stale = moved.map((r) => ({ ...r, planned_at: r.created_at }));
    expect(dayView([...stale, todayLater], DAY).plan).toEqual([]);
    expect(ids(dayView([...moved, todayLater], DAY).plan)).toEqual(["wczorajszy-0", "wczorajszy-1"]);
  });

  it("wiersze w dowolnej kolejności (i zdublowane z kilku zapytań) dają ten sam wynik", () => {
    const rows = [
      row("drugi", 1, "2026-11-29T12:00:00Z"),
      row("drugi", 0, "2026-11-29T12:00:00Z"),
      row("pierwszy", 0, "2026-11-29T08:00:00Z", "today", "active", { is_hard: true, due_date: DAY }),
      row("pierwszy", 1, "2026-11-29T08:00:00Z", "later", "active", { is_hard: true, due_date: "2026-11-27" }),
      yesterday("wczoraj", 0),
      yesterday("wczoraj", 1),
      yesterday("wczoraj", 2, "active", { is_hard: true, due_date: YESTERDAY }),
      row("przedwczoraj", 0, "2026-11-27T09:00:00Z", "today", "active", { day_key: "2026-11-27" }),
    ];
    const expected = {
      plan: ["drugi-0", "drugi-1"],
      due: ["pierwszy-1", "wczoraj-2", "pierwszy-0"],
      continuation: ["wczoraj-0", "wczoraj-1"],
    };
    const shuffles = [
      rows,
      [...rows].reverse(),
      [rows[4], rows[0], rows[7], rows[2], rows[6], rows[1], rows[5], rows[3]],
    ];
    for (const order of shuffles) {
      const view = dayView([...order, ...order.slice(0, 3)], DAY);
      expect({ plan: ids(view.plan), due: ids(view.due), continuation: ids(view.continuation) }).toEqual(expected);
    }
  });
});

describe("continuationFrom", () => {
  it("pomija pozycje pokazane w terminach, odrzucone i z koszyka later", () => {
    const rows = [0, 1, 2].map((p) =>
      row("wczoraj", p, "2026-11-28T09:00:00Z", "today", "active", { day_key: YESTERDAY }),
    );
    rows.push(row("wczoraj", 3, "2026-11-28T09:00:00Z", "later", "active", { day_key: YESTERDAY }));
    rows.push(row("wczoraj", 4, "2026-11-28T09:00:00Z", "today", "dismissed", { day_key: YESTERDAY }));
    const due = [{ ...rows[1], status: "active" as const }];
    expect(ids(continuationFrom(rows, DAY, due))).toEqual(["wczoraj-0", "wczoraj-2"]);
  });
});

describe("laterFrom i „Później” w dayView (S-06)", () => {
  const T1 = "2026-11-29T08:00:00Z";
  const T2 = "2026-11-29T12:00:00Z";

  it("każda aktywna sprawa jest dokładnie w jednym miejscu", () => {
    const rows = [
      row("nowy", 0, T2),
      row("nowy", 0, T2, "later", "active", { id: "nowy-l0", title: "na potem" }),
      row("nowy", 1, T2, "later", "active", { id: "nowy-l1", title: "bank", is_hard: true, due_date: DAY }),
      row("rano", 0, T1),
      row("wczoraj", 0, "2026-11-28T08:00:00Z", "today", "active", { day_key: YESTERDAY }),
    ];
    const view = dayView(rows, DAY);
    expect(ids(view.plan)).toEqual(["nowy-0"]);
    expect(ids(view.due)).toEqual(["nowy-l1"]);
    // Plan nie jest pusty, więc karty z wczoraj nie widać i jej sprawa jest w „Później”.
    expect(ids(view.later)).toEqual(["nowy-l0", "rano-0", "wczoraj-0"]);
  });

  it("przy pustym planie sprawy z karty „Z wczoraj” nie powtarzają się w „Później”", () => {
    const rows = [
      row("wczoraj", 0, "2026-11-28T08:00:00Z", "today", "active", { day_key: YESTERDAY }),
      row("wczoraj", 1, "2026-11-28T08:00:00Z", "later", "active", { day_key: YESTERDAY }),
    ];
    const view = dayView(rows, DAY);
    expect(ids(view.continuation)).toEqual(["wczoraj-0"]);
    expect(ids(view.later)).toEqual(["wczoraj-1"]);
  });

  it("ta sama sprawa wpisana dwa razy jest widoczna raz, w nowszej wersji", () => {
    const rows = [
      row("stary", 0, T1, "later", "active", { title: "Kupić karmę" }),
      row("nowy", 0, T2, "later", "active", { title: " kupić karmę " }),
    ];
    expect(ids(laterFrom(rows, DAY, []))).toEqual(["nowy-0"]);
  });

  it("starsza kopia nie wraca po odhaczeniu nowszej, a zrobiona starsza nie zasłania nowszej", () => {
    const copy = (dump: string, at: string, status: string) =>
      row(dump, 0, at, "later", status, { title: "Kupić karmę" });
    expect(laterFrom([copy("stary", T1, "active"), copy("nowy", T2, "done")], DAY, [])).toEqual([]);
    expect(ids(laterFrom([copy("stary", T1, "done"), copy("nowy", T2, "active")], DAY, []))).toEqual(["nowy-0"]);
  });

  it("dwie sprawy o tym samym tytule w jednym zrzucie zostają obie, także gdy jedna jest w planie", () => {
    const rows = [
      row("a", 0, T1, "today", "active", { title: "Zadzwonić" }),
      row("a", 0, T1, "later", "active", { id: "a-l0", title: "Zadzwonić" }),
      row("a", 1, T1, "later", "active", { id: "a-l1", title: "Zadzwonić" }),
    ];
    const view = dayView(rows, DAY);
    expect(ids(view.plan)).toEqual(["a-0"]);
    expect(ids(view.later)).toEqual(["a-l0", "a-l1"]);
  });

  it("starsza kopia sprawy z planu nie powtarza się w „Później”", () => {
    const rows = [
      row("nowy", 0, T2, "today", "active", { title: "Kupić karmę" }),
      row("stary", 0, T1, "later", "active", { title: "Kupić karmę" }),
      row("stary", 1, T1, "later", "active", { title: "Inna sprawa" }),
    ];
    expect(ids(dayView(rows, DAY).later)).toEqual(["stary-1"]);
  });

  it("nieświeża nowsza kopia nie zasłania świeżej starszej", () => {
    const rows = [
      row("nowszy", 0, "2026-11-05T08:00:00Z", "later", "active", { title: "Kupić karmę", day_key: "2026-11-05" }),
      // Starszy zrzut, ale wzięty na dziś 20.11 („Weź na dziś” zmienia day_key).
      row("starszy", 0, "2026-11-01T08:00:00Z", "today", "active", { title: "Kupić karmę", day_key: "2026-11-20" }),
    ];
    expect(ids(laterFrom(rows, DAY, []))).toEqual(["starszy-0"]);
  });

  it("ten sam tytuł z inną datą to osobna sprawa", () => {
    const rows = [
      row("a", 0, T1, "later", "active", { title: "Zapłacić czynsz", due_date: "2026-12-10" }),
      row("b", 0, T2, "later", "active", { title: "Zapłacić czynsz", due_date: "2027-01-10" }),
    ];
    expect(ids(laterFrom(rows, DAY, []))).toEqual(["b-0", "a-0"]);
  });
});

// Atrapa PostgREST w pamięci: wykonuje eq/lt/lte/gte/or/order/limit na tablicy wierszy, żeby test sprawdzał
// zapytania loadDay (w tym limity), a nie tylko czystą funkcję dayView.
type Cell = string | number | boolean | null;
type Row = Record<string, Cell>;
type Filter = (r: Row) => boolean;
const text = (v: Cell) => (v === null ? "" : String(v));
function fakeDb(rows: DayRow[]): SupabaseClient {
  const query = () => {
    const filters: Filter[] = [];
    const orders: { col: string; asc: boolean }[] = [];
    let max = Infinity;
    const builder = {
      select: () => builder,
      eq: (col: string, v: unknown) => (filters.push((r) => r[col] === v), builder),
      lt: (col: string, v: string) => (filters.push((r) => r[col] !== null && text(r[col]) < v), builder),
      lte: (col: string, v: string) => (filters.push((r) => r[col] !== null && text(r[col]) <= v), builder),
      gte: (col: string, v: string) => (filters.push((r) => r[col] !== null && text(r[col]) >= v), builder),
      // Tylko jeden filtr `or` w kodzie; inny napis ma wywrócić test, a nie przejść po cichu.
      or: (filter: string) => {
        expect(filter).toBe(freshLaterFilter(DAY));
        filters.push((r) => isFreshLater(r as unknown as DayRow, DAY));
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => (
        orders.push({ col, asc: opts?.ascending !== false }),
        builder
      ),
      limit: (n: number) => ((max = n), builder),
      then: (resolve: (v: { data: unknown[]; error: null }) => unknown) => {
        const data = rows
          .map((r): Row => ({ ...r, user_id: "u1" }))
          .filter((r) => filters.every((f) => f(r)))
          .sort((a, b) => {
            for (const { col, asc } of orders) {
              const x = text(a[col]);
              const y = text(b[col]);
              if (x !== y) return (x < y ? -1 : 1) * (asc ? 1 : -1);
            }
            return 0;
          })
          .slice(0, max);
        return Promise.resolve({ data, error: null }).then(resolve);
      },
    };
    return builder;
  };
  return { from: () => query() } as unknown as SupabaseClient;
}

describe("loadDay", () => {
  // F1 z przeglądu implementacji: ponad 20 zaległych twardych terminów nie może wypchnąć terminu na dziś (reguła 7).
  it("termin na dziś jest w sekcji terminów nawet przy ponad 20 zaległych", async () => {
    const overdue = Array.from({ length: 25 }, (_, n) =>
      row(`old${String(n)}`, 0, "2026-11-01T08:00:00Z", "later", "active", {
        is_hard: true,
        due_date: "2026-11-15",
        day_key: "2026-11-01",
        planned_at: "2026-11-01T08:00:00Z",
      }),
    );
    const today = row("bank", 0, "2026-11-20T08:00:00Z", "later", "active", {
      title: "Pójść do banku",
      is_hard: true,
      due_date: DAY,
      day_key: "2026-11-20",
      planned_at: "2026-11-20T08:00:00Z",
    });
    // Wczorajszy plan wypełnia całe okno zapytania o poprzedni plan (30 wierszy), więc bank i zaległe
    // są osiągalne tylko przez zapytanie terminów — jak u kogoś, kto codziennie robi zrzuty.
    const yesterday = Array.from({ length: 30 }, (_, n) =>
      row("y", n, "2026-11-28T08:00:00Z", "later", "active", {
        day_key: "2026-11-28",
        planned_at: "2026-11-28T08:00:00Z",
      }),
    );
    const view = await loadDay(fakeDb([...overdue, today, ...yesterday]), "u1", DAY);
    expect(ids(view.due)).toContain("bank-0");
    // Strażnik (lekcja nr 7): zaległe też są widoczne, w granicy limitu.
    expect(view.due.filter((item) => item.id.startsWith("old"))).toHaveLength(20);
    // S-06: zaległe ponad limit sekcji nie giną, są w „Później”, każdy raz.
    expect(view.later.filter((item) => item.id.startsWith("old"))).toHaveLength(5);
    expect(new Set([...ids(view.due), ...ids(view.later)]).size).toBe(view.due.length + view.later.length);
  });

  // Przegląd S-06: zrobiona kopia starsza niż 14 dni, ale z datą, też musi zasłonić starszą aktywną.
  it("odhaczona nowsza kopia ze starego zrzutu z datą dalej zasłania starszą", async () => {
    const copy = (dump: string, day: string, status: string) =>
      row(dump, 0, `${day}T08:00:00Z`, "later", status, {
        title: "Odnowić paszport",
        due_date: "2027-01-15",
        day_key: day,
      });
    // Wczorajszy plan wypełnia okno poprzedniego planu, więc kopię dowozi tylko zapytanie o zrobione.
    const yesterday = Array.from({ length: 30 }, (_, n) =>
      row("y", n, "2026-11-28T08:00:00Z", "today", "done", { day_key: YESTERDAY }),
    );
    const load = (newer: string) =>
      loadDay(
        fakeDb([...yesterday, copy("stary", "2026-10-01", "active"), copy("nowy", "2026-10-20", newer)]),
        "u1",
        DAY,
      );
    expect(ids((await load("active")).later)).toEqual(["nowy-0"]);
    expect((await load("done")).later).toEqual([]);
  });

  // S-06: zapytania muszą dowieźć „Później” spoza okna poprzedniego planu (30 wierszy) i starsze niż 14 dni z datą.
  it("„Później” ma sprawy z 14 dni i stare z datą, bez starszych bez daty i bez odrzuconych", async () => {
    const at = (dump: string, day: string, over: Partial<DayRow> = {}, status = "active") =>
      row(dump, 0, `${day}T08:00:00Z`, "later", status, { day_key: day, ...over });
    const yesterday = Array.from({ length: 30 }, (_, n) =>
      row("y", n, "2026-11-28T08:00:00Z", "today", "done", { day_key: YESTERDAY }),
    );
    const view = await loadDay(
      fakeDb([
        ...yesterday,
        at("swieza", "2026-11-15"),
        at("stara", "2026-11-14"),
        at("stara-z-data", "2026-10-01", { due_date: "2026-12-20" }),
        at("odrzucona", "2026-11-27", {}, "dismissed"),
      ]),
      "u1",
      DAY,
    );
    expect(ids(view.later)).toEqual(["swieza-0", "stara-z-data-0"]);
  });
});
