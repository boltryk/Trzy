# Pierwszy uporządkowany dzień — plan implementacji

## Overview

S-01 (`first-sorted-day`) z `context/foundation/roadmap.md`, gwiazda przewodnia M-1: zalogowany użytkownik wkleja zrzut w jedno pole, naciska „Uporządkuj”, widzi do 3 rzeczy na dziś z pierwszym krokiem oraz zwinięte „Później”, a po „Biorę to” plan jest zapisany i widoczny w „Dzisiaj”. US-01, FR-001–FR-003, FR-006; reguły 1, 3, 4, 6 z `AGENTS.md`; NFR limitu zrzutu, prywatności i obsługi jedną ręką.

## Current State Analysis

- Baza pusta: brak `supabase/migrations/`; `supabase/config.toml:53-58` ma włączone migracje. Job `smoke` w `.github/workflows/ci.yml` uruchamia lokalny Supabase, więc stosuje migracje przy każdym przebiegu.
- Klient Supabase na żądanie: `src/lib/supabase.ts:5` (`createClient(headers, cookies)`, zwraca `null` bez konfiguracji).
- Wzorzec endpointów: `POST` z formularza, zod z `astro/zod`, przekierowanie z `?error=` (`src/pages/api/auth/signin.ts`). Wyspa React z walidacją klienta: `src/components/auth/SignInForm.tsx`.
- Ochrona tras: `src/middleware.ts:4` (`PROTECTED_ROUTES = ["/dashboard"]`). `src/pages/dashboard.astro` i `src/pages/index.astro` to placeholdery startera po angielsku; `src/layouts/Layout.astro` ma `lang="en"` i tytuł „10x Astro Starter”.
- AI z F-01: `src/lib/ai/provider.ts` (`AIProvider.propose → Promise<unknown>`, `AIProviderError(kind)`), `src/lib/ai/mock-provider.ts` (9 scenariuszy, `SAMPLE_DUMP`, `REPORT.due_date = "2026-11-29"`). Brak `OpenRouterProvider`.
- Sekrety przez `astro:env/server` (`astro.config.mjs` `env.schema`).
- Wymagania z przeglądu F-01: `context/archive/2026-11-28-test-harness-with-mock-ai/follow-ups/review-fixes.md` (walidator dostaje bieżący dzień jako parametr; `many-items` ma powtórzony `source_text`).
- OpenRouter (raport badawczy w tej sesji, źródło: typy `@openrouter/sdk`, bo openrouter.ai jest tu zablokowany): `response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }`, `provider: { require_parameters: true, data_collection: "deny", zdr: true }`; błędy `{ error: { code, message } }`; 408/524 → timeout, 429/502/503/529/404 → niedostępny.

## Desired End State

- Zalogowany użytkownik na `/` wkleja zrzut (≤ 5000 znaków), naciska „Uporządkuj”, widzi do 3 pozycji „Dzisiaj” (każda z pierwszym krokiem) i zwinięte „Później”; po „Biorę to” trafia na `/dzisiaj` z zapisanym planem.
- Kod, nie prompt, gwarantuje: najwyżej 3 pozycje w „Dzisiaj”, odrzucenie pozycji bez pokrycia w zrzucie, twarde terminy dziś/jutro na początku.
- Dane w `dumps`, `items`, `ai_runs` z RLS `user_id = auth.uid()`; zapis planu atomowy.
- Smoke w CI przechodzi cały przepływ na `MockProvider`; autor przechodzi go na produkcji z prawdziwym modelem.

### Key Discoveries:

- Supabase-js nie ma transakcji po stronie klienta — atomowy zapis zrzutu i pozycji wymaga funkcji Postgresa wywoływanej przez RPC.
- `security invoker` w funkcji zapisu zostawia RLS aktywne (funkcja działa z uprawnieniami użytkownika).
- `MockProvider` ma stałe daty, więc walidator musi przyjmować bieżący dzień jako parametr (follow-up F1).

## What We're NOT Doing

