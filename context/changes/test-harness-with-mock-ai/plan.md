# Testy jednostkowe i podstawiana propozycja AI — plan implementacji

## Overview

F-01 z `context/foundation/roadmap.md`: runner testów jednostkowych działający lokalnie i w CI oraz interfejs dostawcy propozycji (`AIProvider`) z wersją testową (`MockProvider`), która odgrywa nazwane scenariusze. Dzięki temu S-01 (`first-sorted-day`) napisze walidator limitu 3 i pokrycia w tekście od razu z testami, bez wołania prawdziwego modelu.

## Current State Analysis

- Brak testów jednostkowych: `package.json` nie ma `vitest` ani skryptu `test`; jedyny test to `scripts/smoke.mjs` (logowanie, uruchamiany przez `npm run smoke`).
- `AGENTS.md` (sekcja „Model danych i stack”) wymaga dodania Vitest przed pierwszym testem i mówi, że testy nie wołają prawdziwego LLM.
- Warstwy AI nie ma w `src/` (`AIProvider`, `OpenRouterProvider`, `MockProvider` nie istnieją; potwierdzone w punkcie bazowym roadmapy).
- CI: `.github/workflows/ci.yml` ma joby `ci` (npm ci → astro sync → lint → astro check → build) i `smoke`; `deploy` ma `needs: [ci, smoke]` i `if` ograniczające go do push do `main`.

## Desired End State

- `npm test` uruchamia testy jednostkowe lokalnie i kończy się kodem 0 przy zielonych testach.
- W CI krok `npm test` w jobie `ci`; czerwony test daje czerwony job `ci`, a przez `needs` blokuje `deploy`.
- `src/lib/ai/` zawiera interfejs `AIProvider`, błąd `AIProviderError` i `MockProvider` z 9 scenariuszami, każdy pokryty testem kontraktu.
- `AGENTS.md` opisuje komendę `npm test` i konwencję testów obok kodu.

### Key Discoveries:

- `tsconfig.json:3` — `include: ["**/*"]`, więc pliki `*.test.ts` są objęte sprawdzaniem typów i ESLint z `projectService` (`eslint.config.js:20-24`) bez zmian w konfiguracji.
- `tsconfig.json:9-11` — alias `@/*` → `./src/*`; runner musi rozwiązywać ten sam alias.
- `.github/workflows/ci.yml:57-60` — `deploy` zależy od `ci` i `smoke`; krok w `ci` automatycznie blokuje wdrożenie.
- `context/foundation/lessons.md` (lekcja 3) — dokładne wersje narzędzi, bez `^` i `latest`.
- `context/research/idea-brief.md:26,31` — kształt pozycji (`title`, `next_action`, `source_text`, `bucket`, `is_hard`, `due_date`) i reguła pokrycia `source_text`.
- `context/research/backlog.md:86` (US-003, „Przypadki testowe”) — 0 pozycji, 1 pozycja, 20 pozycji, 4 w „Dzisiaj”, uszkodzony JSON, timeout, LLM niedostępny, twardy termin.

## What We're NOT Doing

- Prawdziwy dostawca (`OpenRouterProvider`), klucze, zmienne środowiskowe ani wybór dostawcy w `env.schema` — to S-01.
- Schemat propozycji (zod) i walidator reguł 1, 4, 7 — to S-01; mock zwraca surowe dane (`unknown`).
- Playwright i testy end-to-end — przy pierwszym wycinku, który ich potrzebuje.
- Zmiany w jobie `deploy` ani w `smoke`.
- Wypychanie czerwonego testu do `main`.

## Implementation Approach

Osobna konfiguracja runnera (bez integracji Astro i adaptera Cloudflare, bo testujemy czystą logikę), alias `@` zgodny z `tsconfig.json`. Kontrakt dostawcy zwraca `Promise<unknown>`, a awarie zgłasza jednym typem błędu z rodzajem, żeby S-01 walidował dane, a S-03 rozpoznawał niedostępność modelu. Mock jest deterministyczny: scenariusz wybierany w konstruktorze, dane przykładowe powiązane ze stałym przykładowym zrzutem, żeby test pokrycia `source_text` miał sens. Blokada wdrożenia jest dowodzona w dwóch ogniwach: przebiegiem (czerwony test → czerwony `ci`) i konfiguracją (`needs` → `deploy` pominięty).

