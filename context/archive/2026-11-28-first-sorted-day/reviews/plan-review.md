<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Pierwszy uporządkowany dzień

- **Plan**: context/changes/first-sorted-day/plan.md
- **Mode**: Deep (weryfikacja w kodzie bez subagenta)
- **Date**: 2026-11-28
- **Verdict**: REVISE → SOUND po poprawkach
- **Findings**: 1 critical, 2 warnings, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | WARNING |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | FAIL    |

## Grounding

9/9 ścieżek ✓; symbole: `PROTECTED_ROUTES` + `startsWith` (`src/middleware.ts:4,18`) ✓, `context.redirect("/")` po zalogowaniu (`src/pages/api/auth/confirm.ts:42`) ✓, `envField.enum` dostępne ✓; smoke odwołuje się do `/` i `/dashboard` (`scripts/smoke.mjs:66,67,82,88,95`); brief↔plan ✓; Progress 26/26 ✓.

## Findings

### F1 — Faza 4 psuje smoke, który poprawia dopiero faza 5

- **Severity**: ❌ CRITICAL
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 4 (Trasy i layout) i Faza 5 (Smoke)
- **Detail**: Faza 4 usuwa `/dashboard` i chroni `/`, a `scripts/smoke.mjs:66` oczekuje `/` → 200, a kroki 67, 82, 88, 95 używają `/dashboard`. Po pushu fazy 4 job `smoke` w PR będzie czerwony, a kryteria fazy 4 tego nie sprawdzają; poprawka smoke jest dopiero w fazie 5.
- **Fix**: Przenieść do fazy 4 zmianę istniejących kroków smoke (`/` bez sesji → 302, `/dashboard` → `/dzisiaj`) i dodać kryterium „W PR job `smoke` jest zielony”; faza 5 dodaje tylko nowe kroki przepływu zrzut → plan.
- **Decision**: FIXED

### F2 — Brak kroku migracji produkcyjnej bazy przed merge'em

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: End-State Alignment
- **Location**: Faza 5, Migration Notes
- **Detail**: Migration Notes mówią o `supabase db push` „przed testem 5.5”, ale żadna faza ani wiersz Progress tego nie zawiera. Merge do `main` od razu wdraża kod (job `deploy`), który czyta `items` i `ai_runs`; bez migracji na produkcji `/` i „Uporządkuj” padną.
- **Fix**: Dodać w fazie 5 kryterium ręczne przed testem na produkcji: „Autor stosuje migrację na produkcyjnym Supabase (SQL Editor albo `npx supabase db push`) przed merge'em PR”, z kolejnością: migracja → sekrety → merge → test.
  - Strength: Kolejność jak przy F-01/D16: najpierw infrastruktura, potem kod, który jej potrzebuje.
  - Tradeoff: Kolejna bramka ręczna po stronie autora.
  - Confidence: HIGH — auto-deploy po merge'u działa od #12.
  - Blind spot: Nie sprawdzono, czy `supabase db push` z Windowsa autora działa bez dodatkowej konfiguracji (link do projektu).
- **Decision**: FIXED

### F3 — Brak testu izolacji danych użytkowników (RLS)

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Blind Spots
- **Location**: Faza 5 (Smoke), Testing Strategy
- **Detail**: `idea-brief.md` (Kontrola dostępu) i FR-002 wymagają testu „użytkownik A nie widzi danych B”; kontrola dostępu jest wymaganiem certyfikacji. Plan testuje jednego użytkownika; błąd w polityce RLS przejdzie niezauważony.
- **Fix**: W smoke po planie użytkownika A zalogować drugiego użytkownika B i sprawdzić, że `/dzisiaj` B nie zawiera tytułów A.
  - Strength: Dowód FR-002 na prawdziwym Supabase z migracją, bez nowych narzędzi.
  - Tradeoff: Smoke dłuższy o drugie logowanie (Mailpit).
  - Confidence: HIGH — smoke już loguje użytkownika przez Mailpit.
  - Blind spot: Nie sprawdza zapisu B do danych A (tylko odczyt).
- **Decision**: FIXED

### F4 — AGENTS.md i .env.example nie znają nowych tras i zmiennych

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: brak w żadnej fazie
- **Detail**: Po S-01 `AGENTS.md` nadal wymieni `PROTECTED_ROUTES` bez nowych tras i nie powie o `AI_PROVIDER`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`; `.env.example` też nie. To ten sam rodzaj dryfu co w #14.
- **Fix**: Dodać w fazie 5 aktualizację `AGENTS.md` (trasy, zmienne AI, istniejące migracje) i `.env.example` (nowe zmienne bez wartości).
- **Decision**: FIXED
