# Zgoda na przetwarzanie zrzutów przez AI Implementation Plan

## Overview

S-09 z roadmapy M-1 (FR-015, must-have): zanim tekst zrzutu po raz pierwszy trafi do modelu, użytkownik widzi, co dokładnie wysyłamy i dokąd, i wyraża zgodę. Zgoda jest zapisana w bazie z wersją treści, serwer ją egzekwuje przed każdym wywołaniem modelu, a użytkownik może ją w każdej chwili sprawdzić i wycofać. Warunek przed pierwszym testerem (handoff, ryzyka).

## Current State Analysis

- Jedyna droga do modelu to `runProposal` (`src/lib/plan-service.ts:78`), wołana z `POST /api/proposal` (`src/pages/api/proposal.ts`) przez `handleJson`. Kolejność dziś: walidacja zrzutu (400) → licznik dzienny `ai_runs` (503 przy błędzie, 429 przy limicie) → tytuły z „Później” → model → zapis `ai_runs`.
- Konfiguracja dostawcy (`src/lib/ai/openrouter-provider.ts:58`): `provider: { require_parameters: true, data_collection: "deny", zdr: true }` — podstawa zdania o braku przechowywania w treści zgody. Model: Claude Haiku 5.5 przez OpenRouter (sekret `OPENROUTER_MODEL`).
- Zakres danych do modelu wyznacza reguła 6 w `AGENTS.md`: zrzut, data i godzina dnia (Europe/Warsaw), tytuły z „Później”; bez e-maila i identyfikatorów (`buildMessages`, `src/lib/ai/prompt.ts`).
- Audyt prawny (`context/research/audit-summary.md:44`): zrzut będzie zawierał dane o zdrowiu i o innych osobach; dostawcy poza EOG. Nie ma polityki prywatności (handoff, ryzyka).
- `DumpFlow.tsx` (`src/components/dump/DumpFlow.tsx`) obsługuje stany `idle | sorting | saving`, pokazuje komunikat błędu z `data.error`, tekst zostaje w polu przy każdym błędzie (reguła 5).
- Trybu ręcznego bez AI (FR-009) nie ma — to S-03.
- `scripts/smoke.mjs` woła `/api/proposal` (krok „proposal returns 3 items for today”); po dodaniu bramki ten krok dostanie odmowę, jeśli smoke wcześniej nie wyrazi zgody.
- Wzorce do powtórzenia: endpointy JSON przez `handleJson` (`src/lib/api-request.ts`), adapter magazynu na kliencie z sesją z jawnym `.eq("user_id")` i błędami tylko z `code` (`src/lib/dumps-store.ts`), dwukrokowe potwierdzenie w karcie (`DumpHistory.tsx`), trasy chronione w `src/middleware.ts`, smoke z osobnym słoikiem cookies dla B.

## Desired End State

Pierwsze „Uporządkuj” bez zgody nie wysyła tekstu, tylko pokazuje nad polem kartę z treścią zgody (wersja 1) i przyciskami „Zgadzam się i porządkuj” / „Nie teraz”. Zgoda zapisuje wiersz w `ai_consents` i od razu porządkuje tekst; „Nie teraz” zostawia tekst w polu ze spokojnym komunikatem. Pod przyciskiem „Uporządkuj” jest link „Co wysyłamy do AI” do `/zgoda`, gdzie widać treść, stan („Zgoda wyrażona 29 listopada” / „Nie wyrażono zgody”) i przycisk „Wycofaj zgodę” albo „Zgadzam się”. Serwer odmawia (403, `consent_required`) każdemu wywołaniu `/api/proposal` bez zgody w bieżącej wersji — model nie jest wołany, a odmowa nie liczy się do limitu dziennego. Weryfikacja: testy jednostkowe bramki i serwisu zgody, smoke na lokalnym Supabase (odmowa → zgoda → propozycja → wycofanie → odmowa, izolacja B), test autora na produkcji po migracji.

