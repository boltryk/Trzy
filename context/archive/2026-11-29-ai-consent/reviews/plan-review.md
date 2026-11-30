<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Zgoda na przetwarzanie zrzutów przez AI

- **Plan**: context/changes/ai-consent/plan.md
- **Mode**: Deep (krok 3 w głównym kontekście: zakres kilku plików, twierdzenia sprawdzone odczytem kodu)
- **Date**: 2026-11-29
- **Verdict**: SOUND
- **Findings**: 0 critical, 1 warning, 3 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | PASS    |
| Plan Completeness     | WARNING |

## Grounding

Grounding: 7/7 ścieżek ✓ (`plan-service.ts`, `api/proposal.ts`, `DumpFlow.tsx`, `index.astro`, `middleware.ts`, `smoke.mjs`, `AGENTS.md`; nowe: migracja, `consent.ts`, `consent-store.ts`, `api/consent.ts`, `zgoda.astro`, komponenty `consent/`), symbole ✓ (`runProposal`, `ProposalDeps` bez innych wywołujących poza `proposal.ts` i testami; `handleJson` zwraca `result.body` w całości, więc `code: "consent_required"` dotrze do klienta; jeden helper `deps()` w `plan-service.test.ts`), `index.astro` dziś bez klienta Supabase (dojdzie jak w `historia.astro`), brief↔plan ✓, Progress↔fazy ✓ (6/5/6).

## Findings

### F1 — Ponowna zgoda po zmianie wersji zostawia starą datę

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 1, zmiany 1–2 (migracja, `supabaseConsentStore.accept`)
- **Detail**: `accepted_at default now()` działa tylko przy INSERT. Ponowna zgoda po podbiciu wersji to UPDATE istniejącego wiersza (upsert), więc `accepted_at` zostałby z poprzedniej wersji: `/zgoda` pokazałaby złą datę, a zapis nie mówiłby, kiedy zgodzono się na bieżącą treść.
- **Fix**: Kontrakt `accept`: upsert jawnie ustawia `version` i `accepted_at` (czas serwera Workera, nie przeglądarki).
- **Decision**: FIXED

### F2 — Odmowy B sprawdzane przed pozytywnym strażnikiem A

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Faza 3, zmiana 1 (smoke)
- **Detail**: „/zgoda B: Nie wyrażono zgody” było sprawdzane, zanim smoke potwierdził, że `/zgoda` w ogóle rozpoznaje stan „Zgoda wyrażona” (to było dopiero po krokach B). Strona zawsze pokazująca „Nie wyrażono zgody” przeszłaby krok B pusto. Lekcja nr 7: pozytyw przed negatywem.
- **Fix**: Krok A „/zgoda pokazuje Zgoda wyrażona” przed krokami B (sprawdzenie po krokach B zostaje).
- **Decision**: FIXED

### F3 — Zależność S-08 zapisana tylko w planie, który trafi do archiwum

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Migration Notes
- **Detail**: „S-08 musi usuwać `ai_consents`” było tylko w Migration Notes S-09; planista S-08 czyta roadmapę, nie zarchiwizowany plan.
- **Fix**: Zdanie w polu Risk bloku S-08 w `context/foundation/roadmap.md`.
- **Decision**: FIXED

### F4 — Zmianę treści bez nowej wersji pilnuje tylko zdanie w AGENTS.md

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 1, zmiana 2 (`consent.ts`)
- **Detail**: Poprawka słowa w `CONSENT_TEXT` bez podbicia wersji zostawiłaby stare zgody ważne dla nowej treści; reguła w `AGENTS.md` działa tylko, jeśli ktoś ją przeczyta.
- **Fix**: Test jednostkowy przypinający cały `CONSENT_TEXT` do wersji 1; przy zmianie tekstu pada z komunikatem „podbij CONSENT_VERSION”.
- **Decision**: FIXED

## Triage

| Decyzja | Ustalenia      |
| ------- | -------------- |
| Fixed   | F1, F2, F3, F4 |

Werdykt po poprawkach: SOUND.
