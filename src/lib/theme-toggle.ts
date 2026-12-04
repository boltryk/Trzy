import { parseTheme, resolveTheme, THEME_KEY, type ThemePref } from "./theme";

// Przełącznik motywu w Topbar: zapis wyboru w localStorage i od razu klasa .dark na <html>.
// Zmianę ustawienia telefonu w trakcie obsługuje skrypt inline w Layout.astro (czyta ten sam klucz).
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
    doc.documentElement.classList.toggle("dark", resolveTheme(pref, media.matches) === "dark");
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.themeChoice === pref));
  };
  showTheme(readTheme());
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
