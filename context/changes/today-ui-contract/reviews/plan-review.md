<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Kontrakt UI Calm Focus dla widoku Dzisiaj

> **Dotyczy poprzedniej wersji planu (Calm Focus, `b41036a`).** Plan przepisany 3.12 na kierunek Joyful (Amie); poprawki F1–F6 przeniesione do nowej wersji. Nowa wersja czeka na ponowny `/10x-plan-review`.

- **Plan**: context/changes/today-ui-contract/plan.md
- **Mode**: Deep
- **Date**: 2026-12-03
- **Verdict**: REVISE → SOUND (po triage: 6/6 FIXED)
- **Findings**: 0 critical · 4 warnings · 2 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

8/8 paths ✓, symbols 3/4 (`AlertCircle` ✗ → `CircleAlert`), brief↔plan ✓. Weryfikacja kodu: jeden podagent (HEAD 881dab8) — `Button` używany tylko w `SubmitButton.tsx:15-19` bez `size`; brak testów jednostkowych na klasach; smoke bez asercji na kolorach, „Cofnij”, „Odśwież”, `aria-current`; strony logowania mają `text-white` na wewnętrznej karcie.

## Findings

### F1 — „404 na produkcji” bez strażnika i bez sprawdzenia na Workerze

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Blind Spots
- **Location**: Faza 3, kryterium 3.1
- **Detail**: Test negatywny z odłożonym wyborem metody. Lekcja nr 7 (strażnik w tym samym przebiegu) i nr 4 (prawdziwe zapytanie na wdrożeniu). Job smoke działa na buildzie produkcyjnym (`ci.yml:50-55`) i ma kroki 200/302 (`smoke.mjs:370-373`).
- **Fix**: krok smoke „dev states page is hidden in production → 404” po istniejącym kroku z 200 (strażnik); ręcznie 200 w `npm run dev`; po wdrożeniu `curl` na produkcję → 404.
  - Strength: automat w każdym PR, ten sam mechanizm co reszta smoke.
  - Tradeoff: +1 krok smoke i +1 krok ręczny po wdrożeniu.
  - Confidence: HIGH — smoke już tak sprawdza trasy.
  - Blind spot: None significant.
- **Decision**: FIXED (krok smoke po `"signin page renders"`, kroki ręczne 3.7 i 3.8)

### F2 — Ikona AlertCircle nie istnieje w zainstalowanym lucide-react

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 3, „Stany w wyspie”; brief
- **Detail**: W lucide-react 1.x ikona nazywa się `CircleAlert` (`node_modules/lucide-react/dist/lucide-react.d.ts:5034`).
- **Fix**: `AlertCircle` → `CircleAlert` w planie (w briefie nazwa ikony nie występuje).
- **Decision**: FIXED

### F3 — Kroki ręczne „po merge'u” zablokują pauzę po fazach 1 i 2

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Progress 1.6, 2.6
- **Detail**: `/10x-implement` pauzuje po fazie na kroki ręczne; 1.6 i 2.6 są wykonalne dopiero po merge'u PR (po fazie 4). Precedens: F4 z przeglądu planu S-04.
- **Fix**: oznaczyć 1.6 i 2.6 jako „po merge'u, po fazie 4” w Implementation Note faz 1–2.
- **Decision**: FIXED (także 3.8)

### F4 — Ograniczenia smoke dla karty pozycji nie są w kontrakcie fazy 2

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Faza 2, „Wyspa”
- **Detail**: Smoke wymaga elementu `<li>` z `data-testid`/`data-item-id`/`data-status` w znaczniku otwierającym, bez zagnieżdżonego `<li>` (`smoke.mjs:111, 328-331`), i tytułu dokładnie raz w treści karty (`smoke.mjs:120`).
- **Fix**: dopisać do kontraktu: `<li>` zostaje, ikony `aria-hidden` bez tekstu, tytuł raz w karcie, „Odśwież” poza kartami.
- **Decision**: FIXED

### F5 — Reguła „bieżącej strony” w pasku niedookreślona

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 2, „Pasek nawigacji”
- **Detail**: `trailingSlash` nieustawione, więc `/dzisiaj/` też serwuje stronę; „/” nie może pasować do każdej ścieżki.
- **Fix**: obciąć końcowy „/” z `pathname`; „/” tylko dokładnie, pozostałe `href === path`.
- **Decision**: FIXED

### F6 — Zwrot Response z frontmattera strony to nowy wzorzec w repo

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architectural Fitness
- **Location**: Faza 3, kitchen-sink
- **Detail**: Działa przy `output: "server"` (`astro.config.mjs:11`), ale nie ma precedensu w `src/pages`; kliknięcia w kitchen-sinku wołają prawdziwe `PATCH /api/items` (401/404) i pokażą stan błędu.
- **Fix**: komentarz w stronie: dlaczego `Response` 404 i że błąd po kliknięciu jest zamierzony (stan „error”).
- **Decision**: FIXED
