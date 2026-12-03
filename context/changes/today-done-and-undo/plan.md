# Odhaczanie zrobionych pozycji w „Dzisiaj” i cofanie ostatniej akcji — plan implementacji

## Overview

S-04 z roadmapy (FR-010, FR-011). Użytkownik odhacza zrobioną pozycję na `/dzisiaj`. Widzi wtedy łagodny sygnał: pozycja zostaje na miejscu wyciszona, z delikatną animacją, a pojawia się pasek „Zrobione · Cofnij”. Każdą pozycję może też odznaczyć tym samym polem. Stan trzyma istniejąca kolumna `items.status` (`active` ↔ `done`), więc migracja nie jest potrzebna.

## Current State Analysis

- `items.status` istnieje (`'active' | 'done' | 'dismissed' | 'archived'`, domyślnie `active`), a polityka RLS `items_update_own` pozwala aktualizować własne wiersze (`supabase/migrations/20261128181000_first_sorted_day.sql:22,72`). W `src/` nic dziś nie zapisuje `status`.
- `/dzisiaj` to czyste Astro bez wyspy (`src/pages/dzisiaj.astro:33-87`). Dane przychodzą z `loadToday` i `loadDueFromLater` (`src/lib/today-plan.ts:47,91`).
- `latestPlan` przepuszcza tylko `status === "active"` (`src/lib/today-plan.ts:34`), więc odhaczona pozycja znikałaby z ekranu. `TodayItem` nie ma pola `status`.
- `loadDueFromLater` filtruje w SQL `status = active` (`today-plan.ts:99`). Bez `done_at` nie wiadomo, kiedy odhaczono pozycję z „Później”.
- Wzorzec mutacji: `PATCH /api/dumps/[id]` → `handleJson` → `updateDump` z magazynem za interfejsem (`src/pages/api/dumps/[id].ts:11-19`, `src/lib/dumps.ts:35-44,106-119`, `src/lib/dumps-store.ts:46-56`). Klient: `sendJson` w `src/components/history/DumpHistory.tsx:26-41`, komunikaty w `role="status"`.
- Brak komponentu toast/undo; w `src/components/ui` są tylko `button.tsx` i `LibBadge.astro`. React jest w `astro.config.mjs`.
- Smoke: `todayShowsLatestPlan` liczy dokładnie 3 karty `data-testid="today-item"` (`scripts/smoke.mjs:109-120`); izolacja B przez osobne ciasteczka (`smoke.mjs:~127-145`).

## Desired End State

- Na `/dzisiaj` każda pozycja (trzy z planu i te z sekcji „Z terminem na dziś”) ma pole do odhaczenia.
- Odhaczona pozycja zostaje na miejscu: przekreślona i przygaszona, z krótką animacją (wyłączoną przy `prefers-reduced-motion`). Pojawia się pasek „Zrobione · Cofnij”, a czytnik ekranu ogłasza zmianę przez `aria-live`.
- „Cofnij” przywraca poprzedni stan **ostatniej** zmienionej pozycji. Pasek żyje do następnej akcji albo przeładowania strony. Każdą pozycję można też odznaczyć polem w dowolnej chwili.
- Po przeładowaniu zrobione pozycje planu dalej są widoczne jako zrobione. Zrobione pozycje z sekcji terminów już się nie pokazują.
- Błąd zapisu cofa zmianę na ekranie i pokazuje łagodny komunikat, bez czerwieni.
- `PATCH /api/items/[id]` zmienia tylko własną pozycję i tylko między `active` a `done`. Na pozycję cudzą, nieistniejącą albo w innym statusie odpowiada 404.

### Key Discoveries:

- Polityka UPDATE już jest, więc wystarczy zapis klientem z sesją użytkownika (RLS), bez `service_role` i bez RPC (`20261128181000_first_sorted_day.sql:72`).
- `latestPlan` wybiera najnowszy plan po wszystkich wierszach dnia, zanim filtruje status (`today-plan.ts:27-38`). Dopuszczenie `done` nie zmienia wyboru planu.
- `dueFromLater` deduplikuje względem planu po tytule i terminie (`today-plan.ts:76-87`). Plan z pozycjami `done` dalej blokuje duplikaty.
- Astro SSR-uje wyspę `client:load`, więc smoke dalej widzi karty w HTML.

