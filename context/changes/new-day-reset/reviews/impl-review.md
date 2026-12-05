<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Nowy dzień o 4:00 bez zaległości (S-05)

- **Plan**: context/changes/new-day-reset/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-12-05
- **Verdict**: NEEDS ATTENTION → po triage: F1, F3, F5, F6 FIXED; F2 ACCEPTED; F4 FOLLOW-UP
- **Findings**: 0 critical · 3 warnings · 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kryteria automatyczne na `main` `f861fe9` (lokalnie 5.12): lint, `lint:ui` 0, `astro check` 0, testy 264/264, build; CI na `main`: `ci`, `smoke` (pgTAP 30/30, smoke 82/0), `deploy` zielone. Dwóch recenzentów (zgodność z planem; bezpieczeństwo, jakość, wzorce), ustalenia zweryfikowane w kodzie. Bez zastrzeżeń: `take_for_today` (`security invoker`, RLS, 404 przed 409, blokada `for update`), reguła 1 na prześledzonych ścieżkach, trigger `done_at` bez regresji, logi tylko z kodem (reguła 6).

## Findings

### F1 — Limit 20 w sekcji terminów może ukryć termin na dziś

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/today-plan.ts:10, 169-177
- **Detail**: Zapytanie terminów: `active`, `is_hard`, `due_date <= day`, `order due_date asc`, `limit 20`, bez rozstrzygania remisu. Minione twarde terminy nie wygasają (reguła 2), więc przy ponad 20 zaległych pozycja z terminem na dziś wypada i nie ma jej nigdzie (reguła 7). Wzorzec był wcześniej, ale S-05 poszerzył pulę o pozycje `today` spoza planu.
- **Fix A ⭐ Recommended**: osobne zapytanie dla terminów na dziś + dotychczasowe dla minionych, `id` jako tie-break, test z ponad 20 zaległymi i jedną na dziś
  - Strength: termin na dziś zawsze widoczny niezależnie od zaległości.
  - Tradeoff: czwarte zapytanie (równolegle, mały koszt).
  - Confidence: HIGH — prosta zmiana w `loadDay` i test czystej funkcji.
  - Blind spot: minione ponad limit dalej ukryte do S-06.
- **Fix B**: follow-up do S-06 (przegląd „Później”), bez zmiany teraz
  - Strength: zero zmian przed uploadem.
  - Tradeoff: reguła 7 może pęknąć przy dużej liczbie zaległych terminów.
  - Confidence: MEDIUM — realnie rzadkie u jednego użytkownika.
  - Blind spot: brak danych o liczbie zaległych terminów na produkcji.
- **Decision**: FIXED via Fix A (osobne zapytanie na dziś bez limitu, minione z tie-breakiem id, test loadDay na atrapie PostgREST; 4f79a6f)

### F2 — Deduplikacja tytuł+termin ukrywa inną pozycję

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/today-plan.ts:93-118
- **Detail**: `dueFromLater` pomija pozycję, gdy tytuł (bez wielkości liter) i termin są takie jak w planie albo we wcześniejszej pozycji, także gdy pozycja w planie jest zrobiona. Dwie różne sprawy „Zapłać rachunek” na dziś: druga nie jest widoczna (reguła 7). Zachowanie z `b9c0116` (proposal-quality), S-05 poszerzył jego zasięg.
- **Fix A ⭐ Recommended**: zapisać jako świadomą decyzję i follow-up (deduplikacja ma usuwać ten sam termin zaproponowany ponownie przez model); rozwiązanie razem z S-06
  - Strength: zgodne z pierwotnym celem deduplikacji, brak ryzyka przed uploadem.
  - Tradeoff: rzadki przypadek dwóch różnych spraw o identycznym tytule i dacie zostaje.
  - Confidence: MEDIUM — zależy od tego, jak często model powtarza tytuły.
  - Blind spot: brak danych produkcyjnych o duplikatach.
- **Fix B**: deduplikować tylko wewnątrz „Później”, nigdy względem planu
  - Strength: żadna aktywna pozycja nie znika z powodu pozycji w planie.
  - Tradeoff: wraca dublowanie, które `b9c0116` usuwał (ten sam termin w planie i w terminach).
  - Confidence: MEDIUM.
  - Blind spot: wpływ na smoke („każdy tytuł raz”).
- **Decision**: ACCEPTED via Fix A (decyzja autora 5.12: deduplikacja usuwa ten sam termin zaproponowany ponownie; dwie różne sprawy o identycznym tytule i dacie — follow-up do S-06)

### F3 — Lustro TS↔SQL: `localeCompare` na znacznikach czasu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/lib/today-plan.ts:57-63
- **Detail**: `"…12:00:00+00:00".localeCompare("…12:00:00.5+00:00")` = 1, a w czasie jest odwrotnie (Postgres obcina zera ułamka). Dwa plany w tej samej sekundzie: TS i `take_for_today` mogą wybrać inne grupy (karta widoczna, a 409/404).
- **Fix**: porównywać `Date.parse` (lub `<`/`>` na znormalizowanych wartościach), test z ułamkiem sekundy.
- **Decision**: FIXED (Date.parse w planOrder, test z ułamkiem sekundy; fab8494)

### F4 — Grupa planu bywa rozdzielona w zapytaniu poprzedniego planu

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/lib/today-plan.ts:178-188
- **Detail**: Po „Weź na dziś” w części pozycji grupa `(day_key, dump_id)` ma różne `planned_at`; komentarz „sortowanie trzyma grupę w jednym ciągu” bywa fałszywy, a przy limicie 30 możliwa utrata pozycji w rzadkiej sekwencji.
- **Fix**: po wyborze najnowszej grupy doczytać ją po `(day_key, dump_id)` albo poprawić komentarz i dodać follow-up.
- **Decision**: FOLLOW-UP (follow-ups/review-fixes.md)

### F5 — Smoke: `includes("UPDATE 1")`

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:386
- **Detail**: Przepuszcza też „UPDATE 10–19”.
- **Fix**: `/^UPDATE 1$/m`.
- **Decision**: FIXED (`/^UPDATE 1$/m`; fab8494)

### F6 — Kursor „czekaj” na polach przy limicie

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/today/ContinueCard.tsx:67
- **Detail**: Pola nieaktywne przy limicie 3 dziedziczą `disabled:cursor-wait` z `ItemCard` (przeznaczone dla „w trakcie”).
- **Fix**: `disabled:cursor-not-allowed` w karcie kontynuacji, gdy powodem jest limit.
- **Decision**: FIXED (cursor-not-allowed przy limicie; fab8494)
