# Nowy dzień o 4:00 bez zaległości (S-05, FR-012) — plan implementacji

## Overview

S-05 z roadmapy (FR-012, `context/foundation/prd.md:90`). Po granicy dnia (4:00 Europe/Warsaw) „Dzisiaj” startuje puste. Niezrobione pozycje wracają do „Później”, a reguła jest liczona przy odczycie, bez zapisu przy otwarciu strony. Na pustym `/dzisiaj` łagodna karta „Z wczoraj możesz kontynuować” pozwala wybrać do 3 niezrobionych pozycji z ostatniego planu i przenieść je przyciskiem „Weź na dziś”. Przy okazji: `items.done_at` ustawiany triggerem, domknięcie F2 z S-01 (twardy termin ze starszego planu dnia) oraz F1 i F5 z S-04. Wszystkie decyzje produktowe są w `change.md` (pytania 1–7). Ten plan je tylko koduje.

## Current State Analysis

- **Plan dnia = `dump_id` najnowszego wiersza dnia.** `loadToday` czyta wiersze z `day_key = dziś` posortowane `created_at desc, dump_id` (`src/lib/today-plan.ts:56-67`), a `latestPlan` bierze `rows[0].dump_id` (`today-plan.ts:34-47`). Najnowszym planem może być plan bez pozycji „today”. Wtedy „Dzisiaj” jest puste, celowo (F1 z przeglądu fazy 4, komentarz `today-plan.ts:31-32`).
- **Nic nie wraca do „Później”.** Pozycje `today` z wczoraj zostają `bucket='today'` z wczorajszym `day_key`. Nie widać ich nigdzie: nie ma ich ani w „Dzisiaj”, ani w terminach. F2 z S-01: po drugim „Biorę to” twardy termin ze starszego planu dnia znika z widoku (`context/archive/2026-11-28-first-sorted-day/follow-ups/review-fixes.md`, sekcja „Z implementacji fazy 4”).
- **Sekcja terminów filtruje `bucket='later'` w SQL** (`today-plan.ts:111`) i w czystej funkcji (`today-plan.ts:88`), więc nowa reguła „Później” wymaga zmiany obu miejsc.
- **`create_plan`** zapisuje wszystkie pozycje z jednym `p_day_key` i odrzuca więcej niż 3 pozycje „today” (`supabase/migrations/20261128181000_first_sorted_day.sql:88-133`, `:107`). Kolumna `pick_count` istnieje, ale nic jej nie zmienia (`:28`). Polityka `items_update_own` pozwala aktualizować własne wiersze (`:72`).
- **Wzorzec triggera:** `dumps_set_updated_at` (`supabase/migrations/20261129130000_dump_updated_at.sql:8-28`): `security invoker`, `search_path = ''`, `revoke … from public, anon`, ręczna zmiana nadpisywana.
- **`ItemStatus` jest zdefiniowany dwa razy** (`src/lib/items.ts:9`, `src/lib/today-undo.ts:8`), do tego literał w `items-store.ts:10` (F5). Wyspa `TodayList` importuje `today-undo` (`src/components/today/TodayList.tsx:5`).
- **Stan pusty** to karta sky z „Wpisz, co masz w głowie” (`src/pages/dzisiaj.astro:65-72`). Pod nią może wyrenderować się sekcja terminów (`:73-77`). To D1 z `context/changes/today-ui-contract/research.md:88`.
- **Brak testów SQL i katalogu `supabase/tests/`.** CI `smoke` startuje lokalny Supabase (`.github/workflows/ci.yml:43-46`, CLI przypięte `2.122.1`).
- **Smoke nie przestawia zegara.** `day_key` liczy serwer (`src/lib/plan-service.ts:145`). Użytkownik C ma ręczny plan z 1 pozycją (`scripts/smoke.mjs:461`), a później zostaje usunięty (S-08).

## Desired End State

- Po 4:00 `/dzisiaj` pokazuje pusty plan. Wczorajsze niezrobione pozycje nie są oznaczone jako zaległe i nie mają liczników.
- Gdy plan jest pusty, a ostatni plan sprzed dziś ma niezrobione pozycje „today”, widać kartę sky „Z wczoraj możesz kontynuować”. Każda pozycja ma pole wyboru (nic nie jest zaznaczone domyślnie, można wybrać do 3). Pod listą jest przycisk „Weź na dziś” i link „Wpisz, co masz w głowie”. Po „Weź na dziś” strona przeładowuje się, a wybrane pozycje są planem dnia (`pick_count` +1).
- „Później” (widok) = `bucket='later'` albo (`bucket='today'`, poza bieżącym planem dnia, `status='active'`). Aktywne pozycje `is_hard` z terminem ≤ dziś spoza bieżącego planu, w tym ze starszego planu tego samego dnia (F2), są w sekcji „Z terminem na dziś”. Zrobione pozycje nigdy nie wracają.
- `items.done_at` jest ustawiany przez bazę: przejście na `done` → `now()`, wyjście z `done` → `null`, ręczna zmiana nadpisana. W UI nigdzie się nie pojawia.
- Testy pgTAP (`supabase test db`) w jobie `smoke` pokrywają trigger, F1 i funkcję „Weź na dziś”. Vitest pokrywa czystą funkcję widoku dnia. Smoke pokrywa „Weź na dziś” i izolację B.

### Key Discoveries:

- Tożsamości planu (`dump_id` + kolejność `created_at`) nie da się użyć dla przeniesionych pozycji. Mają stare `created_at`. Jeśli dziś istnieje plan bez pozycji „today” (wszystko w „Później”), to on dalej byłby „najnowszy” i przeniesione pozycje by zniknęły. Potrzebna jest osobna chwila wejścia do planu: `items.planned_at` (`today-plan.ts:36`, F1 z fazy 4).
- `create_plan` wstawia wiersze w jednej transakcji, więc `default now()` daje wszystkim pozycjom planu ten sam `planned_at`. Funkcji nie trzeba zmieniać (decyzja 3).
- Ostatni plan ma najwyżej 3 pozycje „today” (`create_plan`, `:107`; ręczny plan też ≤ 3), więc kandydatów do kontynuacji jest najwyżej 3. Limit 3 w UI i na serwerze to obrona, nie scenariusz codzienny.
- Statyczna trasa `src/pages/api/items/take.ts` ma w Astro pierwszeństwo przed `[id].ts`. `[id].ts` obsługuje tylko `PATCH`, więc nie ma kolizji.
- Zgoda na AI mówi o „tytułach spraw z Twojej listy »Później«” (`src/lib/consent-text.ts:17`), a `laterTitles` czyta tylko `bucket='later'` (`src/lib/plan-store.ts:23-34`). Patrz ryzyko R3.

## What We're NOT Doing

- Bez crona i bez zapisu przy otwarciu `/dzisiaj` (lekcja nr 1, decyzja 2). Jedyny zapis to „Weź na dziś” po kliknięciu (reguła 3).
- Bez zmian w `create_plan` (decyzja 3) i w `PATCH /api/items/[id]`.
- Bez widoku „Później”, archiwizacji po 14 dniach i liczników (S-06, FR-013). Skutek (F2 z przeglądu planu): pozycje, które wróciły do „Później”, są widoczne w UI tylko przez kartę kontynuacji (gdy plan dnia jest pusty) i sekcję terminów (`is_hard`, termin ≤ dziś). Po nowym „Biorę to” wczorajsze niezrobione pozycje bez twardego terminu nie są nigdzie widoczne aż do S-06; dane zostają. Handoff to opisuje, a S-06 idzie zaraz po B3.
- Bez granicy dnia per użytkownik (B3, następny slice, `context/research/backlog.md:310`) i bez osobnego mechanizmu wieczornego planu (B2: wystarcza karta, decyzja 5).
- `done_at` nie pojawia się w UI ani w API (reguła 2).
- Bez zmiany `laterTitles` i danych wysyłanych do modelu, bez podbicia `CONSENT_VERSION` (R3).
- Bez furtki zegara w kodzie produkcyjnym i bez Playwrighta (decyzja 7). Smoke „cofa” plan C o dzień zapytaniem SQL w CI.
- Bez zmian w `/historia`.

## Implementation Approach

Kolejność „dane → odczyt → zapis i UI”. Analogia SQL/ETL: faza 1 dokłada kolumny i trigger audytowy (`done_at`, jak `updated_at`) oraz klucz wersji planu (`planned_at`). Faza 2 to „widok” liczony w TypeScripcie przy każdym odczycie: jedna czysta funkcja klasyfikuje wiersze na plan, terminy i kandydatów do kontynuacji. Faza 3 to jedna procedura składowana (`take_for_today`), która w jednej transakcji sprawdza kandydatów i regułę 1, a potem przestawia `day_key`/`planned_at`/`pick_count`. Do tego cienki endpoint, wyspa karty i smoke.

Wybory techniczne:

| Wybór                                                                                                                 | Uzasadnienie                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items.planned_at timestamptz not null` (backfill `= created_at`, potem `default now()`)                              | Tożsamość planu dnia = grupa `(day_key, dump_id)`, a najnowsza to ta z największym `planned_at`. Przeniesione pozycje dostają `planned_at = now()`, więc są najnowszym planem dnia nawet przy istniejącym dziś planie bez pozycji „today”. `create_plan` bez zmian. |
| „Weź na dziś” jako funkcja SQL `take_for_today(p_item_ids uuid[], p_day_key date)` (`security invoker`, RLS)          | Sprawdzenie kandydatów, reguła 1 i zapis w jednej transakcji, z blokadą wierszy ostatniego planu. Dwa szybkie kliknięcia albo dwie karty nie przeniosą pozycji dwa razy. Wzorzec `create_plan`.                                                                     |
| `p_day_key` liczy serwer (`dayKey(new Date())`), nie klient                                                           | Jak w `create_plan`: klient nie wybierze dnia.                                                                                                                                                                                                                      |
| Kandydaci = aktywne pozycje „today” najnowszej grupy z `day_key < dziś`, **bez** pozycji pokazanych w sekcji terminów | Jedna pozycja w jednym miejscu: twardy termin i tak jest widoczny z polem do odhaczenia (reguła 7). Serwer przyjmuje każdego aktywnego kandydata (nadzbiór), bo ograniczenie UI to wygoda, nie bezpieczeństwo.                                                      |
| Po sukcesie wyspa przeładowuje `/dzisiaj`                                                                             | Plan czyta serwer (SSR), tak jak po „Biorę to”. Nie ma drugiej logiki planu w przeglądarce.                                                                                                                                                                         |
| Kolejność błędów w funkcji: kandydaci (404), potem zajęty dzień (409)                                                 | Cudze id zawsze dają 404 (izolacja, smoke), niezależnie od stanu dnia atakującego.                                                                                                                                                                                  |

## Critical Implementation Details

- **Lustro TS ↔ SQL.** „Najnowszy plan dnia” liczą dwa miejsca: `latestPlan` (odczyt) i `take_for_today` (strażnik reguły 1). Oba sortują `planned_at desc, created_at desc, dump_id asc`, a do wyboru planu biorą wiersze dnia w każdym koszyku i statusie (jak dziś `rows[0]`). Komentarz w obu miejscach wskazuje drugie. pgTAP i Vitest mają przypadek „najnowszy plan dnia bez pozycji today”.
- **Kolejność w migracji 1:** `add column planned_at timestamptz` (nullable) → `update … set planned_at = created_at` → `set default now()` → `set not null`. Samo `add column … not null default now()` dałoby wszystkim starym wierszom czas migracji. Migracja jest addytywna (expand), więc działa z kodem już wdrożonym na produkcji (lekcja nr 8).
- **Blokada w `take_for_today`:** `select … for update` na wierszach ostatniego planu **przed** sprawdzeniem „dziś pusty”. W READ COMMITTED druga, czekająca transakcja po zwolnieniu blokady widzi przeniesione wiersze i kończy się 404 albo 409, a nie podwójnym ruchem.
- **Smoke a zegar:** krok-fixture przesuwa `day_key` pozycji C o −1 przez `psql "$SMOKE_DB_URL"` (`execFileSync`, e-mail jako zmienna `-v`, bez powłoki). Superuser omija RLS, ale to tylko lokalna baza CI. `SMOKE_DB_URL` pochodzi z `supabase status -o env` (`DB_URL`).
- **Prywatność (reguła 6):** endpoint loguje tylko `items.take.failed` z `code`. Diagnostyka smoke podaje liczby i id, nigdy tytułów.

## Phase 1: Dane — `done_at`, `planned_at`, F5 i testy SQL

### Overview

Migracja z dwiema kolumnami i triggerem, jeden moduł statusu, pierwsze testy pgTAP z krokiem w CI. Zachowanie aplikacji się nie zmienia.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/20261204120000_new_day_reset.sql` (nowy)

