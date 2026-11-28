# Działania z przeglądów: first-sorted-day

## Z przeglądu fazy 1 (`reviews/impl-review-phase-1.md`)

- **F3 → faza 3 (`src/pages/api/plan.ts`, `src/pages/api/proposal.ts`)**: z błędu Supabase/RPC logować wyłącznie `code` (i ewentualnie `status`), wzorzec z #15; nigdy `message`, `details` ani całego obiektu błędu. Endpointy używają klienta z sesją użytkownika (`createClient(headers, cookies)`), nigdy `service_role`: tylko przy RLS Postgres ukrywa `DETAIL: Failing row contains (…)` z treścią zrzutu. Sprawdzić przy przeglądzie fazy 3 (kryterium 3.5).
- **F1 → S-08 (`delete-all-data`)**: `ai_runs` nie ma polityk `update`/`delete`; usuwanie danych użytkownika musi objąć `ai_runs` kaskadą z `auth.users` albo osobną funkcją.
