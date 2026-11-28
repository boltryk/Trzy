<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Pierwszy uporządkowany dzień

- **Plan**: context/changes/first-sorted-day/plan.md
- **Scope**: Phase 3 of 5
- **Reviewed phases**: 3
- **Date**: 2026-11-28
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 3 observations

Przegląd bez subagentów (diff `d3dc9de..125f684`, 8 plików).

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

- Kontrakty planu: `POST /api/proposal` (401, zod 1–5000, limit 20 → 429 z komunikatem z planu, do 30 tytułów „Później”, 200 `{ today, later, rejected }`, 503/502, zawsze `ai_runs`) ✓; `POST /api/plan` (ponowna walidacja z `dayKey(now)`, `position`, `rpc("create_plan")`, `{ redirect: "/dzisiaj" }`, 422) ✓.
- Odstępstwa zaakceptowane przez autora: logika w `plan-service.ts` + adapter `plan-store.ts` (punkt 3 planu fazy); dodatkowo 415 dla treści innej niż JSON i 500 przy błędzie zapisu.
- `security.checkOrigin` w Astro domyślnie `true` (`node_modules/astro/dist/core/config/schemas/defaults.js:46`), więc wymóg `application/json` jest drugą warstwą ochrony przed formularzem z obcej strony.
- Logi: jedyny `console.warn` w warstwie API (`plan-service.ts:73`) loguje `{ code }`; break-check „log z całym błędem” czerwony ✓. `service_role` nieużywany ✓.
- Bramki: `npm test` 74/74, lint, `astro check`, build — PASS; `ci` w #25 zielony dla `125f684`. 3.5 potwierdzone przez autora.

## Findings

### F1 — Adapter `plan-store.ts` i endpointy bez testu na prawdziwym Supabase aż do fazy 5

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Success Criteria
- **Location**: src/lib/plan-store.ts:1-54, src/pages/api/proposal.ts, src/pages/api/plan.ts
- **Detail**: Testy jednostkowe idą przez `FakeStore`, więc błąd w nazwie kolumny, w `count: "exact", head: true` albo w parametrach `rpc("create_plan")` wyjdzie dopiero w smoke (faza 5) albo ręcznie przy 4.5. Faza 4 zbuduje ekrany na endpointach, których nikt jeszcze nie wywołał na bazie.
- **Fix A ⭐ Recommended**: W fazie 4, przy poprawianiu smoke po zmianie tras, dodać `AI_PROVIDER=mock` do joba `smoke` i dwa kroki API: `POST /api/proposal` z `SAMPLE_DUMP` (200, 3 dziś, `rejected: 0`) oraz `POST /api/plan` (200, `/dzisiaj`). Faza 5 dokłada tylko ekran `/dzisiaj` i izolację A/B.
  - Strength: Adapter i RLS sprawdzone na prawdziwym Supabase, zanim powstanie UI; zgodne z F3 z przeglądu fazy 2.
  - Tradeoff: Przesuwa część zakresu fazy 5 do fazy 4; faza 4 trochę rośnie.
  - Confidence: HIGH — smoke już loguje użytkownika przez Mailpit i ma sesję w cookies.
  - Blind spot: Nie sprawdzono, jak `astro preview` w CI czyta `AI_PROVIDER` (`.env` vs `.dev.vars`).
- **Fix B**: Zostawić według planu (smoke API w fazie 5).
  - Strength: Bez zmiany planu.
  - Tradeoff: Błąd adaptera wyjdzie po zbudowaniu ekranów.
  - Confidence: MED.
  - Blind spot: j.w.
- **Decision**: FIXED (Fix A) — zadanie dla fazy 4 w `follow-ups/review-fixes.md` (smoke: `AI_PROVIDER=mock` + `POST /api/proposal` i `POST /api/plan`)

### F2 — Treść żądania bez limitu rozmiaru przed `request.json()`

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/api-request.ts:28-32
- **Detail**: Limit 5000 znaków sprawdza zod dopiero po sparsowaniu całego JSON-a; żądanie z kilkoma MB treści zużyje CPU Workera na samo parsowanie.
- **Fix**: Przed `request.json()` odrzucić `Content-Length` > 64 KB odpowiedzią 413.
- **Decision**: FIXED — `Content-Length` > 64 KB → 413 przed `request.json()`; bez testu jednostkowego (`api-request.ts` importuje `astro:env`)

### F3 — Nieoczekiwany błąd w `runProposal` omija `ai_runs`

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/plan-service.ts:113-115
- **Detail**: Błąd inny niż `InvalidProposalError`/`AIProviderError` jest rzucany dalej przed zapisem `ai_runs`, więc takie wywołanie modelu nie liczy się do limitu, a w logach Workera ląduje nieobsłużony wyjątek.
- **Fix**: Traktować go jak `error`: zapisać wiersz `outcome: "error"`, zalogować `plan.proposal.failed` z samą nazwą błędu i zwrócić 500.
- **Decision**: FIXED — nieoczekiwany błąd: wiersz `ai_runs` z `outcome: "error"`, log `plan.proposal.failed { name }`, 500; test i break-check czerwony

### F4 — Komunikaty bramek mówią o „porządkowaniu” także przy „Biorę to”

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/api-request.ts:17, 25
- **Detail**: `/api/plan` przy braku sesji odpowiada „Zaloguj się, żeby uporządkować dzień.”, a przy braku Supabase „Porządkowanie jest chwilowo niedostępne…”, choć użytkownik kliknął „Biorę to” (lekcja „Nazywaj każdy element interfejsu jego akcją”).
- **Fix**: `handleJson` przyjmuje komunikaty dla 401/503 od endpointu; `/api/plan` dostaje „Zaloguj się, żeby zapisać plan.” i „Zapisywanie planu jest chwilowo niedostępne.”
- **Decision**: FIXED — `handleJson` przyjmuje `GateMessages`; `/api/plan`: „Zaloguj się, żeby zapisać plan.” / „Zapisywanie planu jest chwilowo niedostępne.”; bez testu jednostkowego
