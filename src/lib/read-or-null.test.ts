import { afterEach, describe, expect, it, vi } from "vitest";

import { StoreError } from "./plan-service";
import { readOrNull } from "./read-or-null";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("readOrNull", () => {
  it("oddaje odczytaną wartość, także false", async () => {
    expect(await readOrNull(Promise.resolve(false), "x")).toBe(false);
  });

  it("błąd bazy daje null, a w logu jest tylko kod", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await readOrNull(Promise.reject(new StoreError("42501")), "consent.read.failed")).toBeNull();
    expect(log.mock.calls).toEqual([["consent.read.failed", { code: "42501" }]]);
  });

  it("inny błąd nie jest ukrywany", async () => {
    await expect(readOrNull(Promise.reject(new TypeError("usterka")), "x")).rejects.toThrow("usterka");
  });
});