## Critical Implementation Details

- **Debug & observability** — ogniwa „czerwony `ci` → `deploy` pominięty” nie da się bezpiecznie udowodnić przebiegiem, bo `deploy` działa tylko po push do `main`. Dowodem jest `needs: [ci, smoke]` w `ci.yml` i semantyka GitHub Actions (job z nieudaną zależnością jest pomijany); faza 3 dowodzi przebiegiem tylko ogniwa „czerwony test → czerwony `ci`”.

## Phase 1: Runner i podstawiany dostawca

### Overview

Instalacja runnera, kontrakt `AIProvider` i `MockProvider` z nazwanymi scenariuszami oraz testy kontraktu.

### Changes Required:

#### 1. Zależność i skrypt

**File**: `package.json`, `package-lock.json`

**Intent**: Dodać runner testów jednostkowych w dokładnej wersji i komendę uruchamiającą go raz (bez trybu obserwacji).

**Contract**: `devDependencies.vitest` = `5.1.2` (bez `^`); `scripts.test` = `vitest run`.

#### 2. Konfiguracja runnera

**File**: `vitest.config.ts`

**Intent**: Ustawić środowisko `node`, alias `@` → `src/` jak w `tsconfig.json` i zakres plików testów `src/**/*.test.ts`.

**Contract**: domyślny eksport konfiguracji runnera; brak integracji Astro.

#### 3. Kontrakt dostawcy

**File**: `src/lib/ai/provider.ts`

**Intent**: Jedno miejsce opisujące, co kod Trzy wysyła do dostawcy i czego może się spodziewać; odpowiedź celowo nietypowana (reguła 4).

**Contract**:

```ts
export interface ProposalInput {
  dumpText: string;
  laterTitles: string[]; // do 30 tytułów z „Później”; bez e-maila i identyfikatorów (reguła 6)
}
export interface AIProvider {
  propose(input: ProposalInput): Promise<unknown>;
}
export type AIProviderErrorKind = "unavailable" | "timeout";
export class AIProviderError extends Error {
  readonly kind: AIProviderErrorKind;
  constructor(kind: AIProviderErrorKind, message?: string);
}
```

#### 4. Wersja testowa dostawcy

**File**: `src/lib/ai/mock-provider.ts`

**Intent**: Deterministyczny dostawca do testów, odgrywający przypadki z backlogu US-003, bez sieci.

**Contract**: `new MockProvider(scenario: MockScenario)` implementuje `AIProvider`; eksport `SAMPLE_DUMP` (stały przykładowy zrzut). Scenariusze i zachowanie `propose`:

- `valid` — 3 pozycje „Dzisiaj” (jedna z `is_hard: true`) i 2 „Później”, każda z `source_text` występującym w `SAMPLE_DUMP`;
- `empty` — 0 pozycji;
- `single-item` — 1 pozycja w „Dzisiaj” i puste „Później”, z `source_text` występującym w `SAMPLE_DUMP`;
- `many-items` — 20 pozycji;
- `too-many-today` — 4 pozycje z `bucket: "today"`;
- `ungrounded-item` — jedna pozycja z `source_text`, którego nie ma w `SAMPLE_DUMP`;
- `malformed` — zwraca napis, który nie jest poprawnym JSON;
- `timeout` — odrzuca `AIProviderError` z `kind: "timeout"`;
- `unavailable` — odrzuca `AIProviderError` z `kind: "unavailable"`.

Kształt pozycji jak w `context/research/idea-brief.md:31` (`title`, `next_action`, `source_text`, `bucket`, `is_hard`, `due_date`); S-01 może go zmienić razem z danymi mocka.

#### 5. Testy kontraktu

**File**: `src/lib/ai/mock-provider.test.ts`

**Intent**: Udowodnić, że każdy scenariusz robi to, co obiecuje, żeby S-01 i S-03 mogły na nim polegać.

