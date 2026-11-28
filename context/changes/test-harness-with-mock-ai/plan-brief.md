# Testy jednostkowe i podstawiana propozycja AI — Plan Brief

> Full plan: `context/changes/test-harness-with-mock-ai/plan.md`

## What & Why

F-01 z roadmapy: runner testów jednostkowych lokalnie i w CI oraz dostawca propozycji z wersją testową. S-01 (gwiazda przewodnia roadmapy) ma pisać walidator limitu 3 i pokrycia w tekście od razu z testami, a testy nie mogą wołać prawdziwego modelu (`AGENTS.md`, D4).

## Starting Point

Projekt ma tylko test smoke logowania (`scripts/smoke.mjs`). Nie ma runnera testów jednostkowych ani żadnego kodu AI; CI ma joby `ci` i `smoke`, od których zależy `deploy`.

## Desired End State

`npm test` uruchamia testy lokalnie i w jobie `ci`; czerwony test blokuje wdrożenie. W `src/lib/ai/` jest kontrakt `AIProvider` i `MockProvider`, który na żądanie odgrywa przypadki z backlogu: poprawną propozycję, jedną pozycję, za dużo pozycji, pozycję bez pokrycia, uszkodzony JSON, timeout i niedostępność.

## Key Decisions Made

| Decision                 | Choice                                                         | Why (1 sentence)                                                                |
| ------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Zachowanie mocka         | 9 nazwanych scenariuszy                                        | Pokrywa przypadki z US-003, więc S-01 i S-03 nie dopisują własnych mocków.      |
| Typ odpowiedzi dostawcy  | `Promise<unknown>`                                             | Reguła 4: odpowiedź modelu to dane niezaufane; schemat należy do S-01.          |
| Miejsce testów w CI      | krok w jobie `ci`                                              | `deploy` ma już `needs: [ci, smoke]`, więc blokada działa bez zmian w `deploy`. |
| Wybór dostawcy przez env | dopiero w S-01                                                 | Bez drugiego dostawcy przełącznik byłby kodem na zapas.                         |
| Awarie dostawcy          | `AIProviderError` z `kind` `unavailable`/`timeout`             | S-03 rozpozna niedostępność modelu jednym typem błędu.                          |
| Wersja runnera           | `vitest` dokładnie `5.1.2`                                     | Lekcja 3: dokładne wersje narzędzi.                                             |
| Dowód blokady            | przebieg dla „test → `ci`”, konfiguracja dla „`ci` → `deploy`” | `deploy` działa tylko po push do `main`; nie psujemy `main`.                    |

## Scope

**In scope:**

- `vitest` 5.1.2, `npm test`, `vitest.config.ts` z aliasem `@`
- `src/lib/ai/provider.ts` (z `AIProviderError(kind, message?)`), `mock-provider.ts`, `mock-provider.test.ts`
- PR do `main` po fazie 1 (jeden PR na całą zmianę)
- krok `npm test` w jobie `ci`, opis w `AGENTS.md`
- dowód blokady: tymczasowy czerwony test na gałęzi PR i jego revert

**Out of scope:**

- `OpenRouterProvider`, klucze, zmienne środowiskowe, wybór dostawcy
- schemat propozycji i walidator reguł 1, 4, 7 (S-01)
- Playwright, testy e2e, zmiany w `smoke` i `deploy`

## Architecture / Approach

Kod Trzy (od S-01) woła `AIProvider.propose({ dumpText, laterTitles })` i dostaje `unknown`, który przepuszcza przez walidator. W testach w miejsce prawdziwego dostawcy wchodzi `MockProvider(scenariusz)` — deterministyczny, bez sieci, z danymi powiązanymi ze stałym `SAMPLE_DUMP`. W CI: `lint → astro check → npm test → build` w jobie `ci`; `deploy` czeka na `ci` i `smoke`.

## Phases at a Glance

| Phase                            | What it delivers                                        | Key risk                                        |
| -------------------------------- | ------------------------------------------------------- | ----------------------------------------------- |
| 1. Runner i podstawiany dostawca | `npm test`, kontrakt, mock z 9 scenariuszami, 9 testów  | rozrost w „warstwę AI na zapas”                 |
| 2. CI i dokumentacja             | krok `npm test` w `ci`, `AGENTS.md`                     | ESLint w trybie ścisłym na plikach testów       |
| 3. Dowód blokady wdrożenia       | czerwony `ci` na `npm test`, revert, zapis uzasadnienia | ogniwo `ci` → `deploy` dowiedzione konfiguracją |

**Prerequisites:** gałąź `feat/test-harness-with-mock-ai`, zielone `main`.
**Estimated effort:** ~1 sesja w 3 fazach.

## Open Risks & Assumptions

- Kształt pozycji w danych mocka pochodzi z `idea-brief.md`; S-01 może go zmienić razem z mockiem.
- Zakładamy, że Vitest 5.1.2 działa na Node 26 z CI; jeśli nie, faza 1 to pokaże przed zmianą CI.

## Success Criteria (Summary)

- Autor uruchamia `npm.cmd test` u siebie i widzi 9 zielonych testów.
- W PR widać krok `npm test` w jobie `ci`, a celowo czerwony test robi `ci` czerwonym.
- S-01 może zacząć od testu walidatora na `MockProvider` bez żadnych zmian w F-01.