### Key Discoveries:

- Jedno miejsce wywołania modelu (`runProposal`) — bramka w serwisie obejmuje każdą drogę, także wywołanie API z pominięciem UI.
- Bramka musi stać przed licznikiem `ai_runs` i przed `recordRun`: odmowa nie jest wywołaniem AI, więc nie może zjadać limitu 20/dzień.
- Smoke przestanie przechodzić w chwili dodania bramki, więc minimalne „wyraź zgodę” w smoke trafia już do fazy 1.

## What We're NOT Doing

- Tryb ręczny bez AI (FR-009) — S-03; bez zgody „Uporządkuj” spokojnie odmawia, a tekst zostaje w polu.
- Dziennik zdarzeń zgody (historia zgód i wycofań) — jeden wiersz na osobę; wycofanie usuwa wiersz.
- Wpisywanie zgody istniejącym użytkownikom w migracji — brak wiersza oznacza brak zgody, także dla autora.
- Polityka prywatności i porada prawna — treść zgody nie zastępuje polityki (backlog/handoff: przed komercjalizacją konsultacja z prawnikiem).
- Pozycja „Zgoda” w górnym pasku — dostęp przez link pod „Uporządkuj”.
- Usuwanie zgody w „Usuń wszystkie dane” — S-08 (zależność zapisana w Migration Notes).
- Zmiana dostawcy, modelu lub zakresu danych — każda taka zmiana w przyszłości podbija `CONSENT_VERSION` (reguła w `AGENTS.md`).

## Implementation Approach

Jak w S-07: najpierw dane, serwis i bramka z testami (z minimalną zmianą smoke, żeby CI zostało zielone), potem ekrany, na końcu pełny smoke z izolacją i wdrożenie z migracją przed merge'em (lekcje nr 4, 6 i 7).

## Critical Implementation Details

- **State sequencing**: w `runProposal` kolejność to walidacja zrzutu (400) → zgoda (503 przy błędzie odczytu, fail closed; 403 przy braku lub starej wersji) → licznik `ai_runs` → model. Odmowa nie zapisuje `ai_runs`.
- **Timing & lifecycle**: migracja `ai_consents` musi być na produkcyjnym Supabase przed merge'em, bo bramka czyta tabelę przy każdym „Uporządkuj” (bez tabeli każdy użytkownik dostałby 503). Smoke w fazie 1 musi wyrazić zgodę przed krokiem „proposal”, inaczej CI będzie czerwone od pierwszego commitu z bramką.
- **User experience spec**: klient wysyła w `POST /api/consent` wersję treści, którą pokazał; serwer przyjmuje tylko bieżącą `CONSENT_VERSION` (inaczej 409 i prośba o odświeżenie), żeby nikt nie zgodził się na tekst, którego nie widział.

## Phase 1: Dane i bramka

### Overview

Tabela zgód z RLS, serwis zgody, bramka w `runProposal`, endpointy `POST`/`DELETE /api/consent`, testy jednostkowe i minimalna zmiana smoke.

### Changes Required:

#### 1. Migracja `ai_consents`

**File**: `supabase/migrations/20261129200000_ai_consents.sql`

**Intent**: Jeden wiersz zgody na użytkownika z wersją treści i chwilą zgody; każdy widzi i zmienia tylko swój wiersz.

**Contract**: `create table public.ai_consents (user_id uuid primary key references auth.users (id) on delete cascade, version integer not null check (version > 0), accepted_at timestamptz not null default now())`; `enable row level security`; polityki `select`, `insert`, `update`, `delete` dla `authenticated` z `user_id = (select auth.uid())` (`update` z `using` i `with check`); `revoke all on public.ai_consents from anon`.

#### 2. Serwis zgody

**File**: `src/lib/consent.ts` (+ `src/lib/consent.test.ts`), `src/lib/consent-store.ts`

