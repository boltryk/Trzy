<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Odhaczanie zrobionych pozycji w „Dzisiaj” i cofanie ostatniej akcji

- **Plan**: context/changes/today-done-and-undo/plan.md
- **Mode**: Deep
- **Date**: 2026-12-02
- **Verdict**: REVISE → SOUND (po poprawkach)
- **Findings**: 1 critical, 2 warnings, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | FAIL    |

## Grounding

Grounding: 8/8 paths ✓ (nowe pliki jeszcze nie istnieją, zgodnie z planem), 3/3 symbols ✓ (`StoreError` w `src/lib/plan-service.ts:37-42`, `MAX_TODAY`, `items_update_own`), brief↔plan ✓

## Findings

### F1 — Wyspa React rozwali istniejący krok smoke

- **Severity**: ❌ CRITICAL
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — Success Criteria (smoke dalej widzi 3 karty)
- **Detail**: `todayShowsLatestPlan` (`scripts/smoke.mjs:109-120`) wymaga, żeby każdy tytuł wystąpił w całym HTML dokładnie raz. Astro serializuje propsy wyspy do `<astro-island props="…">` (tytuły drugi raz), a planowany `aria-label „Zrobione: {tytuł}”` dodałby trzeci. Plan nie przewidywał zmiany kroku, więc CI byłoby czerwone.
- **Fix**: W fazie 2 liczyć tytuły tylko wewnątrz kart `today-item`; nazwa dostępna przez `aria-labelledby`.
- **Decision**: FIXED

### F2 — Krok „B dostaje 404” przed zalogowaniem B

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 3 — Kroki smoke
- **Detail**: Plan wstawiał wszystkie kroki zaraz po „today shows 3 items”, a B loguje się dopiero później. B anonimowy dostałby 401, nie 404 — test przechodziłby z niewłaściwego powodu (lekcja nr 7).
- **Fix**: Kroki A po „3 items”; krok B (404), strażnik i cofnięcie obok „user B cannot delete dump of A”, przed usunięciem zrzutów A.
- **Decision**: FIXED

### F3 — Wyścig przy szybkim podwójnym kliknięciu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 2 — TodayList.tsx, Critical Implementation Details
- **Detail**: Dwa szybkie kliknięcia z odpowiedziami w odwrotnej kolejności zostawiają ekran `done` przy `active` w bazie; plan opisywał kolejność tylko dla „Cofnij”.
- **Fix**: Pole (i „Cofnij” dla tej pozycji) nieaktywne do powrotu żądania (`pending` per `itemId`).
- **Decision**: FIXED

### F4 — Testy ręczne fazy 2 wykonalne dopiero na produkcji

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — Manual Verification
- **Detail**: Brak lokalnego Supabase u autora i w sesji; bramka ręczna po fazie 2 nie jest wykonalna przed merge'em.
- **Fix**: Zapisać, że 2.3–2.7 idą razem z 3.3 na produkcji po merge'u; przed merge'em CI i przegląd PR w porcjach.
- **Decision**: FIXED