**Contract**: po jednym teście na scenariusz; dla `valid` sprawdzenie, że każdy `source_text` występuje w `SAMPLE_DUMP`; dla `ungrounded-item`, że dokładnie jeden nie występuje; dla `malformed`, że `JSON.parse` rzuca; dla `timeout`/`unavailable`, że obietnica jest odrzucona `AIProviderError` z właściwym `kind`.

#### 6. Pull request

**File**: — (GitHub)

**Intent**: Po wypchnięciu fazy 1 otworzyć PR z gałęzi `feat/test-harness-with-mock-ai` do `main`, żeby CI sprawdziło lint i `astro check` na plikach testów, zanim w fazie 2 dojdzie krok `npm test`; fazy 2 i 3 korzystają z tego samego PR.

**Contract**: jeden PR do `main` dla całej zmiany; merge dopiero po fazie 3 i przeglądzie autora.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą lokalnie: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`
- `vitest` jest w `package.json` w dokładnej wersji `5.1.2`
- W PR do `main` joby `ci` i `smoke` są zielone

#### Manual Verification:

- Autor u siebie (Windows, PowerShell): `git clone https://github.com/boltryk/Trzy` albo `git pull` w istniejącym klonie, `git switch feat/test-harness-with-mock-ai`, `npm.cmd ci`, `npm.cmd test` i widzi „9 passed”

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: CI i dokumentacja

### Overview

Testy w CI przed buildem oraz opis komendy i konwencji dla agentów.

### Changes Required:

#### 1. Krok w CI

**File**: `.github/workflows/ci.yml`

**Intent**: Uruchamiać testy jednostkowe w jobie `ci`, żeby czerwony test dawał czerwony `ci`, a przez `needs` blokował `deploy`.

**Contract**: w jobie `ci` krok `run: npm test` po `npx astro check`, przed `npm run build`; bez zmian w `smoke` i `deploy`.

#### 2. Dokumentacja dla agentów

**File**: `AGENTS.md`

**Intent**: Agent wie, jak uruchomić testy i gdzie je pisać; zdanie „Vitest i Playwright nie są jeszcze zainstalowane” przestaje być prawdą dla Vitest.

**Contract**: sekcja „Komendy” — dopisane `npm test` (testy jednostkowe, bez prawdziwego LLM); sekcja „Model danych i stack” — Vitest zainstalowany, testy obok kodu jako `*.test.ts`, `MockProvider` w `src/lib/ai/` ze scenariuszami; Playwright nadal do dodania przed pierwszym testem e2e; sekcja „Praca z repozytorium” — testy jednostkowe w liście kroków CI.

### Success Criteria:

#### Automated Verification:

- W PR job `ci` jest zielony i zawiera krok `npm test`
- Job `smoke` jest zielony
- Linting i formatowanie przechodzą na zmienionych plikach: `npm run lint`

#### Manual Verification:

- Autor przegląda zmianę w `AGENTS.md` i potwierdza, że jest zrozumiała

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Dowód blokady wdrożenia

### Overview

Udowodnić przebiegiem, że czerwony test daje czerwony job `ci`, i zapisać, dlaczego czerwony `ci` blokuje `deploy`.

### Changes Required:

#### 1. Tymczasowy czerwony test

**File**: `src/lib/ai/mock-provider.test.ts` (tymczasowo)

**Intent**: Na gałęzi PR wypchnąć commit z celowo padającą asercją, zobaczyć czerwony `ci` na kroku `npm test`, a następnie cofnąć go nowym commitem (`git revert`), bez przepisywania historii.

**Contract**: dwa commity na gałęzi PR: „Dodaj tymczasowo padający test (dowód blokady)” i jego revert; po revercie kod identyczny jak po fazie 2.

#### 2. Zapis dowodu

**File**: `context/changes/test-harness-with-mock-ai/plan.md` (sekcja Progress i notatka w tej fazie)

**Intent**: Zapisać link do czerwonego przebiegu, nazwę kroku, na którym padł, oraz uzasadnienie ogniwa `ci` → `deploy` z `needs: [ci, smoke]`.

**Contract**: wiersze Progress fazy 3 z SHA commitów.

### Success Criteria:

#### Automated Verification:

- Po commicie z czerwonym testem job `ci` w PR jest czerwony, a krokiem, który padł, jest `npm test`
- Po revercie job `ci` i `smoke` w PR są zielone
- Revert przywraca kod do stanu z fazy 2: `git diff <sha-fazy-2> HEAD -- src/` jest pusty

#### Manual Verification:

- Autor ogląda czerwony przebieg w zakładce Checks i potwierdza, że padł krok `npm test`
- Autor potwierdza, że rozumie, dlaczego ogniwo `ci` → `deploy` dowodzi konfiguracja, a nie przebieg

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- Po jednym teście na każdy z 9 scenariuszy `MockProvider`.
- Pokrycie `source_text` w `valid` i jego brak w `ungrounded-item` względem `SAMPLE_DUMP`.
- Odrzucenie z właściwym `kind` dla `timeout` i `unavailable`.

### Integration Tests:

- Brak w tej zmianie; `npm run smoke` w CI pozostaje bez zmian.

### Manual Testing Steps:

1. `npm test` u autora (kroki w kryterium 1.6): 9 zielonych testów.
2. Zakładka Checks w PR: czerwony `ci` na kroku `npm test` po tymczasowym commicie.
3. Ta sama zakładka po revercie: zielone `ci` i `smoke`.

## Performance Considerations

Brak istotnych; testy bez sieci, kilka sekund w CI.

## Migration Notes

Brak; nowe pliki i jedna nowa zależność deweloperska.

## References

- Roadmapa: `context/foundation/roadmap.md` (F-01, S-01, S-03)
- Kontrakt danych: `context/research/idea-brief.md:26,31`
- Przypadki testowe: `context/research/backlog.md` (US-003)
- Decyzje: `context/research/decisions.md` (D4, D6)
- Lekcja o wersjach: `context/foundation/lessons.md`
- CI: `.github/workflows/ci.yml:9-75`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Runner i podstawiany dostawca

#### Automated

- [x] 1.1 Testy przechodzą lokalnie: `npm test` — b1fc72a
- [x] 1.2 Linting przechodzi: `npm run lint` — b1fc72a
- [x] 1.3 Sprawdzanie typów przechodzi: `npx astro check` — b1fc72a
- [x] 1.4 Build przechodzi: `npm run build` — b1fc72a
- [x] 1.5 `vitest` jest w `package.json` w dokładnej wersji `5.1.2` — b1fc72a
- [x] 1.7 W PR do `main` joby `ci` i `smoke` są zielone — b1fc72a

#### Manual

- [x] 1.6 Autor u siebie (Windows, PowerShell): `git clone https://github.com/boltryk/Trzy` albo `git pull` w istniejącym klonie, `git switch feat/test-harness-with-mock-ai`, `npm.cmd ci`, `npm.cmd test` i widzi „9 passed” — b1fc72a

### Phase 2: CI i dokumentacja

#### Automated

- [x] 2.1 W PR job `ci` jest zielony i zawiera krok `npm test` — 2b1691a
- [x] 2.2 Job `smoke` jest zielony — 2b1691a
- [x] 2.3 Linting i formatowanie przechodzą na zmienionych plikach: `npm run lint` — 2b1691a

#### Manual

- [x] 2.4 Autor przegląda zmianę w `AGENTS.md` i potwierdza, że jest zrozumiała — 2b1691a

### Phase 3: Dowód blokady wdrożenia

#### Automated

- [x] 3.1 Po commicie z czerwonym testem job `ci` w PR jest czerwony, a krokiem, który padł, jest `npm test` — cd60af2
- [x] 3.2 Po revercie job `ci` i `smoke` w PR są zielone — cd60af2
- [x] 3.3 Revert przywraca kod do stanu z fazy 2: `git diff <sha-fazy-2> HEAD -- src/` jest pusty — cd60af2

#### Manual

- [x] 3.4 Autor ogląda czerwony przebieg w zakładce Checks i potwierdza, że padł krok `npm test` — cd60af2
- [x] 3.5 Autor potwierdza, że rozumie, dlaczego ogniwo `ci` → `deploy` dowodzi konfiguracja, a nie przebieg — cd60af2