**Intent**: Jedno źródło prawdy o wersji i treści zgody oraz czysta logika zgody i wycofania, testowalna bez bazy.

**Contract**: `CONSENT_VERSION = 1`; `CONSENT_TEXT` (treść v1 z sekcji „Treść zgody v1” niżej, jako dane: nagłówek, akapity, lista); `interface ConsentStore { currentVersion(): Promise<number | null>; accept(version: number): Promise<void>; withdraw(): Promise<void> }`; `hasCurrentConsent(store): Promise<boolean>` (`currentVersion() === CONSENT_VERSION`); `acceptConsent(input, store): Promise<ServiceResult>` — body `{ version }` (zod, liczba całkowita) → 400 przy złym ciele, 409 gdy `version !== CONSENT_VERSION`, 200 `{ version }`, 500 przy błędzie magazynu (log tylko `code`); `withdrawConsent(store)` → 200 `{ withdrawn: true }` (także gdy wiersza nie było), 500 przy błędzie. `supabaseConsentStore(db, userId)`: `accept` = upsert po `user_id`, który jawnie ustawia `version` i `accepted_at` (czas serwera Workera, nie przeglądarki) — `default now()` działa tylko przy INSERT, a ponowna zgoda po podbiciu wersji to UPDATE (F1 z przeglądu planu); `withdraw` = delete z `.eq("user_id")`.

#### 3. Bramka w `runProposal`

**File**: `src/lib/plan-service.ts` (+ `plan-service.test.ts`), `src/pages/api/proposal.ts`

**Intent**: Żaden tekst nie trafia do modelu bez zgody w bieżącej wersji, niezależnie od UI.

**Contract**: `ProposalDeps` dostaje `consent: ConsentStore`; po walidacji zrzutu: błąd odczytu → 503 `MESSAGES.unavailable` (log `plan.consent.failed` z `code`), brak zgody → 403 `{ error: MESSAGES.consentRequired, code: "consent_required" }`; `MESSAGES.consentRequired = "Bez zgody nie wysyłamy tekstu do AI. Twój tekst zostaje w polu."`. Odmowa nie woła `countRunsOn`, modelu ani `recordRun`. `/api/proposal` przekazuje `supabaseConsentStore(db, userId)`.

#### 4. Endpointy zgody

**File**: `src/pages/api/consent.ts`

**Intent**: „Zgadzam się” i „Wycofaj zgodę” jako akcje po kliknięciu (lekcja nr 1), z tymi samymi bramkami co pozostałe endpointy.

**Contract**: `POST` i `DELETE` przez `handleJson` (DELETE z ciałem `{}`); komunikaty sesji i niedostępności po polsku; bez `GET`.

#### 5. Smoke: zgoda przed propozycją

**File**: `scripts/smoke.mjs`

**Intent**: CI zostaje zielone po dodaniu bramki.

**Contract**: nowy krok „user A gives AI consent” (`POST /api/consent` z `{ version: 1 }` → 200) przed krokiem „proposal returns 3 items for today”. Pełne kroki zgody — faza 3.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test` (nowe: `consent.test.ts` z testem przypinającym treść do wersji; bramka w `plan-service.test.ts`: brak zgody i stara wersja → 403 bez wołania modelu i bez `recordRun`, błąd odczytu → 503, zgoda → dotychczasowe zachowanie)
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`
- W PR job `smoke` jest zielony: migracja stosuje się na czystej bazie, a dotychczasowe kroki przechodzą ze zgodą

#### Manual Verification:

- Autor przegląda migrację: polityki RLS na każdą operację, brak dostępu `anon`, kaskada z `auth.users`

**Implementation Note**: Po zielonych bramkach automatycznych zatrzymaj się na potwierdzenie autora (1.6) przed fazą 2.

---

## Phase 2: Ekrany

### Overview

Karta zgody w `DumpFlow`, link „Co wysyłamy do AI” i strona `/zgoda` ze stanem i wycofaniem.

