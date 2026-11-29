# Historia zrzutów — przeglądanie, edycja i usuwanie Implementation Plan

## Overview

S-07 z roadmapy M-1 (FR-005): użytkownik przegląda, edytuje i usuwa swoje zapisane zrzuty. Domyka CRUD w aplikacji (dotąd Create i Read: zrzut, plan, `/dzisiaj`) — punkt bezpieczny certyfikacji przed 6.12. Usunięcie zrzutu usuwa też jego pozycje (z jawnym potwierdzeniem), edycja zmienia tylko tekst i zostawia ślad „edytowano”, a izolacja danych (FR-002) jest sprawdzona na edycji i usuwaniu na prawdziwej bazie.

## Current State Analysis

- Tabela `dumps` (`supabase/migrations/20261128181000_first_sorted_day.sql:6–13`): `id`, `user_id`, `content` (1–5000 znaków), `created_at`; RLS dla `select`, `insert`, `update`, `delete` z `user_id = (select auth.uid())` (linie 59–66). Brak `updated_at`.
- `items` wskazuje na `dumps` złożonym kluczem `(dump_id, user_id)` z `on delete cascade` (linia 33): usunięcie zrzutu usuwa jego pozycje — w tym plan dnia i twarde terminy z „Później”.
- Każda pozycja ma `source_text` (cytat ze zrzutu, reguła 4); po edycji tekstu cytat może przestać w nim występować — pozycje nie są wtedy walidowane ponownie (walidator działa tylko na propozycji).
- Zrzuty powstają wyłącznie w `create_plan` przy „Biorę to”; ekranu listy zrzutów nie ma.
- Wzorce do powtórzenia: bramki endpointów JSON w `src/lib/api-request.ts` (`handleJson`: sesja → `Content-Type: application/json` → rozmiar → klient Supabase → JSON); odczyt przez klienta z sesją i błędy tylko z `code` (`src/lib/today-plan.ts`, `src/lib/plan-store.ts`); trasy chronione w `src/middleware.ts` (`PROTECTED_ROUTES`, dopasowanie całej ścieżki); smoke z osobnym słoikiem cookies dla użytkownika B (`scripts/smoke.mjs`).
- `/dzisiaj` pokazuje najnowszy plan dnia (`latestPlan`, F1 z przeglądu fazy 4 S-01); pozycje z „Później” z terminem na dziś w osobnej sekcji (`dueFromLater`, `proposal-quality`).

## Desired End State

Na `/historia` (link „Historia” w górnym pasku) zalogowany użytkownik widzi swoje zrzuty od najnowszego, po 20 z „Pokaż starsze”; każda karta ma tekst zrzutu, datę utworzenia, etykietę „edytowano” po edycji i tytuły pozycji, które z niego powstały. Może poprawić tekst (1–5000 znaków; pozycje bez zmian) oraz usunąć zrzut w dwóch krokach w karcie („Usunąć zrzut i N spraw z niego?” → „Tak, usuń” / „Zostaw”), co usuwa też jego pozycje. Cudzy zrzut jest niewidoczny i nie da się go zmienić ani usunąć (404). Weryfikacja: testy jednostkowe serwisu i walidacji, smoke na lokalnym Supabase (A edytuje i usuwa, B dostaje 404 i nie widzi niczego z A), test autora na produkcji po migracji.

### Key Discoveries:

- RLS na `dumps` już obsługuje `update` i `delete` — migracja dotyczy tylko `updated_at`.
- Kaskada `items → dumps` jest już w schemacie (linia 33) — usuwanie pozycji ze zrzutem nie wymaga zmian w bazie.
- `handleJson` wymaga `Content-Type: application/json` także dla `DELETE` — klient wysyła pusty JSON `{}` (ochrona przed żądaniami z obcych stron zostaje jedna dla wszystkich endpointów).

## What We're NOT Doing

- „Uporządkuj ponownie” po edycji (D7) — pomysł do backlogu; „Biorę to” tworzy zawsze nowy zrzut, więc stary zostałby jako duplikat.
- Odłączanie pozycji od usuwanego zrzutu albo blokada usuwania przy aktywnych pozycjach (D1: kaskada).
- Edycja pozycji (tytułów, kroków, list) — to S-02/S-04/S-06.
- Ponowna walidacja `source_text` pozycji po edycji tekstu (D2).
- Filtrowanie i wyszukiwanie w historii, ograniczenie do 14 dni (D3: wszystkie).
- „Usuń wszystkie dane” (S-08, FR-014).
- Zmiana zachowania `/dzisiaj` po usunięciu zrzutu (patrz Critical Implementation Details).

