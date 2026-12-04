import { afterEach, describe, expect, it, vi } from "vitest";

import type { ItemStatus } from "./item-status";
import { ITEM_MESSAGES, setItemStatus, type ItemStore } from "./items";
import { StoreError } from "./plan-service";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ID = uuid(1);

/** Magazyn w pamięci: zmienia tylko pozycje w statusie active/done, jak filtr .in("status") w items-store.ts. */
class FakeStore implements ItemStore {
  statuses = new Map<string, string>();
  calls: [string, ItemStatus][] = [];
  fail = false;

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