**Intent**: `done_at` jako ślad audytowy ustawiany wyłącznie przez bazę (decyzja 4) oraz `planned_at` jako chwila wejścia pozycji do planu dnia (tożsamość planu dla fazy 2 i 3).

**Contract**:

- `items.done_at timestamptz` (nullable, istniejące wiersze `null`).
- Funkcja `public.items_set_done_at()` + trigger `items_set_done_at` `before insert or update on public.items for each row`. INSERT: `status='done'` → `now()`, inaczej `null`. UPDATE: przejście na `done` z innego statusu → `now()`; `done` → `done` → `old.done_at`; każdy inny status → `null`. Wartość z klienta zawsze nadpisana. `security invoker`, `set search_path = ''`, `revoke execute … from public, anon` (wzorzec `20261129130000_dump_updated_at.sql`).
- `items.planned_at timestamptz not null default now()` z backfillem `= created_at` (kolejność w Critical Implementation Details).
- Bez nowego indeksu: istniejący `items_user_day_idx (user_id, day_key)` wystarcza przy ≤ 30 wierszach na dzień.
- Komentarz nagłówka: S-05, decyzja 4, „migracja na produkcji przed merge'em”.

#### 2. Jeden typ statusu (F5)

**File**: `src/lib/item-status.ts` (nowy), `src/lib/items.ts`, `src/lib/items-store.ts`, `src/lib/today-undo.ts`, `src/lib/today-plan.ts`, `src/components/today/TodayList.tsx`

**Intent**: Jedno źródło dla statusów przełączalnych, bez zależności (bez zod), żeby wyspa nie wciągała walidatora, a typy się nie rozjechały.

**Contract**: `export const SWITCHABLE_STATUSES = ["active", "done"] as const; export type ItemStatus = (typeof SWITCHABLE_STATUSES)[number];`. `items.ts` buduje `z.enum(SWITCHABLE_STATUSES)` i reeksportu nie robi. `items-store.ts:10` używa stałej. `today-undo.ts` importuje typ (bez własnej definicji). `TodayItem.status: ItemStatus`. Kontrola: `grep -rn 'type ItemStatus =' src` → 1 wynik, `item-status.ts` nie importuje `astro/zod`.

#### 3. Testy pgTAP

**File**: `supabase/tests/items_done_at.test.sql` (nowy)

**Intent**: Pierwszy test SQL na prawdziwej bazie (decyzja 6): trigger `done_at` i F1 (filtr statusu źródłowego w `UPDATE`), z pozytywnym strażnikiem w tym samym przebiegu (lekcja nr 7).

**Contract**: `begin; create extension if not exists pgtap with schema extensions; select plan(n); … select * from finish(); rollback;`. Dane: użytkownik w `auth.users` (jako `postgres`), zrzut i pozycje. Potem `set local role authenticated` i `set_config('request.jwt.claims', '{"sub": …, "role": "authenticated"}', true)`, żeby zapytania szły przez RLS jak w `items-store.ts`. Przypadki:

- `active` → `done`: `done_at` nie jest `null`; ponowny zapis `done` → `done` nie zmienia `done_at`.
- `done` → `active`: `done_at is null`.
- Ręczne `update … set done_at = '2000-01-01'` przy `status='active'` → `null`; przy `done` → wartość sprzed zmiany (nie 2000-01-01).
- INSERT z `status='done'` i własnym `done_at` → `done_at` ≈ `now()`.
- F1 (kształt zapytania z `items-store.ts:20-26`): `results_eq($$ with u as (update public.items set status = 'active' where id = <dismissed> and status in ('active','done') returning 1) select count(*)::int from u $$, $$ values (0) $$)`; strażnik: to samo na pozycji `active` → `values (1)`. Do tego: wiersz `dismissed` dalej `dismissed`.
- `planned_at`: pozycje z `create_plan` mają `planned_at` niepuste i równe dla całego planu.

#### 4. Krok w CI

