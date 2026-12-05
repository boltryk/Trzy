import { parseTheme, resolveTheme, THEME_KEY, type ThemePref } from "./theme";

// Przełącznik motywu w Topbar (dwa przyciski: jasny, ciemny). Dopóki nic nie zapisano, motyw idzie za ustawieniem
// urządzenia (także gdy zmieni się w trakcie); pierwsze kliknięcie zapisuje wybór w localStorage na stałe.
// Wciśnięty jest przycisk motywu widocznego teraz. Skrypt inline w Layout.astro stosuje te same reguły przed malowaniem.
// Brak dostępu do localStorage (tryb prywatny, zablokowane dane) → wybór żyje w zmiennej modułu `clickedPref`
// i przetrwa zmianę motywu urządzenia aż do przeładowania strony.
let clickedPref: ThemePref | null = null;

export function initThemeToggle(doc: Document, win: Window): void {
  const media = win.matchMedia("(prefers-color-scheme: dark)");
  const buttons = [...doc.querySelectorAll<HTMLButtonElement>("[data-theme-choice]")];
  const readTheme = (): ThemePref => {
    try {
      const stored = win.localStorage.getItem(THEME_KEY);
      // Odczyt działa, a zapis nie (np. brak miejsca) → zapisu nie ma, liczy się wybór z tej sesji.
      return stored === null ? (clickedPref ?? "system") : parseTheme(stored);
    } catch {
      return clickedPref ?? "system";
    }
  };
  const showTheme = (pref: ThemePref) => {
    const shown = resolveTheme(pref, media.matches);
    doc.documentElement.classList.toggle("dark", shown === "dark");
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.themeChoice === shown));
  };
  showTheme(readTheme());
  // Bez zapisanego wyboru zmiana trybu urządzenia przestawia też wciśnięty przycisk.
  media.addEventListener("change", () => {
    showTheme(readTheme());
  });
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const pref = parseTheme(button.dataset.themeChoice);
      clickedPref = pref;
      try {
        win.localStorage.setItem(THEME_KEY, pref);
      } catch {
        // celowo pusto: motyw i tak zmienia się na ekranie
      }
      showTheme(pref);
    });
  }
}
