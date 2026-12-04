// Wybór motywu (jasny / ciemny; bez wyboru — jak w urządzeniu) bez Reacta i bez DOM, żeby reguły miały testy jednostkowe.
// Wybór żyje w localStorage tej przeglądarki: to ustawienie urządzenia, nie dane użytkownika (reguła 6),
// więc „Wyloguj” go nie kasuje. Wartość z localStorage jest niezaufana: wszystko poza znanymi wartościami → „system”.
// Skrypt inline w Layout.astro powtarza te same reguły (nie może importować modułów), żeby ustawić motyw przed malowaniem.

export type ThemePref = "light" | "dark" | "system";
export type Theme = "light" | "dark";

export const THEME_KEY = "trzy:theme";
export const THEME_PREFS: readonly ThemePref[] = ["light", "dark", "system"];

/** Odczyt zapisanego wyboru; brak (nikt jeszcze nie kliknął), śmieci albo stara wartość → „system”, czyli jak w urządzeniu. */
export function parseTheme(value: unknown): ThemePref {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

/** Motyw do pokazania: jawny wybór wygrywa, „system” idzie za ustawieniem telefonu. */
export function resolveTheme(pref: ThemePref, systemDark: boolean): Theme {
  if (pref === "system") return systemDark ? "dark" : "light";
  return pref;
}