- Przenoszenie pozycji między listami i potwierdzenie przeniesienia twardego terminu (S-02). W S-01 nadmiarowy twardy termin trafia do „Później” automatycznie, z neutralnym oznaczeniem terminu.
- Szkic zrzutu po utracie połączenia i ręczne dodanie pozycji bez AI (S-03). W S-01 błąd AI daje komunikat, a tekst zostaje w polu.
- Odhaczanie, cofanie, reset dnia, przegląd „Później”, historia zrzutów, usuwanie danych, ekran zgody (S-04…S-09).
- Typ `reply`, „Do odpisania”, „Nie ogarniam” (Parked).
- Playwright i testy w prawdziwej przeglądarce.
- Przechowywanie propozycji na serwerze przed „Biorę to”.
- Logowanie treści zrzutu, propozycji lub odpowiedzi modelu (reguła 6).
- Ustawianie `AI_PROVIDER` na produkcji (tylko CI i lokalnie).

## Implementation Approach

Pionowy wycinek budowany od danych do ekranu: najpierw schemat z RLS, potem czysta, w pełni testowana logika propozycji (bez sieci), potem dwa cienkie endpointy, potem ekrany, na końcu test e2e i włączenie prawdziwego modelu. Propozycja żyje w przeglądarce między „Uporządkuj” a „Biorę to”; serwer przy zapisie traktuje ją jak dane niezaufane i waliduje ponownie tym samym walidatorem.

## Critical Implementation Details

- **State sequencing** — `ai_runs` zapisujemy przy „Uporządkuj” (także przy odrzuceniu lub błędzie), żeby licznik dziennego limitu działał na porzuconych propozycjach; to metadane bez treści, nie plan. `dumps` i `items` zapisujemy wyłącznie w `POST /api/plan`, jedną funkcją.
- **Timing & lifecycle** — `dayKey` liczony w strefie Europe/Warsaw z granicą 4:00; ta sama funkcja dla limitu dziennego, `items.day_key` i reguły „twardy termin na dziś lub jutro”.

## Phase 1: Dane

### Overview

Pierwsza migracja: trzy tabele z RLS i funkcja atomowego zapisu planu.

### Changes Required:

#### 1. Migracja schematu

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_first_sorted_day.sql`

**Intent**: Tabele dla zrzutu, pozycji planu i metadanych uporządkowań, każda widoczna wyłącznie dla właściciela (FR-002).

**Contract**:

- `dumps`: `id uuid pk`, `user_id uuid not null references auth.users on delete cascade`, `content text not null check (char_length(content) between 1 and 5000)`, `created_at timestamptz default now()`.
- `items`: `id uuid pk`, `user_id`, `dump_id uuid references dumps on delete cascade`, `type text check (type in ('task'))`, `bucket text check (bucket in ('today','later'))`, `status text default 'active' check (status in ('active','done','dismissed','archived'))`, `title text not null`, `next_action text not null`, `source_text text not null`, `due_date date null`, `is_hard boolean default false`, `pick_count int default 0`, `day_key date not null`, `position int not null`, `created_at`.
- `ai_runs`: `id uuid pk`, `user_id`, `day_key date not null`, `provider text not null`, `model text`, `latency_ms int`, `outcome text check (outcome in ('ok','rejected','error'))`, `rejected_count int default 0`, `created_at`. Bez treści, bez tokenów.
- RLS włączone na każdej tabeli; polityki `select/insert/update/delete` z `user_id = auth.uid()`.
- Indeks `ai_runs (user_id, day_key)` pod licznik limitu.

#### 2. Funkcja zapisu planu

**File**: ta sama migracja

**Intent**: Zrzut i wszystkie pozycje zapisane razem albo wcale.

**Contract**: `create_plan(p_content text, p_day_key date, p_items jsonb) returns uuid` (id zrzutu), `language plpgsql security invoker`; `user_id` z `auth.uid()`, nigdy z parametru; `p_items` to tablica obiektów z polami pozycji (bez `user_id`).

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na czystej bazie: `npx supabase db reset` (lokalnie, jeśli działa Docker) albo krok „Start local Supabase” w jobie `smoke` w PR jest zielony
- Linting przechodzi: `npm run lint`
- Testy przechodzą: `npm test`

#### Manual Verification:

- Autor przegląda migrację i potwierdza, że każda tabela ma RLS z `user_id = auth.uid()` i że `ai_runs` nie ma kolumny z treścią

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Logika propozycji

### Overview

Czysta logika bez sieci i bazy: dzień, ujednolicanie, walidator reguł; prawdziwy dostawca z mapowaniem błędów; wybór dostawcy.

### Changes Required:

#### 1. Dzień Trzy

**File**: `src/lib/day.ts`

**Intent**: Jedno źródło „który to dzień” z granicą 4:00 Europe/Warsaw (D7).

**Contract**: `dayKey(now: Date): string` (`YYYY-MM-DD`); `isTodayOrTomorrow(due: string, today: string): boolean`.

#### 2. Schemat i walidator propozycji

**File**: `src/lib/proposal.ts`

**Intent**: Odpowiedź modelu (i propozycja odesłana z przeglądarki) przechodzi: schemat → pokrycie w zrzucie → reguły; dopiero wynik trafia do UI lub bazy (reguła 4).

**Contract**:

- Schemat zod (`astro/zod`) pozycji: `title`, `next_action` (niepuste), `source_text`, `bucket: "today" | "later"`, `is_hard: boolean`, `due_date: string | null` (`YYYY-MM-DD`); propozycja `{ items: Item[] }`, najwyżej 30 pozycji.
- `normalize(s)`: małe litery, ciągi białych znaków → jedna spacja, przycięcie; polskie znaki bez zmian.
- `validateProposal(raw: unknown, dumpText: string, today: string): { today: Item[]; later: Item[]; rejected: number }`:
  1. `raw` jako string → próba `JSON.parse`; błąd parsowania lub schematu → wyjątek `InvalidProposalError`.
  2. Odrzucenie pozycji, których `normalize(source_text)` nie zawiera się w `normalize(dumpText)`; liczba w `rejected`.
  3. Kandydaci do „Dzisiaj”: pozycje z `bucket: "today"` oraz twarde terminy dziś/jutro z dowolnego `bucket`. Kolejność: najpierw twarde dziś/jutro po rosnącym `due_date` (remis: kolejność w zrzucie), potem pozostałe w kolejności z odpowiedzi.
  4. Pierwsze 3 → `today`; reszta → `later` (twarde zachowują `is_hard` i `due_date` do neutralnego oznaczenia).
  5. Pusta lista po odrzuceniach → `today: []`, `later: []` (UI pokazuje komunikat).

#### 3. Prawdziwy dostawca

**File**: `src/lib/ai/openrouter-provider.ts`

**Intent**: `AIProvider` wysyłający do OpenRouter tylko zrzut i tytuły „Później”, z wymuszonym schematem JSON i polityką prywatności.

**Contract**: `new OpenRouterProvider({ apiKey, model, fetch?, timeoutMs = 20000 })`; `POST https://openrouter.ai/api/v1/chat/completions` z `response_format: json_schema strict`, `provider: { require_parameters: true, data_collection: "deny", zdr: true }`, bez pola `user`; zwraca `choices[0].message.content` jako `unknown`; jedna ponowna próba przy `unavailable`; mapowanie: przekroczenie `timeoutMs` (AbortController), 408, 524 → `AIProviderError("timeout")`; 401/402/403/404/429/5xx i błąd sieci → `AIProviderError("unavailable")`. Treści zrzutu i odpowiedzi nie logujemy; w logu tylko `status` i `code` (wzorzec z PR #15).

#### 4. Prompt

**File**: `src/lib/ai/prompt.ts`

**Intent**: Instrukcja po polsku: podziel zrzut na pozycje, każda z pierwszym krokiem i `source_text` cytowanym dosłownie ze zrzutu; zaproponuj do 3 na dziś; oznacz twarde terminy; nie duplikuj tytułów z „Później”.

**Contract**: `buildMessages(input: ProposalInput, today: string)` → tablica `messages`; schemat JSON odpowiedzi współdzielony z `proposal.ts`.

#### 5. Wybór dostawcy

**File**: `src/lib/ai/index.ts`, `astro.config.mjs`

**Intent**: Endpointy dostają dostawcę z konfiguracji; `MockProvider` tylko gdy `AI_PROVIDER=mock`.

**Contract**: `getProvider(): AIProvider`; `env.schema`: `OPENROUTER_API_KEY` (server, secret, optional), `OPENROUTER_MODEL` (server, secret, optional, domyślny model do potwierdzenia w fazie 5), `AI_PROVIDER` (server, optional, `"mock" | "openrouter"`, domyślnie `openrouter`); scenariusz mocka `valid`.

#### 6. Testy jednostkowe

**File**: `src/lib/day.test.ts`, `src/lib/proposal.test.ts`, `src/lib/ai/openrouter-provider.test.ts`; `src/lib/ai/mock-provider.ts` (F3)