**File**: `.github/workflows/ci.yml`

**Intent**: pgTAP w jobie `smoke`, zaraz po starcie lokalnego Supabase (decyzja 6). W sesji agenta nie ma Dockera, więc to jedyne miejsce, gdzie testy SQL się wykonają.

**Contract**: nowy krok `- name: Run SQL tests (pgTAP)` z `run: supabase test db` między „Start local Supabase” a „Configure secrets…”. CLI zostaje przypięte (`2.122.1`, lekcja nr 3).

### Success Criteria:

#### Automated Verification:

- Testy pgTAP `items_done_at.test.sql` (trigger `done_at`, F1 z strażnikiem, `planned_at`) przechodzą w kroku `supabase test db` w CI
- `ItemStatus` zdefiniowany raz, w `src/lib/item-status.ts` bez importu zod
- `npm run lint`, `npm run lint:ui`, `npx astro check`, `npm test` i `npm run build` przechodzą
- CI na gałęzi zielone (job `ci` i `smoke` z nowym krokiem)

#### Manual Verification:

- Przegląd diffu migracji: `security invoker`, `search_path = ''`, `revoke`, backfill `planned_at` przed `not null`
- Autor stosuje migrację `20261204120000_new_day_reset.sql` na produkcyjnym Supabase przed merge'em i sprawdza ją zapytaniem kontrolnym

**Implementation Note**: Po fazie i zielonym CI pauza na potwierdzenie autora. Migrację na produkcji autor może zastosować od razu po przeglądzie (jest addytywna) albo razem z migracją z fazy 3, zawsze przed merge'em PR.

---

## Phase 2: Widok dnia przy odczycie (reguła „Później”, F2, kandydaci)

### Overview

Jedna czysta funkcja klasyfikuje wiersze na plan dnia, terminy i kandydatów do kontynuacji. `/dzisiaj` czyta przez nią. Widoczna zmiana po tej fazie: twarde terminy ze starszego planu dnia i z wczorajszego planu są w „Z terminem na dziś” (F2, reguła 7). Karta kontynuacji przychodzi w fazie 3.

### Changes Required:

#### 1. Czysta funkcja widoku

**File**: `src/lib/today-plan.ts`, `src/lib/today-plan.test.ts`

**Intent**: „Później” jako widok liczony przy odczycie (decyzje 2 i 3), w jednym miejscu, testowalny bez bazy i bez zegara (decyzja 7). Funkcja nie polega na kolejności z zapytania. Sortuje sama.

**Contract**:

- `DayRow` dostaje `day_key: string` i `planned_at: string`.
- `planOrder(a, b)`: `planned_at desc, created_at desc, dump_id asc` (lustro SQL, komentarz wskazuje `take_for_today`).
- `latestPlan(rows, day)`: wiersze z `day_key === day`, najnowsza grupa po `planOrder` (dowolny koszyk i status, jak dziś), z niej `bucket='today'` i `active|done`, sort `position`, `slice(0, MAX_TODAY)`.
- `isLater(row, planIds: Set<string>)`: `row.status === "active" && (row.bucket === "later" || !planIds.has(row.id))`. Eksport dla S-06.
- `dueFromLater(rows, day, plan)`: kandydaci `isLater` + `is_hard` + `due_date <= day`. Dalej działa deduplikacja tytuł+termin i sortowanie jak dziś (`today-plan.ts:76-97`).
- `continuationFrom(rows, day, due)`: wiersze z `day_key < day`, najnowsza grupa po `(day_key desc, planOrder)`, z niej `bucket='today'`, `status='active'`, bez id z `due`, sort `position`, najwyżej `MAX_TODAY`.
- `dayView(rows, day): { plan: TodayItem[]; due: TodayItem[]; continuation: TodayItem[] }` składa trzy powyższe (wiersze deduplikowane po `id`).
- `loadDay(db, userId, day): Promise<DayView>` zastępuje `loadToday` i `loadDueFromLater`. Trzy zapytania przez RLS w `Promise.all`, wszystkie z `.eq("user_id")`:
  - dzień: `day_key = day`, `order planned_at desc`, `limit 30`;
  - terminy: `status = active`, `is_hard`, `due_date <= day`, **bez** filtra `bucket`, `limit 20`;
  - poprzedni plan: `day_key < day`, `order day_key desc, planned_at desc, created_at desc, dump_id`, `limit 30`. Jeden plan ma ≤ 30 wierszy (`MAX_ITEMS`), a sortowanie trzyma grupę w jednym ciągu.
- Błąd → `TodayReadError(code)` jak dziś.
- Testy (decyzja 7, `day` jako tekst):
  - plan z wczoraj z niezrobionymi pozycjami → `plan` pusty, niezrobione w `continuation`, zrobione nie;
  - dwa plany dziś → starszy aktywny „today” jest `isLater`, a jego `is_hard` z terminem ≤ dziś jest w `due` (F2);
  - `is_hard` z wczoraj z terminem ≤ dziś → w `due`, nie w `continuation`;
  - `done` (z wczoraj, ze starszego planu, z „Później”) → nie ma go w `due` ani w `continuation`;
  - najnowszy plan dnia bez pozycji „today” → `plan` pusty (F1 z fazy 4 zostaje);
  - grupa przeniesiona (stary `dump_id`, stare `created_at`, `day_key` dziś, nowy `planned_at`) wygrywa z dzisiejszym planem bez pozycji „today”;
  - wiersze w losowej kolejności dają ten sam wynik.
- Istniejące testy `latestPlan`/`dueFromLater` dostosowane do nowych sygnatur, sens bez zmian.

#### 2. Strona

**File**: `src/pages/dzisiaj.astro`

