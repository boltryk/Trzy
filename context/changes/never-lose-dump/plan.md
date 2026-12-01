# Nie tracę wpisanego tekstu — szkic zrzutu i tryb bez AI Implementation Plan

## Overview

S-03 z roadmapy M-1 (FR-004, FR-009, must-have). Tekst zrzutu i gotowa propozycja przeżywają nawigację, odświeżenie, zamknięcie karty przez telefon i ponowne zalogowanie (szkic w pamięci przeglądarki urządzenia, przypisany do użytkownika). Gdy AI nie daje propozycji (błąd modelu, sieć, limit dzienny, brak zgody), użytkownik może spróbować ponownie albo sam wybrać do 3 fragmentów swojego tekstu na dziś — bez migracji bazy, przez istniejące `/api/plan` (reguła 5).

## Current State Analysis

Pełne badanie: `context/changes/never-lose-dump/research.md` (22 drogi utraty z kotwicami).

- Tekst i propozycja żyją tylko w stanie Reacta `DumpFlow` (`src/components/dump/DumpFlow.tsx:61,64`); w `src/` nie ma żadnego użycia `localStorage`/`sessionStorage`/IndexedDB ani `beforeunload`/`pagehide` (grep na `37d0544`).
- Tekst ginie przy linkach w pasku (`src/components/Topbar.astro:8,11,14`), wylogowaniu (`:18-22`), odświeżeniu (także na prośbę komunikatu 409/400 zgody, `src/lib/consent.ts:23-24`), wygaśnięciu sesji (`src/middleware.ts:23-24`) i zamknięciu karty przez system. Propozycja ginie dodatkowo przy każdym naciśnięciu klawisza (`DumpFlow.tsx:205-209`).
- `runPlan` (`src/lib/plan-service.ts:159-178`) nie woła modelu, nie sprawdza zgody i nie liczy limitu; przyjmuje `{dumpText, items}` i ponownie waliduje każdą pozycję pełnym `validateProposal` (`src/lib/proposal.ts`): `title` 1–200, `next_action` 1–300, `source_text` ≥ 3 znaki alfanumeryczne i występujący w znormalizowanym zrzucie (`proposal.ts:44,87,101-102`), `is_hard`, `due_date`, `bucket`. `create_plan` wymaga ≥ 1 pozycji i ≤ 3 na dziś (`supabase/migrations/20261128181000_first_sorted_day.sql:102-109`).
- Odpowiedzi `/api/proposal` bez propozycji (`plan-service.ts`): 403 `consent_required` (`:96`), 429 limit (`:109`), 502 zła odpowiedź modelu (`:129`), 503 niedostępność (`:94,107,132`), 500 (`:138`); błąd sieci po stronie klienta daje `{ok:false, data:{}}` (`DumpFlow.tsx:26-38`).
- `dayKey(now)` z granicą 4:00 Europe/Warsaw działa po stronie klienta (`src/lib/day.ts`, tylko `Intl`).
- Testy jednostkowe działają w środowisku `node` (`vitest.config.ts:13`) — kod z `localStorage` musi brać magazyn jako parametr, żeby dało się go testować atrapą.

## Desired End State

Na `/` wpisany tekst i gotowa propozycja wracają po odświeżeniu, nawigacji po pasku, zamknięciu i ponownym otwarciu przeglądarki, a także w nowej karcie — dla tego samego zalogowanego użytkownika na tym urządzeniu. Propozycja wraca tylko z tego samego „dnia Trzy” i tylko dla niezmienionego tekstu. Szkic znika po udanym „Biorę to”, przy „Wyloguj” i po „Wyczyść”. Gdy „Uporządkuj” nie da propozycji (403, 429, 500, 502, 503, błąd sieci), pod komunikatem są „Spróbuj ponownie” i „Wybierz sam do 3 rzeczy”: lista fragmentów tekstu (zdania/linie) z polami wyboru, najwyżej 3, zapis przez `/api/plan` i przejście do `/dzisiaj`. Weryfikacja: testy jednostkowe szkicu, fragmentów i ścieżki ręcznej w `runPlan`; smoke z ręcznym planem użytkownika bez zgody; test autora na telefonie.