**Intent**: Każda reguła S-01 ma test na `MockProvider`, z jawnie podanym dniem.

**Contract**: przypadki: `dayKey` o 3:59 i 4:00 czasu warszawskiego; scenariusze `valid` (3 dziś, 2 później), `empty`, `single-item`, `many-items` (najwyżej 3 dziś), `too-many-today` (4 → 3), `ungrounded-item` (`rejected: 1`), `malformed` (`InvalidProposalError`); 4 twarde terminy dziś/jutro → 3 najwcześniejsze dziś, czwarta w „Później”; pokrycie po ujednoliceniu (podwójna spacja, wielka litera) przechodzi, brak ogonka nie przechodzi; OpenRouter z podstawionym `fetch`: treść żądania zawiera `data_collection: "deny"`, `zdr: true`, `require_parameters: true` i nie zawiera `user`; mapowanie 408 → timeout, 503 → unavailable, przekroczenie czasu → timeout. W `many-items` każda pozycja dostaje unikalny `source_text` obecny w rozszerzonym `SAMPLE_DUMP`.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Autor przegląda reguły w `src/lib/proposal.ts` i potwierdza, że kolejność kroków (schemat → pokrycie → limit) zgadza się z regułą 4 i decyzjami planu

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: API

### Overview

Dwa endpointy: uporządkowanie (bez zapisu planu) i zatwierdzenie (z zapisem).

### Changes Required:

#### 1. Uporządkuj

**File**: `src/pages/api/proposal.ts`

**Intent**: Przyjąć zrzut, sprawdzić limity, zapytać dostawcę, zwalidować, zwrócić propozycję jako JSON; zapisać tylko wiersz `ai_runs`.

**Contract**: `POST` JSON `{ dumpText }`; wymaga zalogowania (401 bez sesji); zod: `dumpText` 1–5000 znaków po przycięciu; limit: ≥ 20 wierszy `ai_runs` dla `(user_id, dayKey(now))` → 429 z komunikatem „Na dziś wystarczy porządkowania. Wróć jutro — Twój tekst zostaje w polu.”; `laterTitles`: do 30 tytułów aktywnych pozycji `later` użytkownika; odpowiedź 200 `{ today, later, rejected }`; błędy: `timeout`/`unavailable` → 503 z komunikatem po polsku, `InvalidProposalError` → 502 z komunikatem; w każdym przypadku wiersz `ai_runs` (`outcome` ok/rejected/error, bez treści).

#### 2. Biorę to

**File**: `src/pages/api/plan.ts`

**Intent**: Zapisać zatwierdzony plan po ponownej walidacji danych z przeglądarki.

**Contract**: `POST` JSON `{ dumpText, items }`; wymaga zalogowania; ponowne `validateProposal({ items }, dumpText, dayKey(now))`; zapis przez `supabase.rpc("create_plan", …)` z `day_key = dayKey(now)` i `position`; odpowiedź 200 `{ redirect: "/dzisiaj" }`; brak pozycji po walidacji → 422.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Autor przegląda oba endpointy i potwierdza, że żaden nie loguje treści zrzutu ani propozycji

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 4: Ekrany

### Overview

Pierwszy ekran z polem zrzutu i propozycją, widok „Dzisiaj”, ochrona tras, polski layout.

### Changes Required:

#### 1. Zrzut i propozycja

**File**: `src/pages/index.astro`, `src/components/dump/DumpFlow.tsx`

**Intent**: Zalogowany na `/` widzi „Co masz teraz w głowie?”, jedno pole i „Uporządkuj”; po odpowiedzi do 3 pozycji „Dzisiaj” z pierwszym krokiem, zwinięte „Później” (bez licznika) i „Biorę to”; błędy jako spokojny komunikat bez utraty tekstu.

**Contract**: wyspa `client:load`; `fetch` do `/api/proposal` i `/api/plan`; po sukcesie `location.assign("/dzisiaj")`; twarde terminy oznaczone neutralnie (bez czerwieni); przyciski ≥ 44 px, układ jednej kolumny (obsługa jedną ręką).

#### 2. Dzisiaj

**File**: `src/pages/dzisiaj.astro`

**Intent**: Pokazać pozycje `today` z bieżącego `day_key` (do 3) z pierwszym krokiem; pusty stan kieruje do `/`.