**Intent**: Jedno wywołanie `loadDay` zamiast dwóch, ten sam układ i te same stany.

**Contract**: `const { plan, due } = await loadDay(db, user.id, day)`. `continuation` podłącza faza 3. `TodayList` dostaje `items={plan} dueItems={due}`. Stany błędu i pustego planu bez zmian.

### Success Criteria:

#### Automated Verification:

- Testy Vitest widoku dnia w `today-plan.test.ts` (wczorajszy plan, starszy plan dnia, `is_hard` ≤ dziś, `done` nie wraca, plan bez pozycji today, grupa przeniesiona, losowa kolejność) przechodzą
- `npm run lint`, `npm run lint:ui`, `npx astro check`, `npm test` i `npm run build` przechodzą
- Smoke w CI przechodzi bez zmian (3 karty po dwóch planach, izolacja B)

#### Manual Verification:

- Przegląd diffu: odczyt `/dzisiaj` wykonuje tylko `select` (żadnego zapisu przy otwarciu), brak logów z treścią
- Na produkcji po merge'u: po drugim „Biorę to” twardy termin ze starszego planu dnia jest w „Z terminem na dziś”

**Implementation Note**: Po fazie pauza na potwierdzenie autora. Kryterium produkcyjne 2.5 sprawdzamy po merge'u, razem z fazą 3.

---

## Phase 3: „Weź na dziś” — funkcja SQL, endpoint, karta, smoke

### Overview

Zapis kontynuacji (jedyny nowy zapis w S-05), karta sky na pustym `/dzisiaj`, stany na `/dev/dzisiaj-stany`, smoke z izolacją i dokumenty.

### Changes Required:

#### 1. Funkcja SQL

**File**: `supabase/migrations/20261204130000_take_for_today.sql` (nowy)

**Intent**: Przeniesienie wybranych kandydatów do planu dnia w jednej transakcji. Reguła 1 i własność sprawdzone w bazie (decyzja 1).

**Contract**: `public.take_for_today(p_item_ids uuid[], p_day_key date) returns int` (liczba przeniesionych), `security invoker`, `search_path = ''`, `grant execute … to authenticated`, `revoke … from public, anon`. Kroki:

1. `auth.uid()` null → `42501`.
2. Unikalne id, liczba 1–3 → inaczej `22023`.
3. Ostatni plan sprzed dnia: najnowsza grupa `(day_key, dump_id)` z `day_key < p_day_key` (sort `day_key desc, planned_at desc, created_at desc, dump_id`). Jej wiersze `for update`.
4. Każde id musi być wierszem tej grupy z `bucket='today'`, `status='active'` (RLS ukrywa cudze) → inaczej `P0002`.
5. Reguła 1: najnowsza grupa z `day_key = p_day_key` (ta sama kolejność) ma wiersz `bucket='today'` ze statusem `active|done` → `55000`.
6. `update … set day_key = p_day_key, planned_at = now(), pick_count = pick_count + 1 where id = any(ids) and user_id = auth.uid()`.

Fragment kontraktu dla kroku 3, bo kolejność i blokada nie są oczywiste:

```sql
select day_key, dump_id into v_prev from public.items
 where user_id = v_user_id and day_key < p_day_key
 order by day_key desc, planned_at desc, created_at desc, dump_id
 limit 1;
perform 1 from public.items
 where user_id = v_user_id and day_key = v_prev.day_key and dump_id = v_prev.dump_id
 for update;
```

**File**: `supabase/tests/take_for_today.test.sql` (nowy)

**Contract**: pgTAP przez RLS (jak w fazie 1). Przypadki:

- sukces: 2 z 3 kandydatów → zwraca 2; mają `day_key` dziś, `pick_count = 1` i `planned_at > created_at`; trzeci zostaje na wczoraj;
- 4 id → `throws_ok … '22023'`;
- id pozycji `done`, z `bucket='later'` albo ze starszego (nie ostatniego) planu → `P0002`;
- id innego użytkownika → `P0002`; strażnik: to samo id u właściciela przechodzi;
- dziś plan z pozycją → `55000`; dziś najnowszy plan bez pozycji „today” → sukces;
- ponowne wzięcie tego samego id → `P0002`.

#### 2. Logika i magazyn

**File**: `src/lib/items.ts`, `src/lib/items-store.ts`, `src/lib/items.test.ts`

**Intent**: Walidacja ciała i mapowanie kodów bazy na odpowiedzi, testowalne na atrapie magazynu (wzorzec `setItemStatus`).

**Contract**: `ItemStore.takeForToday(ids: string[], day: string): Promise<number>` → `db.rpc("take_for_today", { p_item_ids, p_day_key })`, błąd → `StoreError(code)`. `takeForToday(input, store, day): Promise<ServiceResult>`. Schemat `z.object({ itemIds: z.array(z.guid()).min(1).max(MAX_TODAY) })` z unikalnością → inaczej 400 `TAKE_MESSAGES.badRequest`. Mapowanie `StoreError.code`: `22023` → 400, `P0002` → 404 `notFound`, `55000` → 409 `planExists`, inne → 500 `failed` + `console.warn("items.take.failed", { code })`. Sukces → 200 `{ redirect: "/dzisiaj" }`. Komunikaty po polsku, łagodne, bez winy (np. „Na dziś masz już plan. Odśwież stronę.”). Testy: 200, 400 (0 id, 4 id, duplikat, nie-guid), 404, 409, 500 bez treści w logu, `day` przekazany do magazynu.

#### 3. Endpoint

**File**: `src/pages/api/items/take.ts` (nowy)

