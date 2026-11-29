import { describe, expect, it } from "vitest";

import { deleteQuestion, formatCreated, formatDay, sprawy } from "./dumps-format";

describe("sprawy", () => {
  it.each([
    [0, "spraw"],
    [1, "sprawę"],
    [2, "sprawy"],
    [4, "sprawy"],
    [5, "spraw"],
    [12, "spraw"],
    [22, "sprawy"],
    [25, "spraw"],
  ])("%i → %s", (count, word) => {
    expect(sprawy(count)).toBe(word);
  });
});

describe("deleteQuestion", () => {
  it("bez pozycji pyta tylko o zrzut", () => {
    expect(deleteQuestion(0)).toBe("Usunąć zrzut?");
  });

  it("z pozycjami mówi, ile spraw zniknie", () => {
    expect(deleteQuestion(1)).toBe("Usunąć zrzut i 1 sprawę z niego?");
    expect(deleteQuestion(3)).toBe("Usunąć zrzut i 3 sprawy z niego?");
    expect(deleteQuestion(5)).toBe("Usunąć zrzut i 5 spraw z niego?");
  });
});

describe("formatCreated", () => {
  it("zimą (UTC+1): data i godzina w Warszawie", () => {
    expect(formatCreated(new Date("2026-11-29T17:05:00Z"))).toBe("29 listopada, 18:05");
  });

  it("latem (UTC+2) i po północy UTC: dzień i godzina lokalne", () => {
    expect(formatCreated(new Date("2026-07-14T22:30:00Z"))).toBe("15 lipca, 00:30");
  });
});

describe("formatDay", () => {
  it("zimą (UTC+1): sam dzień w Warszawie", () => {
    expect(formatDay(new Date("2026-11-29T17:05:00Z"))).toBe("29 listopada");
  });

  it("po północy w Warszawie, gdy w UTC jest jeszcze poprzedni dzień", () => {
    expect(formatDay(new Date("2026-11-29T23:30:00Z"))).toBe("30 listopada");
    expect(formatDay(new Date("2026-07-14T22:30:00Z"))).toBe("15 lipca");
  });
});