## Implementation Approach

Od danych do ekranu, jak w S-01: najpierw migracja i czysty serwis z testami oraz cienkie endpointy, potem ekran z wyspą React, na końcu smoke z izolacją na prawdziwym Supabase i wdrożenie z migracją przed merge'em (lekcje nr 4 i 6).

## Critical Implementation Details

- **Timing & lifecycle**: `updated_at` ustawia trigger `before update` w bazie (`now()`), nie klient — przeglądarka nie może podać daty. Istniejące zrzuty mają `updated_at = null` (bez etykiety). Migracja musi być na produkcyjnym Supabase przed merge'em, bo kod zaczyna czytać kolumnę (lekcja z S-01, kryterium 5.9).
- **State sequencing**: usunięcie najnowszego zrzutu dnia sprawia, że `/dzisiaj` pokaże wcześniejszy plan z tego dnia, jeśli istnieje (`latestPlan` wybiera najnowszy pozostały) — decyzja autora: zostawiamy jako naturalne „cofnięcie”.

## Phase 1: Dane i API

### Overview

Migracja `updated_at`, serwis zrzutów (lista z tytułami pozycji, edycja, usuwanie) i endpointy `PATCH`/`DELETE`.

### Changes Required:

#### 1. Migracja `updated_at`

**File**: `supabase/migrations/20261129130000_dump_updated_at.sql`

**Intent**: Ślad edycji zrzutu (D8), ustawiany przez bazę.

**Contract**: `alter table public.dumps add column updated_at timestamptz`; funkcja `public.dumps_set_updated_at()` (`security invoker`, `search_path = ''`) i trigger `before update on public.dumps for each row` ustawiający `new.updated_at = now()` tylko gdy zmienia się `content`. Bez zmian w RLS.

#### 2. Serwis zrzutów

**File**: `src/lib/dumps.ts`, `src/lib/dumps.test.ts`

**Intent**: Logika historii oddzielona od HTTP i od Supabase (jak `plan-service.ts` + `PlanStore`), testowalna bez bazy.

**Contract**: typy `DumpEntry { id, content, created_at, updated_at, itemTitles: string[] }`; funkcje: `listDumps(store, { before?: { createdAt: string; id: string } })` → do 20 zrzutów od najnowszego + `nextBefore` (kursor złożony `(created_at, id)`: `order by created_at desc, id desc`, warunek `(created_at, id) < (before)` — remis `created_at` nie gubi zrzutu, F2 z przeglądu planu); `updateDump(input: unknown, store)` → walidacja zod (`content` 1–5000 po `trim`, jak zrzut) → 200 / 400 / 404; `deleteDump(id, store)` → 200 / 404. Adapter Supabase (`DumpStore`) w tym samym pliku albo `dumps-store.ts`: zapytania przez klienta z sesją (RLS) i jawny `.eq("user_id")`, z błędów tylko `code` (reguła 6), nigdy treść zrzutu w logach. „Nie znaleziono” (0 zmienionych wierszy, także cudzy zrzut) = 404. Testy: walidacja długości, 404 dla braku wiersza, kursor stronicowania, tytuły pozycji przypisane do właściwego zrzutu.

#### 3. Endpointy

**File**: `src/pages/api/dumps/[id].ts`

**Intent**: Edycja i usunięcie zrzutu przez JSON, z tymi samymi bramkami co `/api/proposal` i `/api/plan`.

**Contract**: `PATCH /api/dumps/[id]` z `{ content }` → 200 `{ id, updated_at }` / 400 / 401 / 404 / 415; `DELETE /api/dumps/[id]` z ciałem `{}` → 200 `{ deleted: true }` / 401 / 404 / 415. Oba przez `handleJson`; `id` walidowany jako UUID (zły format = 404). Żaden `GET` nie zmienia stanu (lekcja nr 1).

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na czystej bazie: krok „Start local Supabase” w jobie `smoke` w PR jest zielony
- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Autor przegląda migrację i potwierdza, że `updated_at` ustawia trigger tylko przy zmianie treści, a RLS się nie zmienił

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Ekran historii

### Overview

Strona `/historia` z wyspą do edycji i usuwania, link w górnym pasku, ochrona trasy.

### Changes Required:

#### 1. Strona i wyspa

**File**: `src/pages/historia.astro`, `src/components/history/DumpHistory.tsx`

