import { afterEach, describe, expect, it, vi } from "vitest";

import {
  decodeCursor,
  deleteDump,
  DUMP_MESSAGES,
  encodeCursor,
  listDumps,
  PAGE_SIZE,
  updateDump,
  type DumpCursor,
  type DumpItemRow,
  type DumpRow,
  type DumpStore,
} from "./dumps";
import { MESSAGES, StoreError } from "./plan-service";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ID = uuid(1);

class FakeStore implements DumpStore {
  rows: DumpRow[] = [];
  items: DumpItemRow[] = [];
  calls: string[] = [];
  listArgs: { limit: number; before?: DumpCursor }[] = [];
  itemArgs: string[][] = [];
  fail = false;

  listDumps(limit: number, before?: DumpCursor) {
    this.calls.push("list");
    this.listArgs.push({ limit, before });
    return Promise.resolve(this.rows.slice(0, limit));
  }
  itemsOf(dumpIds: string[]) {
    this.calls.push("items");
    this.itemArgs.push(dumpIds);
    return Promise.resolve(this.items.filter((item) => dumpIds.includes(item.dump_id)));
  }
  updateContent(id: string, _content: string) {
    this.calls.push("update");
    if (this.fail) return Promise.reject(new StoreError("PGRST301"));
    const row = this.rows.find((r) => r.id === id);
    return Promise.resolve(row ? { id, updated_at: "2026-11-29T10:00:00+00:00" } : null);
  }
  deleteDump(id: string) {
    this.calls.push("delete");
    if (this.fail) return Promise.reject(new StoreError("42501"));
    return Promise.resolve(this.rows.some((r) => r.id === id));
  }
}