**Intent**: Cienki `POST` przez `handleJson` (401, 415, 413, 503, 400), bez `GET` (lekcja nr 1).

**Contract**: `POST /api/items/take` `{ itemIds: string[] }` → 200 `{ redirect }` | 400 | 401 | 404 | 409 | 500. Dzień: `dayKey(new Date())` po stronie serwera. Bramki: `signIn: "Zaloguj się, żeby wziąć pozycje na dziś."`, `unavailable: "Branie pozycji na dziś jest chwilowo niedostępne. Spróbuj za chwilę."`.

#### 4. Karta kontynuacji

**File**: `src/components/today/ContinueCard.tsx` (nowy), `src/lib/today-continue.ts` + `today-continue.test.ts` (nowe)

**Intent**: Łagodna karta (sky, reguła 2, kontrakt UI w `AGENTS.md`) z wyborem do 3 pozycji i jedną akcją. Bez liczb („2 z 3”), bez dat zaległości, bez czerwieni.

**Contract**:

- `today-continue.ts`: `toggleSelection(selected: string[], id: string, max = MAX_TODAY): string[]` (pozycja ponad limit jest ignorowana); test jednostkowy.
- `ContinueCardView` (eksport dla strony stanów) z propsami `{ candidates: TodayItem[]; selected: string[]; pending: boolean; error: string; onToggle?; onTake? }`. Wyspa domyślna trzyma stan.
- `<section data-testid="continuation-card" aria-labelledby=…>` w `rounded-2xl bg-sky-surface p-6`, nagłówek `text-sky-ink` „Z wczoraj możesz kontynuować”.
- Lista `<li data-testid="continuation-item" data-item-id=…>`: tytuł i `next_action`, natywne okrągłe pole (te same klasy i cel 44 px co w `ItemCard`, `TodayList.tsx:88-104`), nazwa przez `aria-labelledby`, przy osiągniętym limicie pozostałe pola `disabled`. Domyślnie nic nie jest zaznaczone (reguła 3).
- `Button` „Weź na dziś” (domyślny wariant, pigułka 44 px), nieaktywny bez wyboru i w trakcie (`aria-busy`). Obok `a` „Wpisz, co masz w głowie” (`buttonVariants({ variant: "outline" })`), żeby czysty start (FR-012) był o jedno dotknięcie.
- Fetch `POST /api/items/take` (wzorzec `sendJson`). Sukces → `window.location.assign(body.redirect)`. Błąd → komunikat w `role="status"` z ikoną `CircleAlert`, tekst `text-foreground` (wzorzec `ActionBar`).
- Tylko tokeny. Nic przyklejonego do krawędzi (jeśli przy implementacji coś stanie się `sticky`, to `bottom-safe-*` i sprawdzenie fokusu, lekcja nr 10).

#### 5. Strona `/dzisiaj`

**File**: `src/pages/dzisiaj.astro`

**Intent**: Pusty plan + kandydaci → karta kontynuacji zamiast dzisiejszej karty pustej. Bez kandydatów → karta pusta jak dziś. Sekcja terminów zawsze pod kartą (D1, R1).

**Contract**: `plan.length === 0 && continuation.length > 0` → `<ContinueCard client:load candidates={continuation} />`. `plan.length === 0` bez kandydatów → obecna karta. Potem `TodayList` jak w fazie 2 (renderuje się, gdy `plan` albo `due` niepuste).

#### 6. Strona stanów

**File**: `src/pages/dev/dzisiaj-stany.astro`

**Intent**: Nowe stany karty w obu motywach (kontrakt `/10x-ui`).

**Contract**: sekcja „8. Kontynuacja z wczoraj” z podpunktami: domyślny (3 kandydaci, nic nie wybrane), wybór (2 zaznaczone), limit (3 zaznaczone, przycisk aktywny), w trakcie (`pending`), błąd (`SAVE_ERROR`), pusty plan z kartą i sekcją terminów pod spodem (D1). Atrapa danych jak `item(theme, n)`.

#### 7. Smoke

**File**: `scripts/smoke.mjs`, `.github/workflows/ci.yml`

**Intent**: Szczęśliwa ścieżka i izolacja na prawdziwym Supabase, z pozytywnym strażnikiem przed odmową (lekcja nr 7), przed usunięciem konta C.

**Contract**: CI: w „Start local Supabase” `grep` łapie też `DB_URL`, a krok smoke dostaje `SMOKE_DB_URL="$DB_URL"`. Brak `SMOKE_DB_URL` → krok-fixture kończy się `status 0` z opisem (nie pomija się po cichu). Kroki zaraz po „user C saves a manual plan” (`smoke.mjs:461`):

- „user C plan moves to yesterday (fixture)”: `psql` `update public.items set day_key = day_key - 1 where user_id = (select id from auth.users where email = :'email')` → 200 przy `UPDATE 1`;
- „user C today shows continuation card with 1 item”: 0 kart `today-item`, dokładnie 1 `continuation-item`, id zapamiętane → 200;
- „user B cannot take item of C”: `asB` `POST /api/items/take` → 404;
- „continuation item of C survives B tried”: ten sam odczyt co wyżej → 200;
- „take refuses more than 3 items”: `asC` z 4 guidami → 400;
- „user C takes the item for today”: → 200, `redirect: "/dzisiaj"`;
- „user C today shows the taken item, no card”: 1 `today-item` z tym id, 0 `continuation-item` → 200;
- „taking the same item again is refused”: → 404.

Istniejące kroki C („history shows exactly 1 dump”, usunięcie danych) bez zmian.

#### 8. Dokumenty

**File**: `AGENTS.md`, `context/handoff.md`, `context/foundation/roadmap.md` (przez skille)

