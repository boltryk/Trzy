import { describe, expect, it } from "vitest";

import { barLabel, initialTodayState, SAVE_ERROR, todayReducer, type TodayAction, type TodayState } from "./today-undo";

const A = "a";
const B = "b";

const run = (state: TodayState, ...actions: TodayAction[]) => actions.reduce(todayReducer, state);
const tick = (itemId: string, status: "active" | "done", previousStatus: "active" | "done", ok = true) =>
  [
    { type: "start", itemId, status, undo: false },
    { type: "settle", itemId, ok, previousStatus, undo: false },
  ] as TodayAction[];

describe("todayReducer", () => {
  const start = () =>
    initialTodayState([
      { id: A, status: "active" },
      { id: B, status: "active" },
    ]);

  it("odhaczenie zmienia stan od razu i blokuje pozycję do odpowiedzi", () => {
    const state = run(start(), { type: "start", itemId: A, status: "done", undo: false });
    expect(state.statuses[A]).toBe("done");
    expect(state.pending[A]).toBe(true);
    expect(state.last).toEqual({ itemId: A, previousStatus: "active", status: "done" });
    expect(barLabel(state.last ?? { itemId: A, previousStatus: "active", status: "active" })).toBe("Zrobione");

    // Drugie kliknięcie w locie jest ignorowane (F3).
    const again = todayReducer(state, { type: "start", itemId: A, status: "active", undo: false });
    expect(again).toBe(state);

    const settled = todayReducer(state, { type: "settle", itemId: A, ok: true, previousStatus: "active", undo: false });
    expect(settled.pending[A]).toBeUndefined();
    expect(settled.statuses[A]).toBe("done");
    expect(settled.last?.itemId).toBe(A);
  });

  it("odhacz A, odhacz B, Cofnij → wraca tylko B", () => {
    let state = run(start(), ...tick(A, "done", "active"), ...tick(B, "done", "active"));
    expect(state.last).toEqual({ itemId: B, previousStatus: "active", status: "done" });

    const last = state.last;
    if (!last) throw new Error("brak ostatniej akcji");
    state = run(
      state,
      { type: "start", itemId: last.itemId, status: last.previousStatus, undo: true },
      { type: "settle", itemId: last.itemId, ok: true, previousStatus: "done", undo: true },
    );
    expect(state.statuses).toEqual({ [A]: "done", [B]: "active" });
    expect(state.last).toBeNull();
    expect(state.message).toBe("");
  });

  it("Cofnij po odznaczeniu przywraca done", () => {
    const done = initialTodayState([{ id: A, status: "done" }]);
    let state = run(done, ...tick(A, "active", "done"));
    expect(state.last).toEqual({ itemId: A, previousStatus: "done", status: "active" });
    expect(barLabel(state.last ?? { itemId: A, previousStatus: "done", status: "done" })).toBe("Odznaczone");

    state = run(
      state,
      { type: "start", itemId: A, status: "done", undo: true },
      { type: "settle", itemId: A, ok: true, previousStatus: "active", undo: true },
    );
    expect(state.statuses[A]).toBe("done");
    expect(state.last).toBeNull();
  });

  it("nieudane żądanie przywraca stan i pokazuje łagodny komunikat", () => {
    const state = run(start(), ...tick(A, "done", "active", false));
    expect(state.statuses[A]).toBe("active");
    expect(state.pending[A]).toBeUndefined();
    expect(state.last).toBeNull();
    expect(state.message).toBe(SAVE_ERROR);
  });

  it("nieudane cofnięcie przywraca stan i zostawia pasek do ponowienia", () => {
    let state = run(start(), ...tick(A, "done", "active"));
    state = run(
      state,
      { type: "start", itemId: A, status: "active", undo: true },
      { type: "settle", itemId: A, ok: false, previousStatus: "done", undo: true },
    );
    expect(state.statuses[A]).toBe("done");
    expect(state.last).toEqual({ itemId: A, previousStatus: "active", status: "done" });
    expect(state.message).toBe(SAVE_ERROR);
  });

  it("błąd starszej akcji nie zamyka paska nowszej", () => {
    let state = run(start(), { type: "start", itemId: A, status: "done", undo: false }, ...tick(B, "done", "active"), {
      type: "settle",
      itemId: A,
      ok: false,
      previousStatus: "active",
      undo: false,
    });
    expect(state.statuses).toEqual({ [A]: "active", [B]: "done" });
    expect(state.last?.itemId).toBe(B);
    state = todayReducer(state, { type: "start", itemId: "nieznana", status: "done", undo: false });
    expect(state.statuses).toEqual({ [A]: "active", [B]: "done" });
  });
});
