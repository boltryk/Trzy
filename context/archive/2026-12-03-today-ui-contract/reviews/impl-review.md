<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Kontrakt UI TRZY · Joyful Productivity (m2l5)

- **Plan**: context/changes/today-ui-contract/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-12-05
- **Verdict**: NEEDS ATTENTION → po triage: F1–F6, F8–F10 FIXED; F7 przy archiwizacji
- **Findings**: 0 critical · 6 warnings · 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | WARNING |
| Success Criteria    | PASS    |

Zakres: PR #43 (fazy 1–3) i #47 (fazy 4–5), base `f8d5f27` → `24ceca2`, 36 plików; dodatki z decyzji autora po planie: #44 (przełącznik motywu), #45 („Wpisz”, dwa przyciski motywu), #46 (safe-area). Kryteria automatyczne na `main` `8155afd`: lint, `lint:ui` 0, `astro check` 0, testy 266/266, build, 7 plików `inter-*.woff2`, `bg-cosmic` 0, produkcyjne `/dev/dzisiaj-stany` 404. Tokeny: 90/90 wartości zgodne z `tokens-joyful.md`. Bezpieczeństwo bez uwag (skrypt motywu inline bez interpolacji, brak `set:html`/`innerHTML`, strażnik PROD stały w buildzie).

## Findings

### F1 — Formularz logowania: błąd niepowiązany z polem, brak autocomplete

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/FormField.tsx:45-63, src/components/auth/SignInForm.tsx:36-48
- **Detail**: Brak `aria-invalid` i `aria-describedby` do tekstu błędu, błąd poza regionem live (WCAG 3.3.1, 4.1.3); pole e-mail bez `autocomplete="email"` (1.3.5).
- **Fix**: `aria-invalid`, `aria-describedby` na `id` błędu, `role="alert"` na błędzie, `autoComplete="email"`.
- **Decision**: FIXED (a179956)

### F2 — Nagłówek i nawigacja wewnątrz `<main>`, brak „Przejdź do treści”

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/Topbar.astro; src/pages/index.astro, dzisiaj.astro, historia.astro, zgoda.astro
- **Detail**: `<Topbar />` w `<main>`: `<header>` nie jest landmarkiem banner, `<nav>` zagnieżdżony w main; 7 przystanków Tab przed treścią (1.3.1, 2.4.1).
- **Fix A ⭐ Recommended**: link „Przejdź do treści” na początku `Topbar` do `#tresc` na nagłówku strony
  - Strength: jedna zmiana w komponencie + `id` na 4 stronach; spełnia 2.4.1.
  - Tradeoff: landmarki dalej zagnieżdżone.
  - Confidence: HIGH.
  - Blind spot: czytniki ekranu na iOS (VoiceOver) do sprawdzenia ręcznie.
- **Fix B**: wynieść `Topbar` przed `<main>` na 4 stronach
  - Strength: poprawne landmarki.
  - Tradeoff: zmiana układu i odstępów na 4 stronach, nowe zrzuty.
  - Confidence: MEDIUM.
  - Blind spot: safe-area i pływający pasek po przeniesieniu.