**Intent**: Następny agent zna nowe niezmienniki.

**Contract**: `AGENTS.md`, sekcja „Struktura i konwencje”: `done_at` ustawia trigger (nie zapisuj z aplikacji); tożsamość planu dnia = `(day_key, dump_id)` z najnowszym `planned_at` (lustro `latestPlan` ↔ `take_for_today`); „Później” liczone przy odczycie (`isLater`); `POST /api/items/take`; testy SQL `npx supabase test db` (`supabase/tests/`); smoke potrzebuje `SMOKE_DB_URL` i `psql`. Handoff: stan FR, R1–R5 oraz luka widoczności „Później” do S-06 (F2 z przeglądu planu); kolejność po S-05: B3, potem S-06.

### Success Criteria:

#### Automated Verification:

- Testy pgTAP `take_for_today.test.sql` (sukces z `pick_count`, 22023, P0002 dla nie-kandydata i cudzego id ze strażnikiem, 55000, plan bez pozycji today, powtórka) przechodzą w CI
- Testy Vitest `items.test.ts` dla `takeForToday` i `today-continue.test.ts` przechodzą
- Smoke z krokami kontynuacji (fixture, karta, B 404 ze strażnikiem, 400, wzięcie, plan, powtórka 404) przechodzi w CI
- `npm run lint`, `npm run lint:ui`, `npx astro check`, `npm test` i `npm run build` przechodzą
- CI na gałęzi zielone (job `ci` i `smoke`)

#### Manual Verification:

- `/dev/dzisiaj-stany`: stany karty kontynuacji w obu motywach; Tab i Spacja zaznaczają pozycje, fokus widoczny, przy limicie pozostałe pola nieaktywne
- Autor stosuje migrację `20261204130000_take_for_today.sql` na produkcyjnym Supabase przed merge'em i sprawdza ją zapytaniem kontrolnym
- Telefon na produkcji pierwszego ranka po merge'u (po 4:00): karta z wczorajszymi niezrobionymi, „Weź na dziś” daje plan, `wrangler tail` bez tytułów

**Implementation Note**: Przed merge'em: obie migracje na produkcji (lekcja nr 8) i przegląd PR w porcjach (lekcja nr 6). Kryterium 3.8 da się sprawdzić dopiero następnego dnia po wdrożeniu (granica 4:00).

---

## Testing Strategy

### Unit Tests:

- `today-plan.test.ts`: widok dnia (decyzja 7). Granica 3:59/4:00 jest już w `day.test.ts`.
- `items.test.ts`: `takeForToday` (walidacja, mapowanie kodów, log bez treści).
- `today-continue.test.ts`: `toggleSelection` (dodaj, usuń, limit 3).

### Integration Tests:

- pgTAP (`supabase test db`, tylko CI): trigger `done_at`, F1, `planned_at`, `take_for_today`.
- Smoke: kontynuacja C z izolacją B, plus dotychczasowe kroki (3 karty po dwóch planach).

### Manual Testing Steps:

1. Wieczorem zostaw w planie 1–2 niezrobione pozycje. Rano po 4:00 otwórz `/dzisiaj`: plan pusty, karta „Z wczoraj możesz kontynuować”.
2. Zaznacz pozycję, „Weź na dziś”: strona przeładowana, pozycja w planie, odhaczanie działa.
3. Zrób dwa „Biorę to” jednego dnia, a w pierwszym niech będzie twardy termin na dziś: termin w „Z terminem na dziś”.
4. `/dev/dzisiaj-stany` lokalnie: nowe stany w obu motywach, klawiatura.

## Performance Considerations

`/dzisiaj` wykonuje 3 zapytania zamiast 2, równolegle (`Promise.all`), każde z limitem (30/20/30) i filtrem `user_id`. Indeks `(user_id, day_key)` obsługuje zapytania dnia i poprzedniego planu. „Weź na dziś” to jedno RPC z ≤ 3 wierszami.

## Migration Notes

- Dwie migracje, obie addytywne (expand) i zgodne z kodem na produkcji. Kolejność: `20261204120000_new_day_reset.sql`, potem `20261204130000_take_for_today.sql`. Obie autor stosuje na produkcyjnym Supabase **przed** merge'em (lekcja nr 8).
- Zapytanie kontrolne po migracjach: `select column_name from information_schema.columns where table_schema='public' and table_name='items' and column_name in ('done_at','planned_at');` → 2 wiersze; `select count(*) from public.items where planned_at is null;` → 0; `select proname from pg_proc where proname in ('items_set_done_at','take_for_today');` → 2 wiersze.
- Istniejące zrobione pozycje mają `done_at = null` (decyzja 4). `planned_at` starych wierszy = `created_at`, więc kolejność planów się nie zmienia.
- Wycofanie: kod z fazy 2 i 3 czyta `planned_at`, więc najpierw revert kodu, potem ewentualnie `drop function`/`drop column`.

## Open Risks (do przeglądu przez autora)

