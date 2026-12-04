import { describe, expect, it } from "vitest";

import { parseTheme, resolveTheme, THEME_PREFS } from "./theme";

describe("parseTheme", () => {
  it("przyjmuje trzy znane wybory", () => {
    for (const pref of THEME_PREFS) expect(parseTheme(pref)).toBe(pref);
  });

  it("brak wartości albo śmieci z localStorage dają „system”", () => {
    for (const value of [null, undefined, "", "DARK", "blue", 1, {}]) expect(parseTheme(value)).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("jawny wybór wygrywa z ustawieniem telefonu", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("„system” idzie za ustawieniem telefonu", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});