## What We're NOT Doing

- Brak kolumny `done_at`, triggerów i migracji. Ewentualne `done_at` rozstrzygnie S-05.
- Odhaczenie nie zwalnia miejsca w limicie 3 i S-04 nie dodaje pozycji do „Dzisiaj” (to S-02).
- Brak serwerowej historii akcji; cofanie nie przetrwa przeładowania (pasek), ale odznaczenie polem działa zawsze.
- Brak komunikatu „wszystko zrobione”, liczników, procentów, streaków i dźwięku (reguła 2).
- Brak zmian w `/historia` (lista tytułów już obejmuje każdy status).
- Brak Playwright i testu e2e kliknięć; ta sama luka co w S-03, notowana w handoffie.
- Brak statusów `dismissed` i `archived` w API.

## Implementation Approach

Kolejność „dane → API → UI → test przepływu”, jak przy S-07. Logika siedzi w `src/lib/items.ts` za interfejsem magazynu, testowana w Vitest na atrapie. Endpoint jest cienkim bliźniakiem `PATCH /api/dumps/[id]`. UI to jedna wyspa React, która trzyma stan pozycji i ostatniej akcji. Analogia ETL: procedura `UPDATE` z regułami jakości (staging), raport (wyspa), test regresyjny całego przepływu (smoke).

## Critical Implementation Details

- **State sequencing (cofanie):** pasek zapamiętuje `{ itemId, previousStatus }` **przed** wysłaniem żądania. „Cofnij” wysyła `previousStatus` dla tego `itemId`, a nie „przeciwieństwo bieżącego”. Dzięki temu cofnięcie odznaczenia przywraca `done`. Nowa akcja nadpisuje zapamiętaną. Gdy cofnięcie się nie uda, stan na ekranie wraca, a pasek pokazuje komunikat błędu.
- **Żądania w locie (F3 z przeglądu planu):** pole danej pozycji (i „Cofnij”, gdy dotyczy tej pozycji) jest nieaktywne, dopóki jej żądanie nie wróci (`pending` per `itemId`). Bez tego dwa szybkie kliknięcia z odpowiedziami w odwrotnej kolejności zostawiają ekran `done` przy `active` w bazie.
- **Smoke a wyspa (F1 z przeglądu planu):** Astro serializuje propsy wyspy do atrybutu `<astro-island props="…">`, więc tytuły występują w HTML więcej niż raz. Krok `todayShowsLatestPlan` (`scripts/smoke.mjs:109-120`) sprawdza „każdy tytuł dokładnie raz” w całym HTML i padnie. Nazwa dostępna pola: `aria-labelledby` na element z tytułem (nie `aria-label` z tytułem).
- **Bezpieczeństwo:** filtr `in('status', ['active','done'])` w zapytaniu `UPDATE` (a nie tylko w zod) gwarantuje, że ręczne żądanie nie przywróci pozycji `dismissed` ani `archived`. Zod ogranicza wartość docelową, filtr ogranicza stan źródłowy.
- **Prywatność (reguła 6):** logujemy tylko kod błędu bazy, bez tytułów i id pozycji.

## Phase 1: Dane i API

### Overview

Zapis statusu pozycji przez `PATCH /api/items/[id]` oraz odczyt `/dzisiaj`, który nie gubi zrobionych pozycji planu.

### Changes Required:

#### 1. Logika zmiany statusu

**File**: `src/lib/items.ts` (nowy), `src/lib/items.test.ts` (nowy)

**Intent**: Walidacja id i ciała żądania oraz wywołanie magazynu z odpowiedzią w stylu `updateDump`. Dzięki temu endpoint jest cienki, a reguły da się przetestować bez bazy.

**Contract**: `setItemStatus(id: string, body: unknown, store: ItemStore): Promise<{ status: number; body: unknown }>`. Id: `z.guid()`; zły id → 404. Ciało: `z.object({ status: z.enum(["active","done"]) })`; złe ciało → 400 z `{ error }`. Wynik `null` z magazynu → 404 `ITEM_MESSAGES.notFound`. `StoreError` → 500 `ITEM_MESSAGES.updateFailed`, log `items.update.failed` tylko z `code`. Sukces → 200 `{ id, status }`. `ItemStore.setStatus(id, status): Promise<{ id: string; status: "active"|"done" } | null>`. Zod z `astro/zod`.