- **Decision**: FIXED via Fix A (link „Przejdź do treści”, #tresc na 4 stronach; sprawdzone w przeglądarce na kopii znacznika — strony z paskiem wymagają logowania)

### F3 — Historia: fokus ucieka przy zmianie trybu karty

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/history/DumpHistory.tsx:142-190 (mniej: ConsentSettings.tsx:75-89)
- **Detail**: „Popraw tekst”, „Usuń zrzut”, „Anuluj”/„Zostaw” i usunięcie karty odmontowują element z fokusem (2.4.3). `DeleteAllData.tsx:47-55` ma wzorzec z `useEffect` i `ref`.
- **Fix**: przenieść wzorzec `DeleteAllData`: fokus na pole/pytanie po otwarciu, na przycisk startowy po anulowaniu, na nagłówek po usunięciu.
- **Decision**: FIXED (fokus w DumpHistory i ConsentSettings; bez testu w przeglądarce — do sprawdzenia ręcznie klawiaturą)

### F4 — Słabo widoczny stan wciśniętego motywu i bieżącej zakładki

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/Topbar.astro:40, 65-69
- **Detail**: Wciśnięty przycisk motywu: `bg-card` na `bg-muted` ≈ 1,15:1 (1.4.11). Bieżąca zakładka: wypełnienie `bg-primary` ≈ 2,6:1 do tła, bez innej wskazówki niż kolor.
- **Fix**: wciśnięty motyw z obrysem `ring`/`border` w kolorze tekstu albo `bg-primary`; bieżąca zakładka z pogrubioną etykietą.
- **Decision**: FIXED (obrys foreground 15:1 / 13,4:1 na muted, pogrubiona bieżąca zakładka; a179956)

### F5 — Stany nieaktywne: przezroczystość w Button, okrągłe pole bez stylu disabled

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/components/ui/button.tsx:10; src/components/today/TodayList.tsx:98; src/components/today/ContinueCard.tsx:69
- **Detail**: `disabled:opacity-50` łamie regułę AGENTS.md „przezroczystość nie na tekście”. Kontrakt F4 planu wymagał `peer-disabled:` dla okrągłego pola — jest tylko kursor; w karcie kontynuacji pola przy limicie wyglądają jak aktywne.
- **Fix**: `disabled:bg-muted disabled:text-muted-foreground` w Button; `disabled:border-border disabled:bg-muted` na okrągłym polu (jak `ManualPick.tsx:61`).
- **Decision**: FIXED (Button bez opacity, okrągłe pola nieaktywne z tłem muted; a179956)

### F6 — `lint:ui` nie łapie części literałów

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: scripts/lint-ui.mjs
- **Detail**: Brak reguł dla składni Tailwind v4 `bg-(--x)`, narzędzi stron (`border-l-red-500`), `ring-offset-*`, `color-mix(`/`hwb(`; hex bez cudzysłowu po `=`.
- **Fix**: dodać regułę `-\(` dla wartości v4, rozszerzyć listę narzędzi i funkcji kolorów; test na próbkach.
- **Decision**: FIXED (lint-ui z testem 20 przypadków; c20058a)

### F7 — Dokumenty zmiany nieaktualne; ścieżki pękną po archiwizacji

- **Severity**: 👁 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: plan.md, plan-brief.md, tokens-joyful.md; AGENTS.md, src/styles/global.css:6, context/research/backlog.md (D2–D4)
- **Detail**: Plan/brief/tokens mówią „PR A ciemny na stałe”, „przełącznik w backlogu”, „bez localStorage”, „Zrzut”, „karty 12 px”, `pb-32`; brief zamienia fazy 3 i 4; numery faz w notatkach. Odwołania do `context/changes/today-ui-contract/…` pękną po przeniesieniu do archiwum.
- **Fix**: przy archiwizacji dopisać do planu sekcję „Stan po wdrożeniu” z listą rozbieżności i przepiąć ścieżki na archiwum.
- **Decision**: FIX AT ARCHIVE (sekcja „Stan po wdrożeniu”, przepięte ścieżki)

### F8 — Reguła rose niejasna

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: AGENTS.md (blok UI), src/components/brand/Squiggle.astro:6
- **Detail**: AGENTS.md: „rose tylko dla usuwania”; plan-brief: „tylko dekoracja i Usuń wszystkie dane”; kod: falka rose pod nagłówkami, rose przy usuwaniu zrzutu.
- **Fix**: AGENTS.md: „rose tylko jako dekoracja (falka, logo) i przy usuwaniu”.
- **Decision**: FIXED (AGENTS.md; a179956)

### F9 — Martwy i powielony kod

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: DumpHistory.tsx:25-26, DeleteAllData.tsx:16-17, Layout.astro:15, src/components/ui/LibBadge.astro, global.css:2, 9 miejsc ze stringiem fokusu
- **Detail**: Zbędna stała `destructive`; komentarz `scroll-pb-40` (jest `scroll-pb-safe-40`); nieużywany `LibBadge`; `tw-animate-css` bez użycia; ten sam string fokusu w 9 plikach.
- **Fix**: usunąć zbędne; `@utility focus-ring` w `global.css` przy następnej zmianie UI.
- **Decision**: FIXED (bez wyciągania wspólnego focus-ring — follow-up; a179956)

### F10 — Motyw przy zablokowanym localStorage

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/theme-toggle.ts:6
- **Detail**: Gdy `localStorage` niedostępny, wybór działa tylko do najbliższej zmiany motywu urządzenia (komentarz obiecuje „do przeładowania”); `theme-toggle.ts` bez testu.
- **Fix**: zmienna modułu z wyborem jako fallback; test DOM później.
- **Decision**: FIXED (fallback z kliknięcia, test atrapy DOM; c20058a)
