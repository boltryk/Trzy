import { describe, expect, it } from "vitest";

import {
  type MoveTrace,
  PLAN_CHANGED_NOTE,
  type PlanRow,
  saveTrace,
  swapItem,
  takeTrace,
  traceText,
  withItem,
  withoutItem,
} from "./today-move";

const row = (id: string, status: PlanRow["status"] = "active"): PlanRow => ({ id, status });

describe("plan docelowy", () => {
  it("„Na później” zdejmuje sprawę, a reszta trzyma kolejność", () => {
    expect(withoutItem([row("a"), row("b"), row("c")], "b")).toEqual({ plan: ["a", "c"], madeRoom: false });
  });

  it("„Na dziś” dokłada na koniec, gdy jest miejsce, a zrobiona wtedy zostaje", () => {
    expect(withItem([row("a", "done"), row("b")], "x")).toEqual({ plan: ["a", "b", "x"], madeRoom: false });
    expect(withItem([], "x")).toEqual({ plan: ["x"], madeRoom: false });
  });

  it("w pełnym planie ustępuje jedna zrobiona, pierwsza z listy", () => {
    expect(withItem([row("a"), row("b", "done"), row("c", "done")], "x")).toEqual({
      plan: ["a", "c", "x"],
      madeRoom: true,
    });
  });

  it("trzy do zrobienia: nie wybiera za użytkownika", () => {
    expect(withItem([row("a"), row("b"), row("c")], "x")).toBeNull();
  });

  it("zamiana wstawia nową dokładnie na miejsce odłożonej", () => {
    expect(swapItem([row("a"), row("b"), row("c")], "b", "x").plan).toEqual(["a", "x", "c"]);
  });
});

describe("ślad po ruchu", () => {
  const NOW = 1_800_000_000_000;
  const trace: MoveTrace = {
    kind: "later",
    itemId: "a",
    madeRoom: false,
    undo: ["a", "b"],
    laterOpen: true,
    scrollY: 120,
    at: NOW,
  };
  const memory = (initial?: string) => {
    const data = new Map<string, string>(initial === undefined ? [] : [["trzy:move:v1", initial]]);
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
  };

  it("wraca raz: drugie wczytanie strony nie pokazuje paska", () => {
    const storage = memory();
    saveTrace(storage, trace, NOW);
    expect(takeTrace(storage, NOW + 1500)).toEqual(trace);
    expect(takeTrace(storage, NOW + 1500)).toBeNull();
  });

  it("stary ślad przepada", () => {
    const storage = memory(JSON.stringify(trace));
    expect(takeTrace(storage, NOW + 30_000)).toBeNull();
    expect(storage.getItem("trzy:move:v1")).toBeNull();
  });

  it.each([
    ["nie JSON", "{"],
    ["null", "null"],
    ["nieznany rodzaj", JSON.stringify({ ...trace, kind: "delete" })],
    ["plan do cofnięcia z czymś innym niż id", JSON.stringify({ ...trace, undo: [1] })],
    ["brak planu do cofnięcia", JSON.stringify({ ...trace, undo: undefined })],
    ["pozycja strony jako tekst", JSON.stringify({ ...trace, scrollY: "120" })],
  ])("dane niezaufane: %s → brak śladu", (_name, raw) => {
    expect(takeTrace(memory(raw), NOW)).toBeNull();
  });

  it("pełny magazyn nie przerywa ruchu", () => {
    const full = {
      ...memory(),
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => {
      saveTrace(full, trace);
    }).not.toThrow();
  });

  it("tekst mówi, gdzie sprawa teraz jest", () => {
    const text = (kind: MoveTrace["kind"], madeRoom = false, isDue = false) => traceText({ kind, madeRoom }, isDue);
    expect(text("today")).toBe("Przeniesione na dziś");
    expect(text("today", true)).toBe("Przeniesione na dziś. Zrobione robi miejsce.");
    expect(text("later")).toBe("Przeniesione do „Później”");
    expect(text("later", false, true)).toContain("Z terminem na dziś");
    expect(text("undone")).toBe("Cofnięte");
    expect(text("changed")).toBe(PLAN_CHANGED_NOTE);
  });
});