### Changes Required:

#### 1. Karta zgody w `DumpFlow`

**File**: `src/components/dump/DumpFlow.tsx`, `src/pages/index.astro`, nowy `src/components/consent/ConsentText.tsx`

**Intent**: Prośba o zgodę dokładnie w chwili, gdy tekst miałby wyjść do modelu, bez utraty wpisanego tekstu.

**Contract**: `index.astro` odczytuje `hasCurrentConsent` po stronie serwera i przekazuje `hasConsent` do wyspy (błąd odczytu → `false`, log tylko `code`). „Uporządkuj” bez zgody pokazuje kartę nad polem (`data-testid="consent-card"`) z `ConsentText` i przyciskami „Zgadzam się i porządkuj” (POST `/api/consent` z `CONSENT_VERSION`, potem `/api/proposal`) i „Nie teraz” (karta znika, komunikat `MESSAGES.consentRequired`, tekst w polu). Odpowiedź 403 z `code: "consent_required"` z `/api/proposal` (np. zgoda wycofana w innej karcie) też pokazuje kartę. Pod „Uporządkuj” link „Co wysyłamy do AI” do `/zgoda`. Przyciski ≥ 44 px, bez czerwieni.

#### 2. Strona `/zgoda`

**File**: `src/pages/zgoda.astro`, `src/components/consent/ConsentSettings.tsx`

**Intent**: Miejsce, gdzie zawsze widać, co wysyłamy, i gdzie zgodę wycofuje się tak łatwo, jak się ją wyraża.

**Contract**: SSR: `ConsentText` + stan („Zgoda wyrażona <data po polsku>” albo „Nie wyrażono zgody”); wyspa z jednym przyciskiem: „Wycofaj zgodę” (DELETE `/api/consent`) albo „Zgadzam się” (POST); po sukcesie stan zmienia się bez przeładowania; błąd → spokojny komunikat. Link „Wróć do zrzutu” do `/`. Tytuł „Co wysyłamy do AI · Trzy”.

#### 3. Trasy i dokumentacja

**File**: `src/middleware.ts`, `AGENTS.md`

**Intent**: `/zgoda` tylko dla zalogowanych; przyszły agent wie, że zmiana zakresu danych wymaga nowej wersji zgody.

**Contract**: `PROTECTED_ROUTES` + `"/zgoda"`; w `AGENTS.md` (Struktura i konwencje): trasa `/zgoda` w liście oraz zdanie: „Zgoda na AI: tabela `ai_consents`, wersja i treść w `src/lib/consent.ts`; każda zmiana dostawcy, modelu albo danych wysyłanych do modelu (reguła 6) wymaga podbicia `CONSENT_VERSION` i nowej treści.”

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Autor ogląda zrzuty ekranu (headless, szerokość telefonu): karta zgody, stan po „Nie teraz”, `/zgoda` z zgodą i bez; potwierdza, że napisy nazywają akcje (lekcja nr 2), brak czerwieni i że treść zgody jest zgodna z v1

**Implementation Note**: Po zielonych bramkach automatycznych zatrzymaj się na potwierdzenie autora (2.5) przed fazą 3.

---

## Phase 3: Smoke i produkcja

### Overview

Pełny przepływ zgody i izolacja na prawdziwym Supabase w CI, potem migracja na produkcji, przegląd i test autora.

### Changes Required:

#### 1. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: FR-015 i izolacja zgody sprawdzone na prawdziwej bazie, z pozytywnym strażnikiem przed każdą odmową (lekcja nr 7).