### Key Discoveries:

- Tryb ręczny nie wymaga zmian po stronie serwera: pozycja `{ title: fragment, source_text: fragment, next_action: <stały krok>, bucket: "today", is_hard: false, due_date: null }` przechodzi istniejący walidator (reguła 4 bez wyjątków), a `/api/plan` nie sprawdza zgody ani limitu.
- Szkic w przeglądarce jest danymi niezaufanymi tak samo jak propozycja (`context/archive/2026-11-28-first-sorted-day/plan-brief.md:21`): serwer i tak waliduje wszystko przy „Biorę to”.
- Przypisanie klucza szkicu do `user.id` rozwiązuje współdzielony telefon bez szyfrowania: inny użytkownik nie odczyta cudzego klucza, a „Wyloguj” czyści wszystkie szkice tej przeglądarki.

## What We're NOT Doing

- Szkic po stronie serwera, synchronizacja między urządzeniami, tryb offline z service workerem (PRD Non-Goals, `prd.md:132`).
- Zapis zrzutu bez pozycji w bazie, stan „do ponowienia”, nowy endpoint, migracja (decyzja D5: „zapis do ponowienia” = szkic + „Spróbuj ponownie”).
- Pozycje ręczne spoza tekstu zrzutu, edycja tytułu pozycji ręcznej, ręczne „Później” (reguła 5: „Pełnego ręcznego układania list nie budujemy”).
- Rozróżnianie `timeout`/`unavailable` w UI (oba to „AI niedostępne”).
- Ostrzeżenie `beforeunload` przy wychodzeniu ze strony (szkic i tak przetrwa).
- Test e2e w przeglądarce (Playwright nie jest zainstalowany; szkic sprawdzamy zrzutami ekranu i na telefonie).
- Czyszczenie szkicu w „Usuń wszystkie dane” — przycisku jeszcze nie ma; wymaganie trafia do ryzyka S-08 w roadmapie.

## Implementation Approach

Najpierw szkic (najczęstszy ból z produkcji, mała lokalna zmiana bez migracji, działa na produkcji po fazie 1), potem tryb bez AI na tym samym szkicu, na końcu smoke i wdrożenie po przeglądzie w porcjach (lekcje nr 6 i 7).

## Critical Implementation Details

- **State sequencing**: propozycja w szkicu jest ważna tylko razem z dokładnie tym tekstem, z którego powstała, i z tym samym `dayKey`. Przy odczycie: inny tekst albo inny dzień → wraca sam tekst. Kolejność przy „Biorę to”: czyszczenie szkicu dopiero po odpowiedzi 200, przed `window.location.assign("/dzisiaj")` — przy błędzie szkic zostaje.
- **Timing & lifecycle**: zapis szkicu po każdej zmianie tekstu lub propozycji (z krótkim opóźnieniem, np. 300 ms) i dodatkowo przy `pagehide`, bo system telefonu może zamknąć kartę bez ostrzeżenia. Odczyt tylko po stronie klienta (po zamontowaniu wyspy), bo serwer renderuje pustą stronę — inaczej rozjazd hydracji.
- **State sequencing (plan dnia)**: ręczny plan to nowy plan dnia, tak jak drugie „Biorę to” (S-01): `/dzisiaj` pokazuje pozycje najnowszego zrzutu dnia (`src/lib/today-plan.ts:30-38`), więc wcześniejszy plan AI z tego dnia znika z widoku (zostaje w historii) — akceptowane (F3 z przeglądu planu).
- **User experience spec**: przywrócony tekst jest oznaczony spokojnym napisem („Wróciliśmy do Twojego szkicu.”) z przyciskiem „Wyczyść”; bez czerwieni i liczników (reguła 2).

## Phase 1: Szkic

### Overview