**Contract**: odczyt z `items` przez klienta Supabase (RLS); bez liczników i zaległości (reguła 2); link „Nowy zrzut” do `/`.

#### 3. Trasy i layout

**File**: `src/middleware.ts`, `src/layouts/Layout.astro`, `src/pages/dashboard.astro` (usunięty), `src/components/Welcome.astro` (usunięty, jeśli nieużywany)

**Intent**: `/` i `/dzisiaj` tylko dla zalogowanych; strona po polsku z tytułem „Trzy”.

**Contract**: `PROTECTED_ROUTES = ["/", "/dzisiaj"]` z dopasowaniem dokładnym dla `/` (nie przechwytuje `/auth/*` ani `/api/auth/*`); `lang="pl"`, domyślny tytuł „Trzy”; przekierowanie po zalogowaniu (`/api/auth/confirm`) na `/`.

#### 4. Istniejące kroki smoke

**File**: `scripts/smoke.mjs`

**Intent**: Smoke nadal przechodzi po zmianie tras (przegląd planu F1): bez tego job `smoke` w PR będzie czerwony od tej fazy.

**Contract**: krok „home renders” (`/` → 200) zamieniony na „/ bez sesji → 302 do /auth/signin”; kroki z `/dashboard` (linie 67, 82, 88, 95) przepisane na `/dzisiaj`; po zalogowaniu `/` → 200.

### Success Criteria:

#### Automated Verification:

- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`
- Testy przechodzą: `npm test`
- W PR job `smoke` jest zielony po zmianie tras

#### Manual Verification:

- Autor na telefonie: `/` po zalogowaniu pokazuje pole, „Uporządkuj” z `AI_PROVIDER=mock` lokalnie (albo na podglądzie) pokazuje propozycję, „Biorę to” prowadzi do `/dzisiaj`
- Autor potwierdza, że ekrany nie mają liczników, czerwonych znaczników ani angielskich napisów startera

#### Aneks: zrobione dodatkowo w fazie 4 (F4 z przeglądu fazy 4)

- `src/components/Topbar.astro`: nawigacja po polsku („Nowy zrzut”, „Dzisiaj”, „Wyloguj”), bez e-maila użytkownika; poprzednia wersja linkowała do usuniętego `/dashboard`.
- `scripts/smoke.mjs` i `ci.yml`: smoke API z F1 przeglądu fazy 3 (`AI_PROVIDER=mock`, `POST /api/proposal`, `POST /api/plan`) oraz kroki „today redirects anonymous user”, „signin page renders”, „today renders for signed-in user” i „today shows 3 items, not 6 after two plans” (wyprzedza część kroku 1 fazy 5).
- `src/lib/today-plan.ts` z testami: `/dzisiaj` pokazuje tylko najnowszy plan dnia (decyzja autora, wariant A; luka w bazie w `follow-ups/review-fixes.md`).
- Kryterium 4.5 przeniesione do 5.5 (brak Dockera u autora); ekran `/` sprawdzony na zrzutach ekranu.

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 5: E2E i produkcja

### Overview

Test z perspektywy użytkownika w CI na `MockProvider` i włączenie prawdziwego modelu na produkcji.

### Changes Required:

#### 1. Smoke

**File**: `scripts/smoke.mjs`, `.github/workflows/ci.yml`

**Already done in phase 4**: kroki zrzut → propozycja → plan → `/dzisiaj` z tytułami (aneks fazy 4); w fazie 5 zostaje izolacja użytkownika B.

**Intent**: Nowe kroki smoke (istniejące poprawia faza 4): po logowaniu `/` → `POST /api/proposal` z `SAMPLE_DUMP` → `POST /api/plan` → `/dzisiaj` zawiera tytuły pozycji; potem drugi użytkownik B loguje się i jego `/dzisiaj` nie zawiera tytułów użytkownika A (FR-002, przegląd planu F3).

**Contract**: w jobie `smoke` `AI_PROVIDER=mock` w `.env` i `.dev.vars`; tekst zrzutu identyczny z `SAMPLE_DUMP`; drugi adres e-mail i osobny słoik cookies dla B.

#### 2. Dokumentacja dla agentów

**File**: `AGENTS.md`, `.env.example`

**Intent**: Agent zna nowe trasy, zmienne AI i to, że migracje już istnieją (przegląd planu F4).

**Contract**: `AGENTS.md` — trasy `/` i `/dzisiaj` w `PROTECTED_ROUTES`, zmienne `AI_PROVIDER` (tylko CI/lokalnie), `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, pierwsza migracja i funkcja `create_plan`; `.env.example` — te trzy zmienne bez wartości.