**Contract**: A po zalogowaniu: „proposal without consent is refused” (403, `consent_required`) **przed** krokiem zgody z fazy 1 — strażnikiem jest kolejny krok, w którym to samo żądanie po zgodzie daje 200. A: `/zgoda` pokazuje „Zgoda wyrażona” **przed** krokami B — pozytywny strażnik dla sprawdzeń B (F2, lekcja nr 7). B: `/zgoda` pokazuje „Nie wyrażono zgody”, `POST /api/proposal` → 403, `DELETE /api/consent` → 200 (usuwa tylko swój brak wiersza). A po krokach B: `/zgoda` pokazuje zgodę (B nie wycofał zgody A); `DELETE /api/consent` → 200; `POST /api/proposal` → 403; `/zgoda` → „Nie wyrażono zgody”. Kroki wycofania A na końcu, po wszystkich krokach, które potrzebują propozycji.

#### 2. Produkcja (bramka ręczna autora)

**File**: — (panel Supabase, GitHub)

**Intent**: Wdrożenie bez okna z błędami 503 i po przeglądzie (lekcje nr 4 i 6).

**Contract**: CI zielone → migracja `20261129200000_ai_consents.sql` w SQL Editor produkcyjnego Supabase → przegląd PR w porcjach → merge → test autora na telefonie.

### Success Criteria:

#### Automated Verification:

- W PR job `smoke` jest zielony i przechodzi kroki: odmowa bez zgody, zgoda → propozycja, izolacja B, wycofanie A → odmowa
- W PR job `ci` jest zielony

#### Manual Verification:

- Autor stosuje migrację `ai_consents` na produkcyjnym Supabase przed merge'em PR
- Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6)
- Autor na produkcji: pierwsze „Uporządkuj” pokazuje kartę zgody; „Nie teraz” zostawia tekst; zgoda porządkuje tekst; `/zgoda` → „Wycofaj zgodę” → kolejne „Uporządkuj” znów pokazuje kartę
- `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów

**Implementation Note**: Merge robi autor po migracji i przeglądzie.

---

## Treść zgody v1

Zaakceptowana przez autora 29.11 (kontrakt `CONSENT_TEXT`, wersja 1):

> **Zanim uporządkujemy Twój tekst**
>
> Żeby zaproponować plan dnia, wysyłamy do modelu AI:
>
> - tekst, który wpisujesz w pole,
> - dzisiejszą datę i godzinę (czas polski),
> - tytuły spraw z Twojej listy „Później”.
>
> Nie wysyłamy Twojego e-maila ani identyfikatorów konta.
>
> Model to Claude firmy Anthropic, a pośrednikiem jest OpenRouter. Ich serwery mogą być poza Unią Europejską. Oba działają w trybie bez przechowywania danych: tekst służy tylko do tej jednej propozycji, nie jest zapisywany ani używany do trenowania modeli.
>
> W tekście mogą się znaleźć informacje o zdrowiu albo o innych osobach. Wpisuj tylko to, czym chcesz się podzielić.
>
> Zgodę możesz wycofać w każdej chwili w „Co wysyłamy do AI”.

Przyciski w karcie: „Zgadzam się i porządkuj” / „Nie teraz”.

## Testing Strategy

### Unit Tests:

- `consent.test.ts`: `acceptConsent` (zła wersja → 409, złe ciało → 400, błąd magazynu → 500, sukces → 200), `withdrawConsent` (sukces także bez wiersza, błąd → 500), `hasCurrentConsent` (brak, stara wersja, bieżąca); test przypinający treść do wersji: cały `CONSENT_TEXT` porównany z zapisaną treścią v1, a przy rozjeździe test pada z komunikatem „zmieniłeś treść zgody — podbij CONSENT_VERSION” (F4).
- `plan-service.test.ts`: brak zgody i stara wersja → 403 z `consent_required`, model niewołany, `countRunsOn` i `recordRun` niewołane; błąd odczytu zgody → 503; zła treść zrzutu → 400 przed sprawdzeniem zgody; dotychczasowe testy z atrapą „zgoda jest”.

### Integration Tests:

- Smoke na lokalnym Supabase (faza 3): odmowa → zgoda → propozycja → plan → historia → izolacja B → wycofanie A → odmowa.

### Manual Testing Steps:

1. Pierwsze „Uporządkuj” na produkcji: karta zgody, treść zgodna z v1.
2. „Nie teraz”: komunikat, tekst w polu.
3. „Zgadzam się i porządkuj”: propozycja bez ponownego klikania.
4. „Co wysyłamy do AI” → `/zgoda` → „Wycofaj zgodę” → „Uporządkuj” znów pokazuje kartę.

## Performance Considerations

Jedno dodatkowe zapytanie po kluczu głównym przy każdym „Uporządkuj” i przy renderze `/` — pomijalne.

## Migration Notes

- Istniejący użytkownicy (w tym autor) nie mają wiersza zgody, więc przy najbliższym „Uporządkuj” zobaczą kartę.
- Migrację stosuje się na produkcji przed merge'em (bez tabeli bramka zwraca 503).
- S-08 („Usuń wszystkie dane”) musi usuwać także wiersz `ai_consents`; usunięcie konta w `auth.users` usuwa go kaskadą.
- Wycofanie: `drop table public.ai_consents` po cofnięciu kodu bramki.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-09), PRD FR-015
- Bramka limitu (wzorzec kolejności i fail closed): `src/lib/plan-service.ts:85`
- Konfiguracja ZDR: `src/lib/ai/openrouter-provider.ts:58`
- Wzorce: `src/lib/dumps-store.ts`, `src/components/history/DumpHistory.tsx`, `scripts/smoke.mjs`
- Lekcje: nr 1 (GET), 2 (nazwy akcji), 4 (weryfikacja wdrożenia), 6 (przegląd w porcjach), 7 (pozytywny strażnik)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Dane i bramka

#### Automated

- [x] 1.1 Testy przechodzą: `npm test` — 85a4e76
- [x] 1.2 Linting przechodzi: `npm run lint` — 85a4e76
- [x] 1.3 Sprawdzanie typów przechodzi: `npx astro check` — 85a4e76
- [x] 1.4 Build przechodzi: `npm run build` — 85a4e76
- [x] 1.5 W PR job `smoke` jest zielony: migracja stosuje się na czystej bazie, a dotychczasowe kroki przechodzą ze zgodą — 1b59c7b

#### Manual

- [x] 1.6 Autor przegląda migrację: polityki RLS na każdą operację, brak dostępu `anon`, kaskada z `auth.users` — 8b5a072

### Phase 2: Ekrany

#### Automated

- [x] 2.1 Testy przechodzą: `npm test` — 5cbba40
- [x] 2.2 Linting przechodzi: `npm run lint` — 5cbba40
- [x] 2.3 Sprawdzanie typów przechodzi: `npx astro check` — 5cbba40
- [x] 2.4 Build przechodzi: `npm run build` — 5cbba40

#### Manual

- [x] 2.5 Autor ogląda zrzuty ekranu: karta zgody, stan po „Nie teraz”, `/zgoda` z zgodą i bez; napisy nazywają akcje, brak czerwieni, treść zgodna z v1 — 5cbba40

### Phase 3: Smoke i produkcja

#### Automated

- [x] 3.1 W PR job `smoke` jest zielony i przechodzi kroki: odmowa bez zgody, zgoda → propozycja, izolacja B, wycofanie A → odmowa — 7bcabb7
- [x] 3.2 W PR job `ci` jest zielony — 7bcabb7

#### Manual

- [x] 3.3 Autor stosuje migrację `ai_consents` na produkcyjnym Supabase przed merge'em PR — produkcja 29.11: tabela 1, rls true, polityki 4
- [x] 3.4 Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6) — 3 porcje 29.11, poprawki 218b2cd
- [x] 3.5 Autor na produkcji: karta przy pierwszym „Uporządkuj”, „Nie teraz” zostawia tekst, zgoda porządkuje, wycofanie na `/zgoda` przywraca kartę — 85d57d6
- [x] 3.6 `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów — 85d57d6
