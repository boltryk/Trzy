import { describe, expect, it } from "vitest";

import { toggleSelection } from "./today-continue";

describe("toggleSelection", () => {
  it("dodaje id na koniec wyboru", () => {
    expect(toggleSelection([], "a")).toEqual(["a"]);
    expect(toggleSelection(["a"], "b")).toEqual(["a", "b"]);
  });

  it("usuwa zaznaczone id", () => {
    expect(toggleSelection(["a", "b"], "a")).toEqual(["b"]);
  });

  it("przy limicie 3 ignoruje czwartą pozycję, ale pozwala odznaczyć", () => {
    // Strażnik: trzecia pozycja jeszcze wchodzi.
    expect(toggleSelection(["a", "b"], "c")).toEqual(["a", "b", "c"]);
    expect(toggleSelection(["a", "b", "c"], "d")).toEqual(["a", "b", "c"]);
    expect(toggleSelection(["a", "b", "c"], "b")).toEqual(["a", "c"]);
  });

  it("szanuje inny limit", () => {
    expect(toggleSelection(["a"], "b", 1)).toEqual(["a"]);
  });
});