#### 2. Magazyn Supabase

**File**: `src/lib/items-store.ts` (nowy)

**Intent**: Aktualizacja jednego wiersza przez klienta z sesją (RLS), tylko między dozwolonymi statusami.

**Contract**: `supabaseItemStore(db, userId): ItemStore`. `update({ status }).eq("id", id).eq("user_id", userId).in("status", ["active","done"]).select("id, status")`; pierwszy wiersz albo `null`; błąd → `StoreError(code)` (wzorzec `dumps-store.ts:46-56`).

#### 3. Endpoint

**File**: `src/pages/api/items/[id].ts` (nowy)

**Intent**: `PATCH` w tym samym kształcie co `src/pages/api/dumps/[id].ts`, przez `handleJson` (401, 415, 413, 503, 400). Bez `GET` (lekcja „Nie zmieniaj stanu przy otwarciu linku”).

**Contract**: `PATCH /api/items/:id` `{ status: "active"|"done" }` → 200 `{ id, status }` | 400 | 401 | 404 | 500. Komunikaty `signIn` i `unavailable` po polsku, jak przy zrzutach.

#### 4. Odczyt „Dzisiaj” ze zrobionymi

**File**: `src/lib/today-plan.ts`, `src/lib/today-plan.test.ts`

**Intent**: `latestPlan` przepuszcza `active` i `done` (dalej tylko `bucket = today` z najnowszego planu, limit `MAX_TODAY`), a `TodayItem` niesie `status`. `loadDueFromLater` bez zmian: zrobione terminy po przeładowaniu znikają (decyzja autora).

**Contract**: `TodayItem.status: "active" | "done"`. Filtr `latestPlan`: `row.status === "active" || row.status === "done"`; `dismissed`/`archived` dalej pomijane. `dueFromLater` zwraca pozycje ze `status: "active"`. Test „pomija pozycje Później i nieaktywne” (`today-plan.test.ts:56`) zostaje rozdzielony: `done` jest zwracane, `dismissed` nie.

### Success Criteria:

#### Automated Verification:

- Testy `items.test.ts` przechodzą: 200 dla `done` i `active`, 400 dla `status: "dismissed"` i braku pola, 404 dla złego id i dla `null` z magazynu, 500 bez treści w logu
- Testy `today-plan.test.ts` przechodzą: `latestPlan` zwraca pozycję `done` ze statusem, pomija `dismissed`, limit 3 liczy też zrobione
- `npm test`, `npm run lint`, `npx astro check` i `npm run build` przechodzą

#### Manual Verification:

- Przegląd diffu: brak `console.*` z tytułem lub id pozycji; filtr `in("status", …)` obecny w magazynie

**Implementation Note**: Po fazie i zielonych testach pauza na potwierdzenie autora przed fazą 2.

---

## Phase 2: Wyspa na /dzisiaj

### Overview

Interaktywna lista na `/dzisiaj`: przełącznik, pasek „Cofnij”, delikatna animacja, obsługa błędu.

### Changes Required:

#### 1. Komponent listy

**File**: `src/components/today/TodayList.tsx` (nowy)

**Intent**: Renderuje karty planu i sekcję „Z terminem na dziś” (te same klasy co dziś w `dzisiaj.astro`) z polem wyboru w każdej karcie. Zmiana jest optymistyczna: stan zmienia się od razu, a przy błędzie wraca. Pasek trzyma ostatnią akcję. Zrobione terminy zostają w stanie komponentu do przeładowania.

**Contract**:

- Props: `{ items: TodayItem[]; dueItems: TodayItem[] }`.
- Karta: `<li data-testid="today-item" | "due-item" data-item-id={id} data-status={status}>`. Pole to natywny `<input type="checkbox">` (min. 44 px celu dotyku) z nazwą dostępną z tytułu przez `aria-labelledby` (tytuł w HTML karty tylko raz). Pole pozycji z żądaniem w locie jest nieaktywne.
- Zrobiona: `line-through` i przygaszony tekst. Przejście przez `transition` z wariantem `motion-reduce:transition-none` i `motion-reduce:animate-none`, bez konfetti i bez dźwięku.
- Pasek: `role="status" aria-live="polite"`. Tekst „Zrobione” po odhaczeniu, „Odznaczone” po odznaczeniu. Przycisk „Cofnij” (sekwencja z Critical Implementation Details). Komunikat błędu: „Nie udało się zapisać. Spróbuj jeszcze raz.”, w kolorach `text-blue-100`, bez czerwieni.
- Fetch: `PATCH /api/items/{id}` z `Content-Type: application/json`, wzorzec `sendJson` (`DumpHistory.tsx:26-41`).