Moduł szkicu z testami i podłączenie w `DumpFlow`: przywracanie, zapis, „Wyczyść”, czyszczenie po „Biorę to” i przy „Wyloguj”.

### Changes Required:

#### 1. Moduł szkicu

**File**: `src/lib/draft.ts` (+ `src/lib/draft.test.ts`)

**Intent**: Jedno miejsce z regułami szkicu, testowalne bez przeglądarki.

**Contract**: `DRAFT_PREFIX = "trzy:draft:v1:"`; `interface DraftStorage { getItem; setItem; removeItem; key; length }` (podzbiór `Storage`); `saveDraft(storage, userId, { text, proposal | null }, now)` zapisuje JSON `{ text, proposal, proposalText, dayKey }`; `loadDraft(storage, userId, now)` zwraca `{ text, proposal | null }` albo `null` — dane niezaufane sprawdzane ręcznym strażnikiem kształtu (`typeof`, `Array.isArray`), **bez zod i bez wartościowych importów z modułów z zod** (moduł trafia do paczki przeglądarki przez wyspę i skrypt paska — F1 z przeglądu planu; wzorzec `consent-text.ts` z S-09); typ pozycji tylko przez `import type { ProposalItem }`, propozycja tylko gdy `proposalText === text` i `dayKey === dayKey(now)`, uszkodzony wpis jest usuwany; pusty tekst nie jest zapisywany (zapis pustego = usunięcie); `clearDraft(storage, userId)`; `clearAllDrafts(storage)` usuwa wszystkie klucze z prefiksem. Każda operacja odporna na wyjątki magazynu (tryb prywatny, pełny magazyn) — błąd nie przerywa pracy, nie jest logowany z treścią.

#### 2. Szkic w `DumpFlow`

**File**: `src/components/dump/DumpFlow.tsx`, `src/pages/index.astro`

