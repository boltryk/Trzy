<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Pierwszy uporządkowany dzień

- **Plan**: context/changes/first-sorted-day/plan.md
- **Scope**: Phase 1 of 5
- **Reviewed phases**: 1
- **Date**: 2026-11-28
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 2 observations

Przegląd bez subagentów (diff fazy: 1 plik kodu, 128 linii). Dowody z lokalnego PostgreSQL 16 z atrapą `auth.users`/`auth.uid()` oraz z joba `smoke` w #25.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Grounding

- Pliki planu ↔ diff `95787dd..HEAD`: migracja ✓; `plan.md`, `change.md`, `roadmap.md` — zmiany stanu wymagane przez `/10x-implement`.
- Dodatki względem kontraktu planu (EXTRA, nieszkodliwe, opisane w #25): złożony klucz `(dump_id, user_id)` (decyzja autora), indeks `items (user_id, day_key)`, `default auth.uid()`, `not null` w kolumnach z `check`, `search_path = ''`, `revoke execute … from anon`.
- Bramki: `npm run lint` PASS, `npm test` PASS (9/9), job `smoke` w #25 SUCCESS (migracja zastosowana na lokalnym Supabase). Ręczne 1.4 potwierdzone przez autora w sesji.

## Findings

### F1 — Użytkownik może skasować własne `ai_runs` i obejść dzienny limit

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261128181000_first_sorted_day.sql:80-83
- **Detail**: Plan kazał dać każdej tabeli polityki select/insert/update/delete. Dla `ai_runs` to luka w planie: tabela jest licznikiem limitu 20 uporządkowań dziennie (ochrona kosztu). Klucz `anon` jest publiczny, a JWT użytkownika siedzi w jego cookie, więc zalogowany użytkownik może zawołać PostgREST bezpośrednio i zrobić `delete from ai_runs` albo przestawić `day_key` przez `update`. Sprawdzone: `authenticated` skasował własny wiersz (`skasowane = 1`).
- **Fix A ⭐ Recommended**: Zostawić dla `ai_runs` tylko polityki `select` i `insert`; usunięcie danych (S-08) przez kaskadę z `auth.users` albo osobną funkcję.
  - Strength: Licznik staje się „tylko do dopisywania”, jak tabela audytowa; limit egzekwuje baza, a nie dobra wola klienta.
  - Tradeoff: S-08 musi usuwać `ai_runs` inną drogą niż zwykły `delete` klienta.
  - Confidence: HIGH — zachowanie sprawdzone na bazie; endpoint z fazy 3 tylko wstawia i liczy.
  - Blind spot: Nie zdecydowano jeszcze, czy S-08 usuwa konto, czy tylko dane.
- **Fix B**: Zostawić cztery polityki i zaakceptować ryzyko.
  - Strength: Zgodność z planem i prostsze S-08.
  - Tradeoff: Limit kosztu da się obejść jednym zapytaniem.
  - Confidence: MEDIUM — wymaga technicznego użytkownika, ale klucz i JWT są dostępne w przeglądarce.
  - Blind spot: Brak limitu po stronie OpenRoutera na klucz.
- **Decision**: FIXED (Fix A) — usunięte polityki `ai_runs_update_own` i `ai_runs_delete_own`; sprawdzone: `delete` = 0, `update` = 0, `insert`/`select` działają

### F2 — Bezpośredni zapis do `items` omija walidator (limit 3, `source_text`)

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261128181000_first_sorted_day.sql:72-73, 95-131
- **Detail**: `create_plan` jest `security invoker`, więc wymaga polityki `insert` na `items`; ta sama polityka pozwala użytkownikowi wstawić przez PostgREST dowolną liczbę pozycji „today”, z pominięciem walidatora. Dotyczy wyłącznie jego danych, a reguła 1 chroni przed modelem, nie przed właścicielem; w bazie nie ma jednak drugiej linii obrony dla „najwyżej 3”.
- **Fix**: W `create_plan` odrzucić `p_items` z więcej niż 3 pozycjami `bucket = 'today'` (jedno `if` przed insertem).
- **Decision**: FIXED — `if` w `create_plan` odrzuca więcej niż 3 pozycje `today`; sprawdzone: 4 → błąd 22023, 3 + 1 later → zapis

### F3 — Szczegóły błędów Postgresa zawierają treść wiersza poza RLS

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261128181000_first_sorted_day.sql:5-10 (faza 3: `src/pages/api/plan.ts`)
- **Detail**: Naruszenie `check` zwraca `DETAIL: Failing row contains (…, <treść zrzutu>)`, gdy wołający omija RLS (sprawdzone jako `postgres`). Jako `authenticated` z RLS Postgres ukrywa ten szczegół (sprawdzone), więc `security invoker` chroni też logi. Gdyby faza 3 logowała cały obiekt błędu z RPC albo użyła klienta `service_role`, treść zrzutu trafiłaby do logów Cloudflare (reguła 6).
- **Fix**: W fazie 3 logować z błędu RPC wyłącznie `code` (wzorzec z #15), nigdy `message`/`details`; nie używać `service_role` w endpointach.
- **Decision**: FIXED — warunek dla fazy 3 i S-08 w `follow-ups/review-fixes.md`