const row = (n: number): DumpRow => ({
  id: uuid(n),
  content: `zrzut ${String(n)}`,
  created_at: `2026-11-29T10:00:00.${String(100000 + n)}+00:00`,
  updated_at: null,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("updateDump", () => {
  it("200: zwraca id i updated_at", async () => {
    const store = new FakeStore();
    store.rows = [row(1)];
    expect(await updateDump(ID, { content: "  nowa treść  " }, store)).toEqual({
      status: 200,
      body: { id: ID, updated_at: "2026-11-29T10:00:00+00:00" },
    });
  });

  it("5000 znaków przechodzi", async () => {
    const store = new FakeStore();
    store.rows = [row(1)];
    expect((await updateDump(ID, { content: "a".repeat(5000) }, store)).status).toBe(200);
  });

  it.each([
    ["pusty", { content: "" }],
    ["same spacje", { content: "   \n " }],
    ["5001 znaków", { content: "a".repeat(5001) }],
    ["brak pola", {}],
    ["nie tekst", { content: 5 }],
  ])("400 przy złej treści (%s), bez zapisu", async (_name, body) => {
    const store = new FakeStore();
    store.rows = [row(1)];
    expect(await updateDump(ID, body, store)).toEqual({ status: 400, body: { error: MESSAGES.badDump } });
    expect(store.calls).toEqual([]);
  });

  it("404 dla id, które nie jest UUID, bez wołania bazy", async () => {
    const store = new FakeStore();
    expect(await updateDump("nie-uuid", { content: "x" }, store)).toEqual({
      status: 404,
      body: { error: DUMP_MESSAGES.notFound },
    });
    expect(store.calls).toEqual([]);
  });

  it("404, gdy nic nie zmieniono (brak zrzutu albo cudzy)", async () => {
    const store = new FakeStore();
    expect((await updateDump(uuid(9), { content: "x" }, store)).status).toBe(404);
    expect(store.calls).toEqual(["update"]);
  });

  it("błąd bazy → 500, w logu sam kod, bez treści", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.fail = true;
    expect(await updateDump(ID, { content: "tajna treść" }, store)).toEqual({
      status: 500,
      body: { error: DUMP_MESSAGES.updateFailed },
    });
    expect(warn).toHaveBeenCalledWith("dumps.update.failed", { code: "PGRST301" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("tajna");
  });
});

describe("deleteDump", () => {
  it("200: { deleted: true }", async () => {
    const store = new FakeStore();
    store.rows = [row(1)];
    expect(await deleteDump(ID, store)).toEqual({ status: 200, body: { deleted: true } });
  });

  it("404 dla id, które nie jest UUID, bez wołania bazy", async () => {
    const store = new FakeStore();
    expect((await deleteDump("1; drop table dumps", store)).status).toBe(404);
    expect(store.calls).toEqual([]);
  });

  it("404, gdy nic nie usunięto", async () => {
    const store = new FakeStore();
    expect(await deleteDump(ID, store)).toEqual({ status: 404, body: { error: DUMP_MESSAGES.notFound } });
  });

  it("błąd bazy → 500, w logu sam kod", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.fail = true;
    expect((await deleteDump(ID, store)).status).toBe(500);
    expect(warn).toHaveBeenCalledWith("dumps.delete.failed", { code: "42501" });
  });
});

describe("listDumps", () => {
  it("pusta historia: bez zapytania o pozycje", async () => {
    const store = new FakeStore();
    expect(await listDumps(store)).toEqual({ dumps: [], nextBefore: null });
    expect(store.calls).toEqual(["list"]);
  });

  it("tytuły pozycji przypisane do właściwego zrzutu, „Dzisiaj” przed „Później”, jedno zapytanie", async () => {
    const store = new FakeStore();
    store.rows = [row(2), row(1)];
    store.items = [
      { dump_id: uuid(1), title: "Później A", bucket: "later", position: 0 },
      { dump_id: uuid(2), title: "Raport", bucket: "today", position: 1 },
      { dump_id: uuid(1), title: "Dziś A", bucket: "today", position: 0 },
      { dump_id: uuid(2), title: "Telefon", bucket: "today", position: 0 },
      { dump_id: uuid(1), title: "Później B", bucket: "later", position: 1 },
    ];

    const { dumps, nextBefore } = await listDumps(store);

    expect(dumps.map((d) => [d.id, d.itemTitles])).toEqual([
      [uuid(2), ["Telefon", "Raport"]],
      [uuid(1), ["Dziś A", "Później A", "Później B"]],
    ]);
    expect(dumps[0]).toMatchObject({ content: "zrzut 2", updated_at: null });
    expect(nextBefore).toBeNull();
    expect(store.itemArgs).toEqual([[uuid(2), uuid(1)]]);
  });

  it("zrzut bez pozycji ma pustą listę tytułów", async () => {
    const store = new FakeStore();
    store.rows = [row(1)];
    expect((await listDumps(store)).dumps[0].itemTitles).toEqual([]);
  });

  it(`dokładnie ${String(PAGE_SIZE)} zrzutów: bez następnej strony`, async () => {
    const store = new FakeStore();
    store.rows = Array.from({ length: PAGE_SIZE }, (_, i) => row(i + 1));
    const result = await listDumps(store);
    expect(result.dumps).toHaveLength(PAGE_SIZE);
    expect(result.nextBefore).toBeNull();
    expect(store.listArgs[0]).toEqual({ limit: PAGE_SIZE + 1, before: undefined });
  });

  it("więcej niż strona: nextBefore wskazuje ostatni pokazany zrzut, kursor idzie do bazy", async () => {
    const store = new FakeStore();
    store.rows = Array.from({ length: PAGE_SIZE + 5 }, (_, i) => row(i + 1));
    const before = { createdAt: "2026-11-30T10:00:00+00:00", id: uuid(99) };

    const result = await listDumps(store, { before });

    expect(result.dumps).toHaveLength(PAGE_SIZE);
    const last = row(PAGE_SIZE);
    expect(result.nextBefore).toEqual({ createdAt: last.created_at, id: last.id });
    expect(store.listArgs[0]).toEqual({ limit: PAGE_SIZE + 1, before });
    expect(store.itemArgs[0]).toHaveLength(PAGE_SIZE);
  });
});

describe("kursor", () => {
  it("encode → decode zwraca ten sam kursor, napis bezpieczny dla adresu", () => {
    const cursor = { createdAt: "2026-11-29T10:00:00.123456+00:00", id: ID };
    const encoded = encodeCursor(cursor);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(encoded)).toEqual(cursor);
  });

  it.each([
    ["brak", undefined],
    ["pusty", ""],
    ["nie base64", "%%%"],
    ["nie JSON", encodeURIComponent(btoa("abc"))],
    ["zły UUID", encodeCursor({ createdAt: "2026-11-29T10:00:00+00:00", id: "x" })],
    ["wstrzyknięcie w filtr", encodeCursor({ createdAt: "2026-11-29T10:00:00+00:00),id.gt.(0", id: ID })],
  ])("zły kursor (%s) → pierwsza strona", (_name, value) => {
    expect(decodeCursor(value)).toBeUndefined();
  });
});
