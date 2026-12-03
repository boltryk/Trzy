<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Odhaczanie zrobionych pozycji w „Dzisiaj” i cofanie ostatniej akcji

- **Plan**: context/changes/today-done-and-undo/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-12-03
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Automated (3.12, na kodzie z `main` 41d86d5): `npm test` 232/232, lint, `astro check` 0 errors, build, `node --check scripts/smoke.mjs` ✅. Smoke w CI: wniosek z udanego deployu (`needs: [ci, smoke]`). Manual: test autora na telefonie i `wrangler tail` 3.12 ✅; 2.4 częściowo (jedna pozycja na dziś).

## Findings

### F1 — Filtr statusu w magazynie bez testu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/lib/items-store.ts (`.in("status", SWITCHABLE)`)
- **Detail**: `FakeStore` w `items.test.ts` sam odtwarza filtr, więc test 404 dla `dismissed` dowodzi atrapy, nie zapytania. Smoke nie tworzy pozycji `dismissed`. Znana luka, opisana w planie i PR.
- **Fix**: Test SQL w S-05 (pozycja `dismissed` → `UPDATE` 0 wierszy, ze strażnikiem `active` → 1 wiersz).
- **Decision**: ACCEPTED — przeniesione do S-05 (follow-ups/review-fixes.md)

### F2 — Dwa szybkie dotknięcia w tym samym takcie mogą wysłać dwa PATCH

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/today/TodayList.tsx:87-92
- **Detail**: `change()` czyta `state.pending` z bieżącego renderu; dwa zdarzenia przed ponownym renderem przejdą sprawdzenie i wyślą dwa żądania (reducer zablokuje tylko drugi `start`). Wynik zwykle ten sam (idempotentny), ale gdy jedno żądanie padnie, a drugie przejdzie, ekran może wrócić do starego stanu przy `done` w bazie.
- **Fix**: Blokada w `useRef<Set<string>>` ustawiana synchronicznie przed `fetch`.
- **Decision**: FIXED — blokada useRef w TodayList.tsx

### F3 — formatDue zależy od strefy i ICU Workera

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/today/TodayList.tsx:11-12
- **Detail**: `toLocaleDateString("pl-PL")` renderowane na serwerze (UTC) i w przeglądarce; południe chroni przed zmianą dnia, ale to jedyne wywołanie zależne od lokalizacji w renderze wyspy (ryzyko ostrzeżenia hydracji).
- **Fix**: Dodać `timeZone: "Europe/Warsaw"` w opcjach formatowania.
- **Decision**: FIXED — timeZone: "Europe/Warsaw" w formatDue

### F4 — today-undo.ts spoza listy plików planu

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/lib/today-undo.ts, src/lib/today-undo.test.ts
- **Detail**: Czysty reducer kolejności cofania; zgodny z intencją planu (Critical Implementation Details), pozwala testować bez Playwright; opisany w AGENTS.md.
- **Fix**: Brak zmian — uznać za uzasadnione.
- **Decision**: DISMISSED — uzasadnione (reducer z planu, testowalny bez Playwright)

### F5 — Zduplikowany typ ItemStatus

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/items.ts, src/lib/today-undo.ts
- **Detail**: Ten sam typ w dwóch plikach; import `items.ts` do wyspy wciągnąłby zod do bundla klienta, stąd kopia. Ryzyko rozjazdu przy dodaniu statusu.
- **Fix**: Wydzielić typ do małego modułu bez zależności (np. `src/lib/item-status.ts`) przy najbliższej zmianie statusów (S-05).
- **Decision**: ACCEPTED — przeniesione do S-05 (follow-ups/review-fixes.md)