#### 2. Strona

**File**: `src/pages/dzisiaj.astro`

**Intent**: Strona zostawia odczyt, stan „brak planu” i błąd wczytania w Astro, a listy oddaje wyspie `<TodayList client:load …/>`.

**Contract**: Stany „Nie udało się wczytać planu” i „Na dziś nie masz jeszcze planu” bez zmian. Gdy plan jest pusty, ale są terminy, sekcja terminów dalej się renderuje, jak dziś.

#### 3. Istniejący krok smoke

**File**: `scripts/smoke.mjs`

**Intent**: `todayShowsLatestPlan` liczy tytuły tylko wewnątrz kart `<li data-testid="today-item">…</li>`, a nie w całym HTML (atrybut `props` wyspy powtarza tytuły). Sens kroku zostaje: dokładnie 3 karty i każdy tytuł z ostatniego planu w kartach dokładnie raz, ze strażnikiem niepustej listy tytułów.

**Contract**: Pomocnik wycinający treść kart `today-item` z HTML; `todayOfBHasNothingOfA`, `nothingLeftAfterDelete`, `todayOfBShowsManualItem` bez zmian (sprawdzone w przeglądzie: odporne na wyspę).

### Success Criteria:

#### Automated Verification:

- `npm run lint`, `npx astro check`, `npm test` i `npm run build` przechodzą
- `npm run smoke` na lokalnym serwerze (CI) dalej widzi 3 karty `today-item` po dwóch planach

#### Manual Verification:

- Telefon (produkcja po merge'u albo podgląd): odhaczenie → pozycja przekreślona z animacją, pasek „Zrobione · Cofnij”; „Cofnij” przywraca
- Odhacz A, potem B, „Cofnij” → wraca tylko B; A można odznaczyć polem
- Przeładowanie: zrobione z planu zostają przekreślone; zrobiony termin z sekcji terminów znika
- Systemowe „ogranicz ruch” włączone → zmiana bez animacji
- Tryb samolotowy przy odhaczeniu → pole wraca, łagodny komunikat, brak czerwieni

**Implementation Note**: Po fazie pauza na potwierdzenie autora przed fazą 3. Kryteria ręczne 2.3–2.7 da się sprawdzić dopiero na produkcji po merge'u (brak lokalnego Supabase u autora i w sesji, F4 z przeglądu planu), razem z 3.3. Przed merge'em bramką są CI (smoke) i przegląd PR w porcjach; agent może dodatkowo pokazać zrzut ekranu wyspy z danymi testowymi.

---

## Phase 3: Smoke i dokumenty

### Overview

Test przepływu z perspektywy użytkownika i domknięcie dokumentów.

### Changes Required:

#### 1. Kroki smoke

**File**: `scripts/smoke.mjs`

**Intent**: Sprawdza odhaczenie i cofnięcie przez HTTP oraz izolację B, z pozytywnym strażnikiem (lekcja nr 7), przed krokami destrukcyjnymi (usuwanie zrzutu, konto C).

**Contract**: Nowe kroki w tablicy `steps` w dwóch miejscach (F2 z przeglądu planu: B loguje się dopiero po „today shows 3 items”, więc wcześniej dostałby 401, nie 404):

Zaraz po „today shows 3 items, not 6 after two plans”:

- A: id pierwszej karty `today-item` z HTML `/dzisiaj` (`data-item-id`), zapamiętane dla kolejnych kroków.
- A: `PATCH {status:"done"}` → 200.
- `/dzisiaj` ma dalej dokładnie 3 karty, w tym tę z `data-status="done"`.
- A: `PATCH {status:"dismissed"}` → 400.

Obok „user B cannot delete dump of A” (B zalogowany, zrzuty A jeszcze istnieją):

- B: `PATCH {status:"active"}` na id pozycji A → 404.
- A: `/dzisiaj` dalej pokazuje tę kartę jako `done`. To strażnik: odmowa B niczego nie zmieniła.
- A: `PATCH {status:"active"}` → 200, a karta ma `data-status="active"`.

Wszystkie kroki przed „user A deletes newest dump”.

#### 2. Dokumenty

**File**: `context/foundation/roadmap.md`, `context/handoff.md`, `AGENTS.md`

**Intent**: Status S-04 w roadmapie przez skille (`/10x-implement`, `/10x-archive`). W handoffie stan FR (11/15), luka e2e i notatka „`done_at` do decyzji w S-05”. W `AGENTS.md` jedna linia o `PATCH /api/items/[id]` (tylko `active`/`done`).

**Contract**: Sekcje „Stan FR”, „Następny krok”, „Struktura i konwencje”.

### Success Criteria:

#### Automated Verification:

- `npm run smoke` przechodzi lokalnie w CI z nowymi krokami
- CI zielone (lint, check, test, build, smoke)

#### Manual Verification:

- Autor na telefonie na produkcji: odhacz → przeładuj → cofnij, a `wrangler tail` bez tytułów pozycji w logach

---

## Testing Strategy

### Unit Tests:

- `items.test.ts`: walidacja id i ciała, 404 z `null`, 500 bez treści, sukces dla obu kierunków.
- `today-plan.test.ts`: `done` w planie, `dismissed` poza, limit 3 z mieszanką, najnowszy plan wybierany niezależnie od statusu.

### Integration Tests:

- Smoke: odhacz → `/dzisiaj` → B 404 ze strażnikiem → cofnij → 400 dla `dismissed`.

### Manual Testing Steps:

1. Odhacz pozycję, sprawdź animację i pasek, naciśnij „Cofnij”.
2. Odhacz A i B, cofnij (wraca B), odznacz A polem.
3. Przeładuj stronę i porównaj plan z sekcją terminów.
4. Włącz „ogranicz ruch” i powtórz krok 1.
5. Tryb samolotowy i odhaczenie.

## Performance Considerations

Jedno `UPDATE` po kluczu głównym na kliknięcie, bez nowych zapytań przy odczycie.

## Migration Notes

Brak migracji. Lekcja nr 8 nie ma zastosowania; gdyby podczas implementacji okazała się potrzebna, wracamy do planu przed merge'em.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-04, `today-done-and-undo`)
- PRD: `context/foundation/prd.md:86-89` (FR-010, FR-011), `context/research/audit-summary.md:16` (powód cofania)
- Wzorzec: `src/pages/api/dumps/[id].ts`, `src/lib/dumps.ts:106-119`, `src/lib/dumps-store.ts:46-56`, `src/components/history/DumpHistory.tsx:26-41`
- Odczyt: `src/lib/today-plan.ts:30-38,91-109`
- Lekcje: nr 1 (GET), nr 7 (strażnik), nr 8 (migracja)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Dane i API

#### Automated

- [x] 1.1 Testy items.test.ts przechodzą — e3f9064
- [x] 1.2 Testy today-plan.test.ts przechodzą — e3f9064
- [x] 1.3 npm test, lint, astro check i build przechodzą — e3f9064

#### Manual

- [x] 1.4 Przegląd diffu: brak logów z treścią, filtr statusu w magazynie — e3f9064

### Phase 2: Wyspa na /dzisiaj

#### Automated

- [x] 2.1 lint, astro check, test i build przechodzą — fbe0906
- [ ] 2.2 smoke dalej widzi 3 karty today-item

#### Manual

- [ ] 2.3 Odhaczenie z animacją i paskiem, Cofnij przywraca
- [ ] 2.4 Cofnij cofa tylko ostatnią akcję, A odznaczalne polem
- [ ] 2.5 Przeładowanie: plan zostaje przekreślony, zrobiony termin znika
- [ ] 2.6 Ogranicz ruch: zmiana bez animacji
- [ ] 2.7 Błąd sieci: pole wraca z łagodnym komunikatem

### Phase 3: Smoke i dokumenty

#### Automated

- [ ] 3.1 smoke z krokami odhacz, cofnij i izolacja B przechodzi
- [ ] 3.2 CI zielone

#### Manual

- [ ] 3.3 Test autora na telefonie na produkcji i wrangler tail bez treści
