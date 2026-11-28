# Działania z przeglądów: first-sorted-day

## Z przeglądu fazy 1 (`reviews/impl-review-phase-1.md`)

- **F3 → faza 3 (`src/pages/api/plan.ts`, `src/pages/api/proposal.ts`)**: z błędu Supabase/RPC logować wyłącznie `code` (i ewentualnie `status`), wzorzec z #15; nigdy `message`, `details` ani całego obiektu błędu. Endpointy używają klienta z sesją użytkownika (`createClient(headers, cookies)`), nigdy `service_role`: tylko przy RLS Postgres ukrywa `DETAIL: Failing row contains (…)` z treścią zrzutu. Sprawdzić przy przeglądzie fazy 3 (kryterium 3.5).
- **F1 → S-08 (`delete-all-data`)**: `ai_runs` nie ma polityk `update`/`delete`; usuwanie danych użytkownika musi objąć `ai_runs` kaskadą z `auth.users` albo osobną funkcją.

## Z przeglądu fazy 2 (`reviews/impl-review-phase-2.md`)

- **F3 → faza 4 (krok 4.5) i faza 5 (smoke)**: `AI_PROVIDER=mock` zwraca stałe pozycje scenariusza `valid`, które cytują `SAMPLE_DUMP` z `src/lib/ai/mock-provider.ts`. Smoke i ręczny test na telefonie wklejają dokładnie `SAMPLE_DUMP`; smoke sprawdza w odpowiedzi `/api/proposal` `rejected: 0` i 3 pozycje na dziś. Inny tekst da puste listy (wszystko odrzucone), co wygląda jak błąd.

## Z przeglądu fazy 3 (`reviews/impl-review-phase-3.md`)

- **F1 (Fix A) → faza 4, razem z poprawką smoke po zmianie tras**: w jobie `smoke` (`.github/workflows/ci.yml`) ustawić `AI_PROVIDER=mock` w `.env`/`.dev.vars` przed buildem; w `scripts/smoke.mjs` po zalogowaniu dodać dwa kroki: `POST /api/proposal` z `SAMPLE_DUMP` (200, 3 pozycje na dziś, `rejected: 0`) i `POST /api/plan` z tymi pozycjami (200, `redirect: "/dzisiaj"`). Cel: adapter `src/lib/plan-store.ts`, RLS i `create_plan` sprawdzone na prawdziwym Supabase, zanim faza 4 zbuduje na nich ekrany. Faza 5 dokłada tylko ekran `/dzisiaj` w smoke i izolację A/B.

## Z implementacji fazy 4 (luka znaleziona przy kroku 4)

- **Reguła 1 przy wielu planach jednego dnia → wycinek z resetem dnia albo S-02**: `create_plan` pilnuje limitu 3 pozycji „today” w jednym wywołaniu. Dwa „Biorę to” tego samego dnia zostawiają w `items` 6 aktywnych pozycji `today` z tym samym `day_key`. Decyzja autora (2026-11-28, wariant A): `/dzisiaj` pokazuje tylko najnowszy plan dnia (`src/lib/today-plan.ts`, `latestPlan`), a smoke sprawdza to dwoma zapisami. W bazie dane są niespójne: starsze pozycje „today” nie trafiają do „Później”. Odrzucone warianty: przenoszenie w `create_plan` (łamie regułę 7 dla `is_hard`) i blokada drugiego planu (409, brak „drugiego podejścia”). Do rozstrzygnięcia: przenosić starsze pozycje do „Później” z potwierdzeniem dla `is_hard` (S-02) albo przy resecie dnia.
- **Warunek przed pierwszym testerem (F2 z przeglądu fazy 4, decyzja autora: Fix A)**: do tego czasu twardy termin z wcześniejszego planu tego samego dnia znika z widoku po kolejnym „Biorę to” — nie ma go ani w „Dzisiaj”, ani w „Później” (reguła 7). Rozstrzygnąć w S-02 albo w wycinku z resetem dnia, razem z S-09 i decyzją o `token_hash`; dopisać do ryzyk w `handoff.md` przy najbliższej aktualizacji.