- **R1 — D1, stan pusty a terminy.** Plan: przy pustym planie najpierw karta (kontynuacja albo „Na dziś nie masz jeszcze planu.”), pod nią „Z terminem na dziś”. Tekst karty pustej zostaje bez zmian, bo terminy nie są planem. Stan jest na `/dev/dzisiaj-stany` (punkt 8). Jeśli zestawienie brzmi sprzecznie, zmiana tekstu to decyzja autora przy przeglądzie, poza tym planem.
- **R2 — „Z wczoraj” przy starszym planie.** Kandydaci pochodzą z ostatniego planu sprzed dziś (decyzja 1: „poprzedniego dnia/dni”), więc po przerwie mogą pochodzić sprzed kilku dni, a nagłówek mówi „Z wczoraj”. Tekst nagłówka jest z decyzji. Ewentualna zmiana należy do autora.
- **R3 — `laterTitles` a nowa reguła „Później”.** Model dostaje tylko `bucket='later'` (`plan-store.ts:23-34`). Pozycje, które wróciły z planu, nie są na liście „Już w Później”, więc model może je zaproponować ponownie, gdy użytkownik wpisze je jeszcze raz. Zmiana zbioru tytułów to zmiana danych wysyłanych do modelu (reguła 6, `CONSENT_VERSION`), więc nie wchodzi do S-05. Propozycja: wpis w backlogu przy S-06.
- **R4 — fixture smoke.** Zależy od `psql` na `ubuntu-latest` i `DB_URL` z `supabase status`. Zapas: `docker exec supabase_db_10x-astro-starter psql -U postgres` (nazwa z `project_id`, `supabase/config.toml:5`). Brak Dockera w sesji agenta: pgTAP i smoke sprawdza tylko CI.
- **R5 — lustro TS ↔ SQL** dla „najnowszego planu dnia”. Rozjazd dałby 409 przy pustym ekranie albo przeniesienie przy niepustym. Ograniczają to wspólne przypadki testowe w Vitest i pgTAP oraz komentarze krzyżowe.
- **R6 — przeniesienie zmienia `day_key`.** Pierwotny dzień pozycji nie jest zachowany (zostaje `pick_count`). Dziś nic go nie czyta. B3 (granica dnia per użytkownik) korzysta z tego samego `p_day_key` z serwera.

## References

- Decyzje: `context/changes/new-day-reset/change.md` (pytania 1–7)
- PRD: `context/foundation/prd.md:90` (FR-012)
- Follow-upy: `context/archive/2026-12-02-today-done-and-undo/follow-ups/review-fixes.md` (F1, F5), `context/archive/2026-11-28-first-sorted-day/follow-ups/review-fixes.md` (F2)
- Odczyt: `src/lib/today-plan.ts:34-119`, `src/pages/dzisiaj.astro:25-77`
- Wzorce: `supabase/migrations/20261129130000_dump_updated_at.sql` (trigger), `20261128181000_first_sorted_day.sql:88-133` (`create_plan`), `src/lib/items.ts`, `src/lib/items-store.ts`, `src/pages/api/items/[id].ts`, `src/components/today/TodayList.tsx`
- UI: `context/changes/today-ui-contract/plan.md`, `research.md:88` (D1), `AGENTS.md` (blok UI)
- Backlog: `context/research/backlog.md:310` (B3), `:320` (B2)
- Lekcje: nr 1 (GET), nr 3 (wersje w CI), nr 6 (przegląd w porcjach), nr 7 (strażnik), nr 8 (migracja przed merge'em), nr 9 (bramki na commitowanym stanie), nr 10 (fokus przy elementach przyklejonych)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Dane — done_at, planned_at, F5 i testy SQL

#### Automated

- [x] 1.1 Testy pgTAP items_done_at.test.sql przechodzą w kroku supabase test db w CI — 920f9ee (break-check: b573460 czerwony, dc7c44d zielony)
- [x] 1.2 ItemStatus zdefiniowany raz w src/lib/item-status.ts bez importu zod — 920f9ee
- [x] 1.3 lint, lint:ui, astro check, test i build przechodzą — 920f9ee
- [x] 1.4 CI na gałęzi zielone (ci i smoke z krokiem pgTAP) — 920f9ee, dc7c44d

#### Manual

- [ ] 1.5 Przegląd diffu migracji: security invoker, search_path, revoke, backfill planned_at
- [x] 1.6 Migracja new_day_reset na produkcyjnym Supabase przed merge'em, zapytanie kontrolne — autor 5.12 (zapytanie kontrolne: 0 wierszy bez planned_at, obie funkcje)

### Phase 2: Widok dnia przy odczycie

#### Automated

- [x] 2.1 Testy Vitest widoku dnia w today-plan.test.ts przechodzą — e27c33b
- [x] 2.2 lint, lint:ui, astro check, test i build przechodzą — e27c33b
- [x] 2.3 Smoke w CI przechodzi bez zmian — dc7c44d

#### Manual

- [ ] 2.4 Przegląd diffu: odczyt /dzisiaj bez zapisów i bez logów z treścią
- [x] 2.5 Produkcja: twardy termin ze starszego planu dnia w „Z terminem na dziś” — autor 5.12 (bank z pierwszego planu w terminach, łazienka w planie)

### Phase 3: Weź na dziś — funkcja SQL, endpoint, karta, smoke

#### Automated

- [x] 3.1 Testy pgTAP take_for_today.test.sql przechodzą w CI — 6bf4f3b (break-check: b05596d czerwony, test 12 „55000”)
- [x] 3.2 Testy Vitest takeForToday i today-continue przechodzą — 6bf4f3b
- [x] 3.3 Smoke z krokami kontynuacji i izolacją B przechodzi w CI — 6bf4f3b
- [x] 3.4 lint, lint:ui, astro check, test i build przechodzą — 6bf4f3b
- [x] 3.5 CI na gałęzi zielone — 0a962c0

#### Manual

- [ ] 3.6 /dev/dzisiaj-stany: stany karty w obu motywach, klawiatura i fokus
- [x] 3.7 Migracja take_for_today na produkcyjnym Supabase przed merge'em, zapytanie kontrolne — autor 5.12 (razem z 1.6)
- [ ] 3.8 Telefon na produkcji rano po 4:00: karta, Weź na dziś, wrangler tail bez tytułów
