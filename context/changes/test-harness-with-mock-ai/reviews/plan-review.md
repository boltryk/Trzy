<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Testy jednostkowe i podstawiana propozycja AI

- **Plan**: context/changes/test-harness-with-mock-ai/plan.md
- **Mode**: Deep (weryfikacja w kodzie bez subagenta)
- **Date**: 2026-11-28
- **Verdict**: REVISE
- **Findings**: 0 critical, 2 warnings, 2 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

7/7 ścieżek ✓; symbole: `needs: [ci, smoke]` (ci.yml:59) ✓, `include: ["**/*"]` (tsconfig.json:3) ✓, alias `@/*` ✓; vitest 5.1.2: engines Node `>=26.0.0` ✓, peer vite `^8` ✓ (astro ma vite 8.3.5); brief↔plan ✓; `docs/reference/contract-surfaces.md` brak (pominięte).

## Findings

### F1 — Plan nie mówi, kiedy otworzyć PR

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — szybka decyzja; poprawka oczywista i wąska
- **Dimension**: Plan Completeness
- **Location**: Faza 2 i 3
- **Detail**: Kryteria 2.1, 2.2 i 3.1 odnoszą się do PR, ale żadna faza nie zakłada PR do `main`.
- **Fix**: W fazie 2 dodać zmianę „otwórz PR do main po wypchnięciu fazy 2” przed kryteriami 2.1–2.2.
- **Decision**: FIXED (inaczej: PR po fazie 1, nowe kryterium 1.7)

### F2 — Ręczne „npm test u autora” zakłada lokalny klon

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — szybka decyzja; poprawka oczywista i wąska
- **Dimension**: Blind Spots
- **Location**: Faza 1, kryterium 1.6
- **Detail**: Autor uruchamiał `wrangler tail` bez klonu (droga 3b); 1.6 wymaga klonu, `npm.cmd ci` i `npm.cmd test`, których plan nie opisuje.
- **Fix**: W 1.6 dopisać kroki: git clone lub git pull, `npm.cmd ci`, `npm.cmd test`, oczekiwane „8 passed”.
- **Decision**: FIXED

### F3 — Brakuje przypadku „1 pozycja” z backlogu

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — szybka decyzja; poprawka oczywista i wąska
- **Dimension**: Blind Spots
- **Location**: Faza 1, zmiana 4
- **Detail**: `context/research/backlog.md:86` wymienia 8 przypadków; plan pokrywa 7, bez „1 pozycja”.
- **Fix**: Dodać scenariusz `single-item` (9 scenariuszy, 9 testów) w plan.md, plan-brief.md i kryterium 1.6.
- **Decision**: FIXED

### F4 — Kontrakt AIProviderError bez konstruktora; przesunięte numery linii

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — szybka decyzja; poprawka oczywista i wąska
- **Dimension**: Plan Completeness
- **Location**: Faza 1, zmiana 3; Key Discoveries
- **Detail**: S-03 będzie tworzyć i rozpoznawać `AIProviderError`, a kontrakt nie podaje konstruktora; `include` jest w tsconfig.json:3, nie :4.
- **Fix**: Dopisać `constructor(kind: AIProviderErrorKind, message?: string)` i poprawić odwołanie na tsconfig.json:3.
- **Decision**: FIXED
