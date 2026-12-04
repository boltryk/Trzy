import { parseTheme, resolveTheme, THEME_KEY, type ThemePref } from "./theme";

// Przełącznik motywu w Topbar (dwa przyciski: jasny, ciemny). Dopóki nic nie zapisano, motyw idzie za ustawieniem
// urządzenia (także gdy zmieni się w trakcie); pierwsze kliknięcie zapisuje wybór w localStorage na stałe.
// Wciśnięty jest przycisk motywu widocznego teraz. Skrypt inline w Layout.astro stosuje te same reguły przed malowaniem.
// Brak dostępu do localStorage (tryb prywatny, zablokowane dane) → wybór działa do przeładowania strony.
export function initThemeToggle(doc: Document, win: Window): void {
  const media = win.matchMedia("(prefers-color-scheme: dark)");
  const buttons = [...doc.querySelectorAll<HTMLButtonElement>("[data-theme-choice]")];
  const readTheme = (): ThemePref => {
    try {
      return parseTheme(win.localStorage.getItem(THEME_KEY));
    } catch {
      return "system";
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
      try {
        win.localStorage.setItem(THEME_KEY, pref);
      } catch {
        // celowo pusto: motyw i tak zmienia się na ekranie
      }
      showTheme(pref);
    });
  }
}
