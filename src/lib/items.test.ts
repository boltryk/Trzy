import { afterEach, describe, expect, it, vi } from "vitest";

import type { ItemStatus } from "./item-status";
import { ITEM_MESSAGES, setItemStatus, TAKE_MESSAGES, takeForToday, type ItemStore } from "./items";
import { StoreError } from "./plan-service";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ID = uuid(1);

/** Magazyn w pamięci: zmienia tylko pozycje w statusie active/done, jak filtr .in("status") w items-store.ts. */
class FakeStore implements ItemStore {
  statuses = new Map<string, string>();
  calls: [string, ItemStatus][] = [];
  takeCalls: [string[], string][] = [];
  fail = false;
  /** Kod błędu, którym „baza” odmawia przy takeForToday (null = sukces). */
  takeError: string | null = null;

  takeForToday(ids: string[], day: string) {
    this.takeCalls.push([ids, day]);
    if (this.takeError) return Promise.reject(new StoreError(this.takeError));
    return Promise.resolve(ids.length);
  }

  setStatus(id: string, status: ItemStatus) {
    this.calls.push([id, status]);
    if (this.fail) return Promise.reject(new StoreError("PGRST301"));
    const current = this.statuses.get(id);
    if (current !== "active" && current !== "done") return Promise.resolve(null);
    this.statuses.set(id, status);
    return Promise.resolve({ id, status });
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("setItemStatus", () => {
  it("200: odhaczenie zapisuje done i zwraca id ze statusem", async () => {
    const store = new FakeStore();
    store.statuses.set(ID, "active");
    expect(await setItemStatus(ID, { status: "done" }, store)).toEqual({
      status: 200,
      body: { id: ID, status: "done" },
    });
    expect(store.statuses.get(ID)).toBe("done");
    expect(store.calls).toEqual([[ID, "done"]]);
  });

  it("200: odznaczenie zapisuje active", async () => {
    const store = new FakeStore();
    store.statuses.set(ID, "done");
    expect(await setItemStatus(ID, { status: "active" }, store)).toEqual({
      status: 200,
      body: { id: ID, status: "active" },
    });
    expect(store.statuses.get(ID)).toBe("active");
  });

  it.each([
    ["dismissed", { status: "dismissed" }],
    ["archived", { status: "archived" }],
    ["brak pola", {}],
    ["nie tekst", { status: 1 }],
    ["null", null],
  ])("400 przy złym statusie (%s), bez zapisu", async (_name, body) => {
    const store = new FakeStore();
    store.statuses.set(ID, "active");
    // Strażnik: to samo id z poprawnym ciałem przechodzi (na osobnym magazynie, żeby nie zmienić stanu).
    const control = new FakeStore();
    control.statuses.set(ID, "active");
    expect((await setItemStatus(ID, { status: "done" }, control)).status).toBe(200);

    expect(await setItemStatus(ID, body, store)).toEqual({ status: 400, body: { error: ITEM_MESSAGES.badStatus } });
    expect(store.calls).toEqual([]);
    expect(store.statuses.get(ID)).toBe("active");
  });

  it("404 dla id, które nie jest UUID, bez wołania bazy", async () => {
    const store = new FakeStore();
    store.statuses.set(ID, "active");
    // Strażnik: poprawne UUID tego samego magazynu dociera do bazy.
    expect((await setItemStatus(ID, { status: "done" }, store)).status).toBe(200);
    expect(store.calls).toHaveLength(1);

    expect(await setItemStatus("1; drop table items", { status: "done" }, store)).toEqual({
      status: 404,
      body: { error: ITEM_MESSAGES.notFound },
    });
    expect(store.calls).toHaveLength(1);
  });

  it("404, gdy magazyn nic nie zmienił (brak pozycji, cudza albo dismissed)", async () => {
    const store = new FakeStore();
    store.statuses.set(ID, "active");
    store.statuses.set(uuid(2), "dismissed");
    // Strażnik: istniejąca aktywna pozycja jest zmieniana.
    expect((await setItemStatus(ID, { status: "done" }, store)).status).toBe(200);

    expect(await setItemStatus(uuid(2), { status: "active" }, store)).toEqual({
      status: 404,
      body: { error: ITEM_MESSAGES.notFound },
    });
    expect(store.statuses.get(uuid(2))).toBe("dismissed");
    expect((await setItemStatus(uuid(9), { status: "done" }, store)).status).toBe(404);
    expect(store.calls).toEqual([
      [ID, "done"],
      [uuid(2), "active"],
      [uuid(9), "done"],
    ]);
  });

  it("błąd bazy → 500, w logu sam kod, bez id ani treści", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.fail = true;
    expect(await setItemStatus(ID, { status: "done" }, store)).toEqual({
      status: 500,
      body: { error: ITEM_MESSAGES.updateFailed },
    });
    // Strażnik: log istnieje i ma dokładnie jedno wywołanie z kodem.
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("items.update.failed", { code: "PGRST301" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain(ID);
  });
});

describe("takeForToday", () => {
  const DAY = "2026-12-04";

  it("200: przekazuje id i dzień do magazynu, zwraca przekierowanie na /dzisiaj", async () => {
    const store = new FakeStore();
    expect(await takeForToday({ itemIds: [ID, uuid(2)] }, store, DAY)).toEqual({
      status: 200,
      body: { redirect: "/dzisiaj" },
    });
    expect(store.takeCalls).toEqual([[[ID, uuid(2)], DAY]]);
  });

  it.each([
    ["0 id", { itemIds: [] }],
    ["4 id", { itemIds: [uuid(1), uuid(2), uuid(3), uuid(4)] }],
    ["duplikat", { itemIds: [ID, ID] }],
    ["nie-guid", { itemIds: ["1; drop table items"] }],
    ["brak pola", {}],
    ["null", null],
  ])("400 przy złym ciele (%s), bez wołania bazy", async (_name, body) => {
    const store = new FakeStore();
    // Strażnik: 3 różne guidy przechodzą do magazynu.
    expect((await takeForToday({ itemIds: [uuid(1), uuid(2), uuid(3)] }, store, DAY)).status).toBe(200);
    expect(store.takeCalls).toHaveLength(1);

    expect(await takeForToday(body, store, DAY)).toEqual({ status: 400, body: { error: TAKE_MESSAGES.badRequest } });
    expect(store.takeCalls).toHaveLength(1);
  });

  it.each([
    ["22023", 400, TAKE_MESSAGES.badRequest],
    ["P0002", 404, TAKE_MESSAGES.notFound],
    ["55000", 409, TAKE_MESSAGES.planExists],
  ])("odmowa bazy %s → %i, bez logu", async (code, status, message) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.takeError = code;
    expect(await takeForToday({ itemIds: [ID] }, store, DAY)).toEqual({ status, body: { error: message } });
    expect(warn).not.toHaveBeenCalled();
  });

  it("inny błąd bazy → 500, w logu sam kod, bez id", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.takeError = "PGRST301";
    expect(await takeForToday({ itemIds: [ID] }, store, DAY)).toEqual({
      status: 500,
      body: { error: TAKE_MESSAGES.failed },
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("items.take.failed", { code: "PGRST301" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain(ID);
  });
});
