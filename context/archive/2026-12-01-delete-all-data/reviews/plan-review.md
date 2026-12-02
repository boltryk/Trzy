<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Usunięcie wszystkich danych

- **Plan**: context/changes/delete-all-data/plan.md
- **Mode**: Deep (weryfikacja kodu lokalnie, bez dodatkowego podagenta)
- **Date**: 2026-12-01
- **Verdict**: SOUND
- **Findings**: 0 critical, 1 warning, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | PASS    |

## Grounding

5/5 paths ✓ (`historia.astro`, `zgoda.astro`, `auth/signin.astro`, `draft.ts`, `DumpHistory.tsx`), 4/4 symbols ✓ (`handleJson`, `clearAllDrafts`, `signOut`, `getUser` w middleware), brief↔plan ✓.

Sprawdzone przy okazji: kaskady `user_id → auth.users` w 4 tabelach; `signOut()` ignoruje 401/403/404 i czyści sesję; middleware używa `getUser()` (serwer), więc usunięte konto wylogowuje się też na innych urządzeniach; lokalny limit `email_sent = 2` dotyczy tylko własnego SMTP, więc smoke z użytkownikiem C go nie przekroczy; smoke dowodzi usunięcia, bo bez niego ponowne logowanie C wróciłoby do konta ze zgodą.

## Findings

### F1 — Kolejność „usuń, potem wyloguj” nie jest testowana

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 1 — 2. Adapter, serwis i testy / 3. Endpoint
- **Detail**: `signOut()` w endpoincie, poza serwisem: testy jednostkowe nie złapią wylogowania przed usunięciem ani wylogowania mimo błędu usuwania.
- **Fix**: `AccountStore` dostaje `signOut()`; serwis woła `deleteAccount`, a `signOut` tylko po sukcesie; testy sprawdzają kolejność, brak `signOut` przy błędzie i 200 mimo błędu `signOut`.
- **Decision**: FIXED (plan: faza 1 punkty 2 i 3, Critical Implementation Details, Testing Strategy)

### F2 — Uprawnienie postgres do auth.users na produkcji niesprawdzone

- **Severity**: ℹ️ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 3 — 3.1
- **Detail**: `security definer` działa z prawami właściciela (`postgres`); lokalny Supabase w CI nie dowodzi uprawnień wersji hosted, a błąd wyszedłby dopiero po merge'u.
- **Fix**: w 3.1 `select has_table_privilege('postgres', 'auth.users', 'DELETE');` → `true` przed merge'em.
- **Decision**: FIXED (plan: faza 3, kryterium 3.1)
