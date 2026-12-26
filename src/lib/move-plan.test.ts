import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_CLOCK } from "./day";
import { MOVE_MESSAGES, movePlan } from "./move-plan";
import type { PlannedItem } from "./plan-merge";
import { PLAN_CHANGED, type PlanChange, StoreError } from "./plan-service";

const TODAY = "2026-11-28";
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${String(n)}`;
const [A, B, C, D] = [1, 2, 3, 4].map(uuid);

const planned = (id: string, extra: Partial<PlannedItem> = {}): PlannedItem => ({
  id,
  title: `Sprawa ${id.slice(-1)}`,
  next_action: "Zacznij od pierwszego kroku.",
  is_hard: false,
  due_date: null,
  status: "active",
  ...extra,
});

function setup(current: PlannedItem[], failure?: string) {
  const changes: PlanChange[] = [];
  const store = {
    todayPlan: vi.fn(() => Promise.resolve(current)),
    changePlan: (change: PlanChange) => {
      if (failure) return Promise.reject(new StoreError(failure));
      changes.push(change);
      return Promise.resolve();
    },
  };
  const move = (body: unknown) =>
    movePlan(body, {
      store: store as unknown as Parameters<typeof movePlan>[1]["store"],
      clock: DEFAULT_CLOCK,
      now: () => new Date(`${TODAY}T09:00:00Z`),
    });
  return { store, changes, move };
}

const request = (plan: string[], extra: object = {}) => ({ seen: [A, B], done: [], plan, confirmed: [], ...extra });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("movePlan", () => {
  it("odkłada sprawę: plan docelowy bez zrzutu, z miejscami po kolei", async () => {
    const { changes, move } = setup([planned(A), planned(B)]);
    expect(await move(request([B]))).toEqual({ status: 200, body: { ok: true } });
    expect(changes).toEqual([{ day: TODAY, dump: null, seen: [A, B], keep: [{ id: B, position: 0 }] }]);
  });

  it("bierze sprawę spoza planu i oddaje kolejność z żądania", async () => {
    const { changes, move } = setup([planned(A), planned(B)]);
    await move(request([C, B]));
    expect(changes[0]?.keep).toEqual([
      { id: C, position: 0 },
      { id: B, position: 1 },
    ]);
  });

  it("ostatnia sprawa też może zejść: plan zostaje pusty", async () => {
    const { changes, move } = setup([planned(A)]);
    expect((await move(request([], { seen: [A] }))).status).toBe(200);
    expect(changes[0]?.keep).toEqual([]);
  });

  it.each([
    ["czwartej sprawy (reguła 1)", request([A, B, C, D])],
    ["tej samej sprawy dwa razy", request([A, A])],
    ["id, które nie jest uuid", request(["1 or 1=1"])],
    ["braku planu, który widział użytkownik", { done: [], plan: [A], confirmed: [] }],
    ["braku treści", null],
  ])("odmawia %s i nie pyta bazy", async (_name, body) => {
    const { store, move } = setup([planned(A), planned(B)]);
    expect(await move(body)).toEqual({ status: 400, body: { error: MOVE_MESSAGES.badRequest } });
    expect(store.todayPlan).not.toHaveBeenCalled();
  });

  it.each([
    ["ma inną sprawę", [planned(A), planned(C)]],
    ["ma o jedną więcej", [planned(A), planned(B), planned(C)]],
    ["ma sprawę odhaczoną gdzie indziej", [planned(A), planned(B, { status: "done" })]],
  ])("odmawia, gdy plan w bazie %s", async (_name, current) => {
    const { changes, move } = setup(current);
    expect(await move(request([A]))).toEqual({
      status: 409,
      body: { error: MOVE_MESSAGES.planChanged, code: "plan_changed" },
    });
    expect(changes).toEqual([]);
  });

  it("odmawia też, gdy zmianę wykryła dopiero baza pod blokadą", async () => {
    const { move } = setup([planned(A), planned(B)], PLAN_CHANGED);
    expect((await move(request([A]))).body).toMatchObject({ code: "plan_changed" });
  });

  describe("termin na dziś (reguła 7)", () => {
    const due = (extra: Partial<PlannedItem> = {}) => planned(A, { is_hard: true, due_date: TODAY, ...extra });

    it("nie schodzi bez potwierdzenia, także przy zamianie", async () => {
      const { changes, move } = setup([due(), planned(B)]);
      for (const plan of [[B], [C, B]]) {
        expect(await move(request(plan))).toEqual({
          status: 409,
          body: { error: MOVE_MESSAGES.deadline, code: "deadline_unconfirmed" },
        });
      }
      expect((await move(request([B], { confirmed: [B] }))).status).toBe(409);
      expect(changes).toEqual([]);
    });

    it("schodzi po potwierdzeniu", async () => {
      const { move } = setup([due(), planned(B)]);
      expect((await move(request([B], { confirmed: [A] }))).status).toBe(200);
    });

    it.each([
      ["zrobiony", due({ status: "done" }), [A]],
      ["w przyszłości", due({ due_date: "2026-11-29" }), []],
    ])("%s nie wymaga potwierdzenia", async (_name, item, done) => {
      const { move } = setup([item, planned(B)]);
      expect((await move(request([B], { done }))).status).toBe(200);
    });
  });

  it("cudza albo usunięta sprawa to 404 bez szczegółów", async () => {
    const { move } = setup([planned(A), planned(B)], "P0002");
    expect(await move(request([A, B, C]))).toEqual({
      status: 404,
      body: { error: MOVE_MESSAGES.notFound, code: "not_found" },
    });
  });

  it("inny błąd bazy to 500, a w logu jest sam kod (reguła 6)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { move } = setup([planned(A, { title: "Tajny tytuł" }), planned(B)], "PGRST301");
    expect((await move(request([B]))).status).toBe(500);
    expect(warn.mock.calls).toEqual([["items.move.failed", { code: "PGRST301" }]]);
  });
});