**Intent**: Tekst i propozycja wracają po każdej drodze utraty z badania (#1–#11, #21–#22).

**Contract**: `index.astro` przekazuje `userId={user.id}` do wyspy. Po zamontowaniu: `loadDraft` → przywrócenie tekstu i propozycji + napis „Wróciliśmy do Twojego szkicu.” i przycisk „Wyczyść” (czyści szkic, tekst i propozycję). Zapis szkicu po zmianach tekstu/propozycji (opóźnienie ~300 ms) i przy `pagehide`. Po udanym „Biorę to”: `clearDraft` przed przejściem do `/dzisiaj`. `localStorage` przekazywany do funkcji `draft.ts`, a jego brak lub wyjątek nie psuje strony.

#### 3. Czyszczenie przy wylogowaniu

**File**: `src/components/Topbar.astro`

**Intent**: Na współdzielonym telefonie szkic nie zostaje po wylogowaniu.

**Contract**: przed wysłaniem formularza „Wyloguj” (`submit`) skrypt strony woła `clearAllDrafts(localStorage)`; wylogowanie działa także, gdy skrypt zawiedzie.

#### 4. Dokumenty

**File**: `context/research/backlog.md`, `context/foundation/roadmap.md`, `AGENTS.md`

**Intent**: Zamknąć wpis o 409 zgody (odświeżenie nie kasuje już tekstu) i przekazać S-08 wymaganie czyszczenia szkicu.

**Contract**: wpis w backlogu o utracie tekstu po 409 oznaczony jako rozwiązany przez szkic (S-03); ryzyko S-08 dopisane: „Usuń wszystkie dane” czyści też szkice w przeglądarce (`clearAllDrafts`); w `AGENTS.md` (Struktura i konwencje) zdanie: „Szkic zrzutu: `localStorage` pod kluczem `trzy:draft:v1:<user_id>` (`src/lib/draft.ts`), dane niezaufane; czyszczony po „Biorę to”, „Wyloguj” i „Wyczyść”.”

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test` (nowe: `draft.test.ts` — zapis/odczyt, inny użytkownik nie widzi szkicu, propozycja tylko dla tego samego tekstu i dnia (także przypadek 3:59/4:00), uszkodzony wpis usuwany, pusty tekst = brak szkicu, `clearAllDrafts` usuwa tylko klucze z prefiksem, wyjątek magazynu nie przerywa)
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`, a w `dist/client/_astro` nie ma pliku z kodem zod (sprawdzenie jak w S-09)
- W PR job `smoke` jest zielony (dotychczasowe kroki bez zmian)

#### Manual Verification:

- Autor ogląda zrzuty ekranu (headless, telefon): przywrócony szkic z napisem i „Wyczyść”, stan po „Wyczyść”; potwierdza brzmienie i brak czerwieni

**Implementation Note**: Po zielonych bramkach automatycznych zatrzymaj się na potwierdzenie autora (1.6) przed fazą 2.

---

## Phase 2: Tryb bez AI

### Overview

Po odpowiedzi „Uporządkuj” bez propozycji: „Spróbuj ponownie” i ręczny wybór do 3 fragmentów tekstu, zapisywany przez istniejące `/api/plan`.

### Changes Required:

#### 1. Fragmenty zrzutu

**File**: `src/lib/fragments.ts` (+ `src/lib/fragments.test.ts`)

**Intent**: Lista kandydatów na pozycje ręczne, każdy dosłownie z tekstu (reguła 4).

**Contract**: moduł bez zod i bez wartościowych importów z `proposal.ts` (tylko `import type`), bo trafia do przeglądarki (F1). `splitFragments(text): string[]` — podział na linie i zdania (`.`, `!`, `?`, `;`, nowa linia), przycięcie białych znaków i końcowej interpunkcji, odrzucenie fragmentów z < 3 znakami alfanumerycznymi, bez duplikatów (po normalizacji), najwyżej 30, w kolejności z tekstu. `manualItem(fragment): ProposalItem` — `title` = fragment (przycięty do 200 znaków), `source_text` = fragment, `next_action` = „Zacznij od najmniejszego kroku.”, `bucket: "today"`, `is_hard: false`, `due_date: null`. Test kontraktu: każda pozycja z `manualItem(splitFragments(t)[i])` przechodzi `validateProposal(…, t, day)` bez odrzuceń.

#### 2. Ścieżka ręczna w `DumpFlow`

**File**: `src/components/dump/DumpFlow.tsx`, nowy `src/components/dump/ManualPick.tsx`

**Intent**: Reguła 5 wprost: aplikacja działa bez modelu, także bez zgody i po limicie.

**Contract**: po odpowiedzi 429, 500, 502, 503 albo błędzie sieci (oraz po „Nie teraz” w karcie zgody, czyli przy 403) — pod komunikatem przyciski „Spróbuj ponownie” (ponawia „Uporządkuj”) i „Wybierz sam do 3 rzeczy”. Ten drugi pokazuje komponent `ManualPick` (props: fragmenty, `onSave`, `busy`; F2 z przeglądu planu — DumpFlow tylko decyduje, kiedy go pokazać) z listą fragmentów i polami wyboru (`data-testid="manual-fragment"`), czwarty wybór jest zablokowany, przycisk „Biorę te rzeczy” wysyła `{ dumpText: text, items: wybrane.map(manualItem) }` do `/api/plan` i po 200 czyści szkic i przechodzi do `/dzisiaj`. Przy 400 (zły tekst) i 401 ścieżki ręcznej nie ma. Napisy nazywają akcje (lekcja nr 2), bez czerwieni.

#### 3. Test ścieżki ręcznej po stronie serwera

**File**: `src/lib/plan-service.test.ts`

**Intent**: Dowód, że serwer przyjmuje pozycje ręczne i dalej odrzuca wymyślone.

**Contract**: `runPlan` z pozycjami z `manualItem(...)` → 200 i `createPlan` z tymi pozycjami (pozytywny strażnik), a pozycja z `source_text` spoza tekstu → odrzucona (422 przy jedynej pozycji).

#### 4. Reguła 5 w `AGENTS.md`

**File**: `AGENTS.md`

**Intent**: Przyszły agent wie, jak działa ręczne dodanie bez łamania reguły 4.

**Contract**: dopisek do reguły 5: „Ręczne dodanie = wybór do 3 fragmentów tekstu zrzutu (`src/lib/fragments.ts`), zapis przez `/api/plan`; `source_text` pozycji ręcznej to ten sam fragment.”

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test` (nowe: `fragments.test.ts` z testem kontraktu z walidatorem; ścieżka ręczna w `plan-service.test.ts`)
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Autor ogląda zrzuty ekranu: komunikat z „Spróbuj ponownie” i „Wybierz sam do 3 rzeczy”, lista fragmentów z trzema wybranymi i zablokowanym czwartym; potwierdza napisy i brak czerwieni

**Implementation Note**: Po zielonych bramkach automatycznych zatrzymaj się na potwierdzenie autora (2.5) przed fazą 3.

---

## Phase 3: Smoke i produkcja

### Overview

Ręczny plan na prawdziwej bazie w CI, przegląd i test autora na telefonie. Bez migracji.

### Changes Required:

#### 1. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: FR-009 na prawdziwej bazie: użytkownik bez zgody (B) zapisuje ręczny plan.

**Contract**: po krokach izolacji B (po „user B history shows nothing of user A”, przed wylogowaniem): B wysyła `/api/plan` z jedną pozycją w kształcie `manualItem` z fragmentu `SAMPLE_DUMP` → 200; `/dzisiaj` B pokazuje dokładnie tę 1 kartę (pozytywny strażnik poprzedniego „0 kart” B); `/api/plan` B z pozycją, której `source_text` nie ma w tekście → 422.

#### 2. Produkcja (bramka ręczna autora)

**File**: — (GitHub, telefon)

**Intent**: Wdrożenie po przeglądzie (lekcja nr 6).

**Contract**: CI zielone → przegląd PR w porcjach → merge → test autora na telefonie.

### Success Criteria:

#### Automated Verification:

- W PR job `smoke` jest zielony i przechodzi kroki ręcznego planu B
- W PR job `ci` jest zielony

#### Manual Verification:

- Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6)
- Autor na telefonie: tekst i propozycja wracają po odświeżeniu, po „Historia” → „Nowy zrzut” i po zamknięciu i ponownym otwarciu przeglądarki; znikają po „Wyczyść”, „Biorę to” i „Wyloguj”
- Autor na telefonie: po wycofaniu zgody „Nie teraz” → „Wybierz sam do 3 rzeczy” → zapis → pozycje w `/dzisiaj`
- `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów

**Implementation Note**: Merge robi autor po przeglądzie.

---

## Testing Strategy

### Unit Tests:

- `draft.test.ts`: atrapa `DraftStorage` w pamięci; izolacja użytkowników; propozycja tylko dla tego samego tekstu i `dayKey` (3:59 vs 4:00 Europe/Warsaw); uszkodzony JSON i zły kształt → `null` i usunięcie; wyjątek `setItem` nie przerywa; `clearAllDrafts` nie rusza obcych kluczy.
- `fragments.test.ts`: podział na linie i zdania, odrzucenie krótkich, duplikaty, limit 30, kolejność; kontrakt z `validateProposal` (każda pozycja ręczna przechodzi).
- `plan-service.test.ts`: `runPlan` przyjmuje pozycje ręczne (pozytywny strażnik) i odrzuca cytat spoza tekstu.

### Integration Tests:

- Smoke (faza 3): ręczny plan użytkownika bez zgody na prawdziwym Supabase.

### Manual Testing Steps:

1. Wpisz tekst, „Uporządkuj”, odśwież — tekst i propozycja wracają z napisem o szkicu.
2. „Historia” → „Nowy zrzut” — to samo; „Wyczyść” — puste pole, po odświeżeniu nadal puste.
3. Zamknij przeglądarkę, otwórz `/` — szkic wraca; „Wyloguj” i zaloguj — szkicu nie ma.
4. Wycofaj zgodę, „Uporządkuj” → „Nie teraz” → „Wybierz sam do 3 rzeczy” → zaznacz 3 → zapis → `/dzisiaj`.

## Performance Considerations

Zapis szkicu z opóźnieniem ~300 ms; zrzut ≤ 5000 znaków plus propozycja ≤ 30 pozycji mieszczą się z dużym zapasem w limicie `localStorage` (rzędu megabajtów).

## Migration Notes

- Brak migracji bazy i zmian po stronie serwera (`/api/plan`, `create_plan` bez zmian).
- Format szkicu jest wersjonowany w kluczu (`v1`); zmiana kształtu = nowy prefiks, stare wpisy ignorowane i czyszczone przy wylogowaniu.
- S-08: „Usuń wszystkie dane” musi wołać `clearAllDrafts` (dopisane do ryzyka S-08).

## References

- Badanie: `context/changes/never-lose-dump/research.md`
- PRD: FR-004 (`prd.md:70`), FR-009 (`prd.md:82-83`), Non-Goals (`prd.md:132`); reguły 4, 5, 6 w `AGENTS.md`
- Wzorce: `src/components/dump/DumpFlow.tsx`, `src/lib/plan-service.ts:159-178`, `src/lib/proposal.ts`, `src/lib/day.ts`
- Lekcje: nr 2 (nazwy akcji), 6 (przegląd w porcjach), 7 (pozytywny strażnik)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Szkic

#### Automated

- [x] 1.1 Testy przechodzą: `npm test` — 254af75
- [x] 1.2 Linting przechodzi: `npm run lint` — 254af75
- [x] 1.3 Sprawdzanie typów przechodzi: `npx astro check` — 254af75
- [x] 1.4 Build przechodzi: `npm run build`, a w `dist/client/_astro` nie ma pliku z kodem zod — 254af75
- [x] 1.5 W PR job `smoke` jest zielony (dotychczasowe kroki bez zmian) — 77c0bef

#### Manual

- [x] 1.6 Autor ogląda zrzuty ekranu: przywrócony szkic z napisem i „Wyczyść”, stan po „Wyczyść”; brzmienie i brak czerwieni — 254af75

### Phase 2: Tryb bez AI

#### Automated

- [x] 2.1 Testy przechodzą: `npm test` — fa7b914
- [x] 2.2 Linting przechodzi: `npm run lint` — fa7b914
- [x] 2.3 Sprawdzanie typów przechodzi: `npx astro check` — fa7b914
- [x] 2.4 Build przechodzi: `npm run build` — fa7b914

#### Manual

- [x] 2.5 Autor ogląda zrzuty ekranu: „Spróbuj ponownie” i „Wybierz sam do 3 rzeczy”, lista fragmentów z trzema wybranymi i zablokowanym czwartym; napisy i brak czerwieni — fa7b914

### Phase 3: Smoke i produkcja

#### Automated

- [x] 3.1 W PR job `smoke` jest zielony i przechodzi kroki ręcznego planu B — cc387de
- [x] 3.2 W PR job `ci` jest zielony — cc387de

#### Manual

- [x] 3.3 Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6) — 3 porcje 30.11, poprawki 598a853
- [x] 3.4 Autor na telefonie: szkic wraca po odświeżeniu, nawigacji i ponownym otwarciu przeglądarki; znika po „Wyczyść”, „Biorę to” i „Wyloguj” — test autora 1.12, ok (wylogowanie ze strażnikiem)
- [x] 3.5 Autor na telefonie: po wycofaniu zgody ręczny wybór do 3 rzeczy zapisuje plan widoczny w `/dzisiaj` — test autora 1.12: czwarta pozycja zablokowana, trzy w `/dzisiaj` (fragmenty w osobnych liniach)
- [x] 3.6 `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów — test autora 1.12: strażnik (żądania proposal, plan, PATCH/DELETE dumps widoczne), treści zrzutów brak