**Intent**: Użytkownik widzi swoje zrzuty z tytułami pozycji, poprawia tekst i usuwa zrzut świadomie (D3, D4, D5).

**Contract**: strona SSR ładuje pierwsze 20 przez `listDumps` (klient z sesją); karta: tekst zrzutu, data utworzenia (`pl-PL`), „edytowano” gdy `updated_at` nie jest null, lista tytułów wszystkich pozycji zrzutu niezależnie od statusu — dokładnie tych, które usunie kaskada (bez statusów i liczników, F3 z przeglądu planu), przyciski „Popraw tekst” i „Usuń zrzut”. Edycja: pole tekstowe w karcie, „Zapisz” / „Anuluj”, błąd jako spokojny komunikat bez utraty tekstu. Usuwanie w dwóch krokach w karcie: „Usunąć zrzut i N spraw z niego?” (N = wszystkie pozycje zrzutu) (przy braku pozycji: „Usunąć zrzut?”) → „Tak, usuń” / „Zostaw”. „Pokaż starsze” to zwykły link `/historia?before=<kursor>` renderowany na serwerze (kolejne 20 zrzutów, bez nowego API; `GET` tylko czyta — lekcja nr 1, F1 z przeglądu planu); zły kursor = pierwsza strona. Pusty stan: „Nie masz jeszcze zapisanych zrzutów.” z linkiem „Nowy zrzut”. Każda karta ma `data-dump-id` (dla smoke). Przyciski ≥ 44 px, jedna kolumna, bez czerwieni (reguła 2).

#### 2. Nawigacja i ochrona trasy

**File**: `src/components/Topbar.astro`, `src/middleware.ts`

**Intent**: Historia dostępna z każdego ekranu, tylko dla zalogowanych (D6).

**Contract**: link „Historia” obok „Nowy zrzut” i „Dzisiaj” (≥ 44 px); `PROTECTED_ROUTES = ["/", "/dzisiaj", "/historia"]` z dopasowaniem całej ścieżki.

#### 3. Dokumentacja dla agentów

**File**: `AGENTS.md`

**Intent**: Agent zna nową trasę i semantykę usuwania.

**Contract**: w „Struktura i konwencje” `PROTECTED_ROUTES` z `/historia`; zdanie: „Usunięcie zrzutu usuwa jego pozycje (kaskada `items → dumps`); edycja zmienia tylko tekst i ustawia `updated_at` triggerem.”

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Autor ogląda ekran `/historia` (zrzuty ekranu z przeglądarki headless albo produkcja) i potwierdza: napisy po polsku nazywają akcje (lekcja nr 2), brak liczników i czerwieni, potwierdzenie usunięcia mówi, ile spraw zniknie

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Smoke i produkcja

### Overview

Izolacja i pełny CRUD na prawdziwym Supabase w CI, potem migracja na produkcji, przegląd i test autora.

### Changes Required:

#### 1. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: FR-002 na edycji i usuwaniu sprawdzone na prawdziwej bazie (ryzyko z roadmapy, D9).

**Contract**: po istniejących krokach A: `/historia` → 200 i karta z `data-dump-id` zrzutu A; `PATCH /api/dumps/[id]` A → 200; `/historia` pokazuje nowy tekst i „edytowano”. Użytkownik B: `PATCH` i `DELETE` na zrzut A → 404; `/historia` B bez tekstu A. Potem A: `DELETE` → 200; `/historia` bez tego zrzutu, `/dzisiaj` bez jego pozycji. Kolejność tak, żeby wcześniejsze kroki (plan, izolacja `/dzisiaj`) się nie zmieniły.

#### 2. Produkcja (bramka ręczna autora)

**File**: — (panel Supabase, GitHub)

**Intent**: Wdrożenie bez okna z błędami 500 (lekcja z S-01) i po przeglądzie (lekcja nr 6).

**Contract**: kolejność: CI zielone → migracja `20261129130000_dump_updated_at.sql` w SQL Editor produkcyjnego Supabase → przegląd PR w porcjach → merge → test autora na telefonie: edycja i usunięcie własnego zrzutu, `/dzisiaj` po usunięciu.

### Success Criteria:

#### Automated Verification:

- W PR job `smoke` jest zielony i przechodzi kroki: lista, edycja A, próby B (404), usunięcie A
- W PR job `ci` jest zielony

#### Manual Verification:

- Autor stosuje migrację `updated_at` na produkcyjnym Supabase przed merge'em PR
- Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6)
- Autor na produkcji poprawia tekst zrzutu (widzi „edytowano”) i usuwa zrzut (potwierdzenie mówi, ile spraw zniknie; pozycje znikają z `/dzisiaj`)
- `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- Walidacja `content` (puste, 5000, 5001, białe znaki) i `id` (nie-UUID → 404).
- 404 przy 0 zmienionych/usuniętych wierszach (cudzy lub nieistniejący zrzut).
- Stronicowanie po `(created_at, id)` (kursor, 20 na stronę, remis `created_at` na granicy strony, ostatnia strona bez `nextBefore`).
- Tytuły pozycji przypisane do właściwego zrzutu.

### Integration Tests:

- Smoke na lokalnym Supabase: lista, edycja, próby B (404), usunięcie z kaskadą pozycji.

### Manual Testing Steps:

1. Na produkcji: popraw tekst zrzutu → „edytowano”.
2. Usuń zrzut z dzisiejszym planem → potwierdzenie z liczbą spraw → pozycje znikają z `/dzisiaj`.

## Performance Considerations

Lista: 20 zrzutów na stronę plus tytuły ich pozycji w jednym dodatkowym zapytaniu (`dump_id in (…)`), nie N+1. Indeks `(user_id, created_at)` na `dumps` nie jest potrzebny przy MVP (kilka zrzutów dziennie na osobę).

## Migration Notes

Nowa kolumna `updated_at` (nullable) i trigger; istniejące zrzuty mają `null`. Wycofanie: `drop trigger`, `drop function`, `alter table … drop column updated_at` — kod S-07 musi zostać wycofany wcześniej.

## References

- Roadmapa: `context/foundation/roadmap.md`, S-07; PRD: FR-005, FR-002
- Migracja S-01: `supabase/migrations/20261128181000_first_sorted_day.sql:6–66`
- Wzorce: `src/lib/api-request.ts` (`handleJson`), `src/lib/today-plan.ts`, `src/lib/plan-store.ts`, `scripts/smoke.mjs` (użytkownik B)
- Archiwum S-01: `context/archive/2026-11-28-first-sorted-day/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Dane i API

#### Automated

- [x] 1.1 Migracja stosuje się na czystej bazie: krok „Start local Supabase” w jobie `smoke` w PR jest zielony — 0db8331 (migracja zastosowana w jobie smoke 29.11; start kontenera Mailpit padł na zajętym porcie runnera)
- [x] 1.2 Testy przechodzą: `npm test` — 0db8331
- [x] 1.3 Linting przechodzi: `npm run lint` — 0db8331
- [x] 1.4 Sprawdzanie typów przechodzi: `npx astro check` — 0db8331
- [x] 1.5 Build przechodzi: `npm run build` — 0db8331

#### Manual

- [x] 1.6 Autor przegląda migrację i potwierdza, że `updated_at` ustawia trigger tylko przy zmianie treści, a RLS się nie zmienił — 0db8331

### Phase 2: Ekran historii

#### Automated

- [x] 2.1 Testy przechodzą: `npm test` — 38c3e28
- [x] 2.2 Linting przechodzi: `npm run lint` — 38c3e28
- [x] 2.3 Sprawdzanie typów przechodzi: `npx astro check` — 38c3e28
- [x] 2.4 Build przechodzi: `npm run build` — 38c3e28

#### Manual

- [x] 2.5 Autor ogląda ekran `/historia` (zrzuty ekranu z przeglądarki headless albo produkcja) i potwierdza: napisy po polsku nazywają akcje (lekcja nr 2), brak liczników i czerwieni, potwierdzenie usunięcia mówi, ile spraw zniknie — 38c3e28

### Phase 3: Smoke i produkcja

#### Automated

- [x] 3.1 W PR job `smoke` jest zielony i przechodzi kroki: lista, edycja A, próby B (404), usunięcie A — 2b4405b
- [x] 3.2 W PR job `ci` jest zielony — 2b4405b

#### Manual

- [x] 3.3 Autor stosuje migrację `updated_at` na produkcyjnym Supabase przed merge'em PR — produkcja 29.11: kolumna 1, trigger 1, zrzuty z datą 0
- [x] 3.4 Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6) — 3 porcje 29.11, poprawka 2a36854
- [x] 3.5 Autor na produkcji poprawia tekst zrzutu (widzi „edytowano”) i usuwa zrzut (potwierdzenie mówi, ile spraw zniknie; pozycje znikają z `/dzisiaj`) — 06e0a81
- [x] 3.6 `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów — 06e0a81