#### 3. Produkcja (bramka ręczna autora)

**File**: — (panel Cloudflare, OpenRouter)

**Intent**: Prawdziwy model na produkcji zgodnie z polityką prywatności.

**Contract**: kolejność (przegląd planu F2): (1) migracja na produkcyjnym Supabase (SQL Editor albo `npx supabase db push`), (2) klucz OpenRouter, potwierdzony w panelu model z endpointem ZDR i obsługą `json_schema`, sekrety Workera `OPENROUTER_API_KEY` i `OPENROUTER_MODEL`, (3) merge PR, który wdraża kod, (4) test na produkcji; `AI_PROVIDER` na produkcji nieustawiony.

### Success Criteria:

#### Automated Verification:

- W PR job `smoke` jest zielony i przechodzi kroki zrzut → propozycja → plan → `/dzisiaj`
- W PR job `ci` jest zielony
- Testy przechodzą: `npm test`
- Smoke: użytkownik B nie widzi w `/dzisiaj` tytułów użytkownika A
- `AGENTS.md` i `.env.example` wymieniają `AI_PROVIDER`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`: `grep -c OPENROUTER_MODEL AGENTS.md .env.example`

#### Manual Verification:

- Autor stosuje migrację na produkcyjnym Supabase przed merge'em PR
- Autor ustawia sekrety `OPENROUTER_API_KEY` i `OPENROUTER_MODEL` w Cloudflare i potwierdza model z ZDR w panelu OpenRoutera
- Autor na produkcji wkleja prawdziwy zrzut, dostaje propozycję z najwyżej 3 pozycjami na dziś i po „Biorę to” widzi je w `/dzisiaj` (lekcja nr 4)
- `wrangler tail trzy` podczas tego testu nie pokazuje treści zrzutu ani propozycji

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `dayKey` na granicy 4:00 Europe/Warsaw.
- `validateProposal` na wszystkich scenariuszach `MockProvider`, pokrycie po ujednoliceniu, remis 4 twardych terminów, pusta propozycja.
- `OpenRouterProvider` z podstawionym `fetch`: treść żądania (polityka prywatności, brak `user`), mapowanie błędów i timeout.

### Integration Tests:

- `smoke.mjs` w CI na lokalnym Supabase z migracją i `AI_PROVIDER=mock`: logowanie → zrzut → propozycja → plan → `/dzisiaj`; drugi użytkownik nie widzi planu pierwszego (RLS).

### Manual Testing Steps:

1. Telefon, `AI_PROVIDER=mock`: przepływ od `/` do `/dzisiaj`.
2. Produkcja z prawdziwym modelem: ten sam przepływ na własnym zrzucie.
3. `wrangler tail trzy` w trakcie: brak treści w logach.

## Performance Considerations

Jedno wywołanie modelu na uporządkowanie (timeout 20 s, jedna ponowna próba); limit 20 dziennie na użytkownika ogranicza koszt. Plan Workers Paid (CPU) już jest.

## Migration Notes

Pierwsza migracja projektu; produkcyjny Supabase dostaje ją przez `npx supabase db push` (autor) lub SQL Editor w panelu — kryterium 5.9, **przed merge'em**, bo merge od razu wdraża kod czytający nowe tabele. Wycofanie: tabele są nowe, więc `drop table` bez utraty istniejących danych.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-01)
- PRD: `context/foundation/prd.md` (US-01, FR-001–FR-003, FR-006, NFR, Business Logic)
- Model danych: `context/research/idea-brief.md:31`; decyzje D4–D8 w `context/research/decisions.md`
- Przypadki testowe: `context/research/backlog.md:86`
- F-01: `context/archive/2026-11-28-test-harness-with-mock-ai/` (kontrakt `AIProvider`, `follow-ups/review-fixes.md`)
- Wzorzec endpointów: `src/pages/api/auth/signin.ts`; wyspa: `src/components/auth/SignInForm.tsx`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Dane

#### Automated

- [x] 1.1 Migracja stosuje się na czystej bazie: `npx supabase db reset` (lokalnie, jeśli działa Docker) albo krok „Start local Supabase” w jobie `smoke` w PR jest zielony — bd10c4c
- [x] 1.2 Linting przechodzi: `npm run lint` — bd10c4c
- [x] 1.3 Testy przechodzą: `npm test` — bd10c4c

#### Manual

- [x] 1.4 Autor przegląda migrację i potwierdza, że każda tabela ma RLS z `user_id = auth.uid()` i że `ai_runs` nie ma kolumny z treścią — bd10c4c

### Phase 2: Logika propozycji

#### Automated

- [x] 2.1 Testy przechodzą: `npm test` — 6c95580
- [x] 2.2 Linting przechodzi: `npm run lint` — 6c95580
- [x] 2.3 Sprawdzanie typów przechodzi: `npx astro check` — 6c95580
- [x] 2.4 Build przechodzi: `npm run build` — 6c95580

#### Manual

- [x] 2.5 Autor przegląda reguły w `src/lib/proposal.ts` i potwierdza, że kolejność kroków (schemat → pokrycie → limit) zgadza się z regułą 4 i decyzjami planu — 6c95580

### Phase 3: API

#### Automated

- [x] 3.1 Testy przechodzą: `npm test` — 125f684
- [x] 3.2 Linting przechodzi: `npm run lint` — 125f684
- [x] 3.3 Sprawdzanie typów przechodzi: `npx astro check` — 125f684
- [x] 3.4 Build przechodzi: `npm run build` — 125f684

#### Manual

- [x] 3.5 Autor przegląda oba endpointy i potwierdza, że żaden nie loguje treści zrzutu ani propozycji — 125f684

### Phase 4: Ekrany

#### Automated

- [x] 4.1 Linting przechodzi: `npm run lint` — ecaec10
- [x] 4.2 Sprawdzanie typów przechodzi: `npx astro check` — ecaec10
- [x] 4.3 Build przechodzi: `npm run build` — ecaec10
- [x] 4.4 Testy przechodzą: `npm test` — ecaec10
- [x] 4.7 W PR job `smoke` jest zielony po zmianie tras — ecaec10

#### Manual

- [x] 4.5 Autor na telefonie: `/` po zalogowaniu pokazuje pole, „Uporządkuj” z `AI_PROVIDER=mock` lokalnie (albo na podglądzie) pokazuje propozycję, „Biorę to” prowadzi do `/dzisiaj` — przeniesione do 5.5 i potwierdzone razem z nim na produkcji 28.11 (decyzja autora 28.11: brak Dockera lokalnie; ekran `/` sprawdzony na zrzutach z prawdziwego komponentu, ścieżka API i `/dzisiaj` w smoke) — 4ea2b2c
- [x] 4.6 Autor potwierdza, że ekrany nie mają liczników, czerwonych znaczników ani angielskich napisów startera — a39dbb6

### Phase 5: E2E i produkcja

#### Automated

- [x] 5.1 W PR job `smoke` jest zielony i przechodzi kroki zrzut → propozycja → plan → `/dzisiaj` — a10511d
- [x] 5.2 W PR job `ci` jest zielony — a10511d
- [x] 5.3 Testy przechodzą: `npm test` — a10511d
- [x] 5.7 Smoke: użytkownik B nie widzi w `/dzisiaj` tytułów użytkownika A — a10511d
- [x] 5.8 `AGENTS.md` i `.env.example` wymieniają `AI_PROVIDER`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`: `grep -c OPENROUTER_MODEL AGENTS.md .env.example` — a10511d

#### Manual

- [x] 5.9 Autor stosuje migrację na produkcyjnym Supabase przed merge'em PR — 4ea2b2c
- [x] 5.4 Autor ustawia sekrety `OPENROUTER_API_KEY` i `OPENROUTER_MODEL` w Cloudflare i potwierdza model z ZDR w panelu OpenRoutera — 4ea2b2c
- [x] 5.5 Autor na produkcji wkleja prawdziwy zrzut, dostaje propozycję z najwyżej 3 pozycjami na dziś i po „Biorę to” widzi je w `/dzisiaj` (lekcja nr 4) — 4ea2b2c
- [x] 5.6 `wrangler tail trzy` podczas tego testu nie pokazuje treści zrzutu ani propozycji — 4ea2b2c
