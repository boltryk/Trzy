# Kontrakt UI Calm Focus dla widoku Dzisiaj — plan implementacji

## Overview

Przenosimy widok `/dzisiaj` na kontrakt systemu projektowego: semantyczne tokeny w jednym źródle (`src/styles/global.css`) z wartościami kierunku „TRZY / Calm Focus — Colorful Neutral” (autor, inspiracja Sunsama Light & Dark) i komponenty z repo (`src/components/ui/button.tsx`). Ciemny motyw jest włączony na stałe, jasny jest gotowy i sprawdzony w tokenach (przełącznik Light/Dark/System po migracji wszystkich stron). Zmiana zamyka zarzuty C1–C4 z `research.md`, poprawia dwie realne niezgodności WCAG wykryte w prototypie i zostawia zabezpieczenie (kontrola w CI + reguła w `AGENTS.md`), żeby karta S-05 „Z wczoraj możesz kontynuować” powstała już na tym kontrakcie. Ćwiczenie lekcji m2l5 (`/10x-ui`).

## Current State Analysis

- Tokeny shadcn są zdefiniowane i publikowane (`global.css:6-111`), ale żaden widok ich nie czyta: 0 plików z klasami ról w `src/pages` i `src/components` (bez `ui/`); jedyny import `@/components/ui` to `SubmitButton.tsx`, który nadpisuje kolor literałami (`SubmitButton.tsx:18`).
- Skan literałów `/10x-ui` na plikach widoku: 14 linii (`dzisiaj.astro` 4, `TodayList.tsx` 6, `Topbar.astro` 4, `Layout.astro` 0); w aplikacji 103 linie w 18 plikach.
- Motyw: `<html lang="pl">` bez klasy (`Layout.astro:14`), więc blok `.dark` jest martwy; `body` dostaje jasne `bg-background text-foreground` (`global.css:117-124`); ciemny wygląd daje `bg-cosmic` (hex, `global.css:113-115`) powtórzone na 7 stronach (`dzisiaj.astro:33`, `historia.astro:43`, `zgoda.astro:39`, `index.astro:28`, `auth/signin.astro:11`, `auth/check-email.astro:6`, `auth/confirm.astro:22`). Brak `color-scheme`, więc natywne pola wyboru są białe.
- `Button` ma rozmiary 36/32/40/36 px (`button.tsx`), aplikacja pilnuje 44 px (`min-h-11`, 23 miejsca).
- Fokus: brak klas `focus-visible` w widoku; jedyne źródło to `outline-ring/50` (`global.css:119`).
- Prototyp (2026-12-03, `preview/`, `screens/compare-*.png`): wartości autora przechodzą 24 pary kontrastu w obu motywach (teksty ≥ 6,86:1, fokus i obrysy ≥ 4,68:1), ale **rzeczywiste kombinacje z przezroczystością nie przechodzą**: `outline-ring/50` w jasnym motywie 2,48:1 (próg 3:1), stan „zrobione” (`opacity-60`) — `next_action` 2,98:1 (jasny) i 4,36:1 (ciemny), tytuł 4,37:1 (jasny) (`preview/contrast-report.txt`).

## Desired End State

- `/dzisiaj` (strona, wyspa, pasek nawigacji) używa wyłącznie ról z tokenów i `Button`/`buttonVariants`; skan literałów na plikach widoku zwraca 0 i pilnuje tego `npm run lint:ui` w jobie `ci`.
- `global.css` ma wartości Calm Focus w `oklch` (hex w komentarzu, źródło w `tokens-calm-focus.md`) dla `:root` (jasny) i `.dark` (ciemny), `color-scheme` w obu, nowe tokeny `success`, `warning`, `ai`, `info`, `destructive-foreground`, fokus pełnym kolorem `ring`, bez `bg-cosmic`.
- `<html class="dark">` na stałe; wszystkie 7 stron ma płaskie tło z tokenów (bez gradientu), reszta ich literałów bez zmian (backlog).
- Każda kontrolka widoku ma widoczny fokus w kolorze `ring`, cel dotyku 44 px, a statusy są rozpoznawalne bez koloru: zrobione = przekreślenie i ptaszek, termin = ikona kalendarza i słowo „Termin”, błąd zapisu = ikona ostrzeżenia, błąd wczytania = przycisk „Odśwież”.
- Strona `/dev/dzisiaj-stany` (404 w buildzie produkcyjnym) pokazuje macierz 7 stanów w obu motywach na atrapie danych; zrzuty komputer + telefon w folderze zmiany.
- Weryfikacja: `npm run lint`, `npx astro check`, `npm test`, `npm run build`, `npm run lint:ui`, CI zielone; raport kontrastu rzeczywistych kombinacji bez FAIL; zrzuty „po” zgodne z prototypem; test ręczny na telefonie po merge'u.

### Key Discoveries:

- Promień zaokrągleń już jest tokenem: `rounded-sm/md/lg/xl` czytają `--radius` (`global.css:76-79`) — bez zmian.
- `lucide-react` jest w zależnościach (`package.json:32`) — ikony bez nowej paczki; `@radix-ui/react-checkbox` nie ma, dlatego zostaje natywne pole wyboru.
- `button.tsx` ma już fokus `focus-visible:ring-ring/50 focus-visible:ring-[3px]` — przezroczystość 50% trzeba poprawić tak samo jak globalną (pomiar z prototypu).
- Smoke liczy karty po `data-testid` i atrybutach (`scripts/smoke.mjs`), nie po klasach — zmiana klas go nie rusza, ale `data-testid`, `data-item-id`, `data-status` i `aria-labelledby` muszą zostać.
- Middleware chroni tylko `/`, `/dzisiaj`, `/historia`, `/zgoda` (`src/middleware.ts:6`); `/dev/*` jest otwarte, więc strona kitchen-sink musi sama zwracać 404 poza trybem dev.

## What We're NOT Doing

- Przełącznika Light/Dark/System i mechanizmu zapamiętania wyboru (backlog: po migracji wszystkich stron na tokeny).
- Migracji literałów na pozostałych 6 stronach i w komponentach `dump/`, `history/`, `consent/`, `auth/` (poza usunięciem `bg-cosmic`/`text-white` z kontenera strony) — backlog.
- Komponentu shadcn `Checkbox` i nowych zależności (Radix checkbox, wtyczki ESLint, Playwright w CI).
- Zmian logiki biznesowej, danych, API i tekstów produktu (poza „Odśwież” przy błędzie wczytania i słowem „Termin” w chipie, które już jest).
- Kategorii zadań i ich palety; użycia `ai`/`info`/`success` poza miejscami wskazanymi w planie (tokeny są gotowe na później).
- Rose (`destructive`) dla terminów i błędów — tylko operacje destrukcyjne (reguła 2).
- Odroczonych D1–D4 z `research.md` (stan pusty z terminami → S-05; adres powrotu po logowaniu; „Wyloguj” w trakcie; okno przed hydratacją).

## Implementation Approach

Kolejność z `/10x-ui`: wartości tokenów → jeden widok → stany → zabezpieczenie (faza „środowisko/biblioteka” odpada: Tailwind v4 i shadcn są). Faza 1 zmienia globalnie wygląd (tło, motyw, fokus, rozmiar przycisku), więc jej bramką są zrzuty stron publicznych i test ręczny stron za logowaniem. Faza 2 jest refaktorem widoku na role, którego wynik porównujemy z prototypem z `screens/compare-*.png`. Faza 3 dokłada stany i stronę z macierzą, faza 4 zamyka zmianę kontrolą w CI i regułą. Każda faza to jeden commit na gałęzi roboczej. **Dwa PR-y** (decyzja autora 3.12, żeby zobaczyć efekt na telefonie wcześniej): PR A = fazy 1–2 (przegląd w porcjach, merge autora w piątek koło południa), PR B = fazy 3–4. Między merge'ami produkcja działa bez `lint:ui` i bez stanów z fazy 3 — świadomie zaakceptowane.

## Critical Implementation Details

- **Przezroczystości a kontrast**: tokeny same przechodzą WCAG, ale każde `/50`, `/60`, `opacity-*` na tekście lub fokusie trzeba policzyć na rzeczywistym tle (`preview/alpha.mjs`). Zasada w tej zmianie: fokus i tekst bez przezroczystości; przezroczystość tylko na powierzchniach dekoracyjnych (np. `bg-popover/95`).
- **Kolejność `.dark`**: `@custom-variant dark (&:is(.dark *))` (`global.css:4`) działa dla potomków `.dark`, więc klasa musi być na `<html>`, nie na `<main>` — inaczej `body` (tło z `@layer base`) zostanie jasne.

## Faza 1: Tokeny i motyw

### Overview

Wartości Calm Focus trafiają do tokenów, ciemny motyw włącza się na stałe, tło wszystkich stron pochodzi z tokenów, fokus i przycisk spełniają standard dostępności aplikacji.

### Changes Required:

#### 1. Źródło tokenów

**File**: `src/styles/global.css`

**Intent**: Zastąpić neutralne wartości startera wartościami z `tokens-calm-focus.md` (jasne w `:root`, ciemne w `.dark`), dopisać `color-scheme`, nowe tokeny semantyczne i ich publikację, usunąć gradient i poprawić globalny fokus.

**Contract**: `:root` i `.dark` — wszystkie istniejące nazwy tokenów zachowane (w tym `chart-*`, `sidebar-*`, `--radius`), wartości w `oklch(...)` z hexem autora w komentarzu na końcu linii i jedną linią źródła nad blokiem (`/* Calm Focus: context/changes/today-ui-contract/tokens-calm-focus.md */`); `color-scheme: light` / `dark`; nowe `--success`, `--warning`, `--ai`, `--info`, `--destructive-foreground` w obu blokach i `--color-*` dla nich w `@theme inline`. `sidebar-*` mapowane na odpowiedniki (`sidebar` = `card`, `sidebar-primary` = `primary` itd.), `chart-*` bez zmian. Usunięte `@utility bg-cosmic`. W `@layer base`: `outline-ring/50` → pełny `outline-ring`. Przeliczenie: `preview/mkcss.mjs`.

#### 2. Motyw na stałe

**File**: `src/layouts/Layout.astro`

**Intent**: Włączyć ciemny motyw dla całej aplikacji jednym miejscem.

**Contract**: `<html lang="pl" class="dark">` z komentarzem, że przełącznik Light/Dark/System przyjdzie po migracji wszystkich stron (backlog).

#### 3. Tło stron z layoutu

**Files**: `src/pages/dzisiaj.astro:33`, `historia.astro:43`, `zgoda.astro:39`, `index.astro:28`, `auth/signin.astro:11`, `auth/check-email.astro:6`, `auth/confirm.astro:22`

**Intent**: Usunąć `bg-cosmic` i `text-white` z kontenera strony, żeby tło i kolor tekstu brały się z `body` (tokeny), bez zmiany pozostałych klas.

**Contract**: tylko klasy kontenera strony; układ (`min-h-screen`, `p-4`, `flex …`) bez zmian.

#### 4. Przycisk 44 px

**File**: `src/components/ui/button.tsx`

**Intent**: Domyślne rozmiary przycisku spełniają cel dotyku aplikacji, a fokus przycisku ma pełny kolor `ring`.

**Contract**: `size.default` → `min-h-11 px-4 py-2`; `sm`, `lg`, `icon` co najmniej 44 px (`min-h-11`, `size-11` dla `icon`); fokus `focus-visible:ring-ring` (bez `/50`). Komentarz nad `buttonVariants`: odstępstwo od upstream shadcn = standard Trzy (44 px). `SubmitButton.tsx` działa bez zmian (nadpisuje kolor, rozmiar dziedziczy).

### Success Criteria:

#### Automated Verification:

- `npm run lint`, `npx astro check`, `npm test` i `npm run build` przechodzą
- `bg-cosmic` nie występuje w `src/` (grep zwraca 0)
- Raport kontrastu dla tokenów i przezroczystości z fazy 1 (fokus pełnym `ring`) bez FAIL w obu motywach (`preview/contrast.mjs`, `preview/alpha.mjs` z aktualnymi wartościami)
- Zrzuty 3 stron publicznych (`/auth/signin`, `/auth/check-email`, `/auth/confirm`) z `npm run dev`: płaskie ciemne tło, czytelny tekst, brak białych pasów

#### Manual Verification:

- Autor akceptuje zrzuty stron publicznych (ciemny motyw Calm Focus zamiast kosmosu)
- Po merge'u na telefonie: `/`, `/historia`, `/zgoda` mają płaskie tło i czytelny tekst; pola tekstowe i pola wyboru w ciemnym schemacie

**Implementation Note**: Po fazie 1 zatrzymaj się na akceptację zrzutów przez autora (1.5). Krok 1.6 wymaga produkcji: wykonujemy go po merge'u PR A (po fazie 2) — nie blokuje przejścia do fazy 2.

---

## Faza 2: Widok /dzisiaj na tokenach

### Overview

Strona, wyspa i pasek nawigacji przechodzą z literałów na role i wspólny przycisk; statusy stają się czytelne bez koloru.

### Changes Required:

#### 1. Strona

**File**: `src/pages/dzisiaj.astro`

**Intent**: Teksty pomocnicze na `text-muted-foreground`, „Nowy zrzut” na `buttonVariants()` z `button.tsx` (link `<a>`, bez wyspy).

**Contract**: brak klas palety w pliku; link zachowuje `href="/"` i tekst.

#### 2. Wyspa

**File**: `src/components/today/TodayList.tsx`

**Intent**: Karta, chip terminu, pasek i „Cofnij” na rolach; zrobiona pozycja czytelna bez przygaszenia; termin z ikoną.

**Contract**: karta `border-border bg-card text-card-foreground`; pole wyboru `accent-success` (natywne, w etykiecie 44 px); zrobione: tytuł i `next_action` przekreślone (`line-through`, dekoracja `muted-foreground`), **bez `opacity-*` na tekście**, `next_action` w `text-muted-foreground`; chip terminu: `bg-muted text-muted-foreground` + ikona `CalendarDays` (lucide, `aria-hidden`) + istniejące „Termin: …”; pasek `border-border bg-popover/95 text-popover-foreground`; „Cofnij” = `Button` wariant `outline`. Bez zmian: `data-testid`, `data-item-id`, `data-status`, `aria-labelledby`, `role="status"`, logika `today-undo.ts`. Ograniczenia smoke (`scripts/smoke.mjs:111, 120, 328-331`): karta zostaje elementem `<li>` z `data-testid`/`data-item-id`/`data-status` w znaczniku otwierającym i bez zagnieżdżonego `<li>`; tytuł pozycji występuje w treści karty dokładnie raz (ikony z `aria-hidden` i bez tekstu, bez ukrytych powtórzeń tytułu); „Odśwież” stoi poza kartami.

#### 3. Pasek nawigacji

**File**: `src/components/Topbar.astro`

**Intent**: Linki na rolach, oznaczenie bieżącej strony i nazwa nawigacji.

**Contract**: `<nav aria-label="Główna nawigacja">`; hover `hover:bg-accent hover:text-accent-foreground`; bieżąca strona wyliczona z `Astro.url.pathname` po obcięciu końcowego „/” (`trailingSlash` nieustawione, więc `/dzisiaj/` też serwuje stronę); „/” pasuje tylko dokładnie, pozostałe linki gdy `href === path`; `/zgoda` nie ma linku, więc żaden nie jest bieżący → `aria-current="page"` + `text-primary` i podkreślenie (`underline decoration-2 underline-offset-8`), czyli sygnał nie tylko kolorem; fokus `focus-visible:outline-2 focus-visible:outline-ring` (pełny kolor). „Wyloguj” bez zmian w działaniu.

### Success Criteria:

#### Automated Verification:

- Skan literałów `/10x-ui` na `dzisiaj.astro`, `TodayList.tsx`, `Topbar.astro`, `Layout.astro` zwraca 0 (było 14)
- `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą
- Zrzuty `/dzisiaj` na atrapie danych (skrypt `screens/render-today.tsx` + `shot.cjs`, jasny i ciemny, 390 i 1280 px) zgodne z `screens/compare-*.png` z prototypu (różnice opisane)
- Raport kontrastu: stan „zrobione” bez FAIL w obu motywach

#### Manual Verification:

- Autor ocenia zrzuty „po” obok prototypu
- Po merge'u na telefonie: odhaczenie i „Cofnij” działają jak w S-04, „Dzisiaj” w pasku jest oznaczone

**Implementation Note**: Po fazie 2 zatrzymaj się na ocenę zrzutów przez autora (2.5). Po fazie 2: PR A z opisem, przegląd w porcjach, merge robi autor; potem kroki 1.6 i 2.6 na telefonie. Faza 3 startuje na nowej gałęzi od `main` po merge'u PR A.

---

## Faza 3: Stany i kitchen-sink

### Overview

Każda kontrolka widoku ma komplet stanów z macierzy `/10x-ui`, a strona deweloperska pokazuje je naraz w obu motywach.

### Changes Required:

#### 1. Stany w wyspie i na stronie

**Files**: `src/components/today/TodayList.tsx`, `src/pages/dzisiaj.astro`

**Intent**: Fokus widoczny na polu wyboru, czytelny stan „w trakcie”, błąd zapisu odróżnialny bez koloru, błąd wczytania z akcją.

**Contract**: pole wyboru: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`; pozycja w trakcie (`pending`): `aria-busy="true"` na karcie i delikatny sygnał wizualny bez przygaszania tekstu (np. obrys `border-input`), animacja wyłączona przy `motion-reduce`; błąd zapisu (`message === SAVE_ERROR`): ikona `CircleAlert` (lucide, `text-warning`, `aria-hidden`) przed tekstem w `text-foreground`, ten sam `role="status"`; błąd wczytania w `dzisiaj.astro`: tekst + link „Odśwież” z `buttonVariants({ variant: "outline" })` do `/dzisiaj`. Bez czerwieni (reguła 2).

#### 2. Kitchen-sink

**File**: `src/pages/dev/dzisiaj-stany.astro` (nowy)

**Intent**: Jedna strona z macierzą 7 stanów widoku w obu motywach, tylko w trybie deweloperskim, bez Supabase.

**Contract**: na początku frontmattera `if (import.meta.env.PROD) return new Response(null, { status: 404 });`; dwie kolumny (`<div class="dark">` i `<div>` jasny na `bg-background`) renderujące `TodayList` z atrapą danych i statycznie stany: default, hover (opis, sprawdzane myszą), focus-visible (instrukcja „przejdź klawiszem Tab”), disabled/pending, error (pasek z błędem), empty (stan pusty strony), loading (N/A z powodem: SSR wyspy, brak ładowania danych po stronie klienta). Atrapa danych bez danych użytkownika. Komentarz na górze strony: zwrot `Response` 404 z frontmattera to pierwszy taki wzorzec w `src/pages` (działa przy `output: "server"`, `astro.config.mjs:11`) i chroni stronę deweloperską na produkcji; kliknięcie pola wyboru woła prawdziwe `PATCH /api/items` (401 bez sesji, 404 dla atrapy), więc pokazany błąd zapisu jest zamierzonym stanem „error”.

#### 3. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Automatycznie potwierdzić, że strona deweloperska nie wycieka na build produkcyjny.

**Contract**: nowy krok `["dev states page is hidden in production", () => request("/dev/dzisiaj-stany"), { status: 404 }]` w tablicy kroków zaraz po istniejącym kroku `"signin page renders"` (200, `smoke.mjs:374`), który jest strażnikiem.

### Success Criteria:

#### Automated Verification:

- W buildzie produkcyjnym `GET /dev/dzisiaj-stany` zwraca 404: krok w `scripts/smoke.mjs` (job smoke działa na `npm run preview` po `npm run build`, `ci.yml:50-55`) ustawiony zaraz po istniejącym kroku z odpowiedzią 200, który jest jego strażnikiem w tym samym przebiegu (lekcja nr 7)
- Skan literałów na nowej stronie zwraca 0
- Raport kontrastu rzeczywistych kombinacji (hover `bg-accent`, fokus `ring` na `card` i `background`, `text-warning` na `popover`, pole wyboru `input` na `card`) bez FAIL w obu motywach
- `npm run lint`, `npx astro check`, `npm test` przechodzą

#### Manual Verification:

- W `npm run dev` `/dev/dzisiaj-stany` zwraca 200 i pokazuje macierz (pozytywna strona tego samego mechanizmu)
- Po wdrożeniu: `curl -s -o /dev/null -w '%{http_code}' https://trzy.lukasz-boltryk.workers.dev/dev/dzisiaj-stany` → 404 (lekcja nr 4)
- Autor otwiera `/dev/dzisiaj-stany` lokalnie (`npm run dev`) i przechodzi klawiaturą (Tab) po kontrolkach w obu motywach
- Zrzuty kitchen-sink (komputer + telefon) w `screens/` zaakceptowane

**Implementation Note**: Po fazie 3 zatrzymaj się na przejście klawiaturą przez autora (3.5–3.7). Krok 3.8 wymaga produkcji: wykonujemy go po merge'u PR B (po fazie 4).

---

## Faza 4: Zabezpieczenie

### Overview

Kolejny agent nie może po cichu wrócić do literałów w oczyszczonych plikach, a reguła mówi mu, gdzie są tokeny i komponenty.

### Changes Required:

#### 1. Kontrola literałów

**Files**: `scripts/lint-ui.mjs` (nowy), `package.json`, `.github/workflows/ci.yml`

**Intent**: Skan `/10x-ui` uruchamiany w CI na liście oczyszczonych plików; lista rośnie z migracją kolejnych stron.

**Contract**: skrypt Node bez zależności; regex ze skilla `/10x-ui` (hex, `rgb/hsl/oklch(`, wartości arbitralne `-[…px|rem]`, klasy palety Tailwinda dla `bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|divide|accent|decoration`); lista plików w stałej na górze (`dzisiaj.astro`, `TodayList.tsx`, `Topbar.astro`, `Layout.astro`, `dev/dzisiaj-stany.astro`); wyjście: `plik:linia: trafienie`, kod 1 przy trafieniu; `npm run lint:ui`; krok `- run: npm run lint:ui` w jobie `ci` po `npm run lint` (`ci.yml:20`).

#### 2. Reguła dla agentów

**File**: `AGENTS.md`

**Intent**: Krótki blok UI w sekcji „Struktura i konwencje” (poza blokiem `<!-- BEGIN @przeprogramowani/10x-cli -->`, jeśli istnieje).

**Contract**: tokeny w `src/styles/global.css` (wartości Calm Focus, źródło w archiwum zmiany), komponenty w `src/components/ui/` — sprawdź przed utworzeniem, brakujące przez `npx shadcn add <name>`; w widokach bez literalnych kolorów i wartości arbitralnych (role: `bg-primary`, `text-muted-foreground`…), pilnuje `npm run lint:ui`; cel dotyku 44 px (domyślny `Button`); statusy rozpoznawalne bez koloru, rose (`destructive`) tylko dla operacji destrukcyjnych (reguła 2); przezroczystość nie na tekście ani fokusie; kitchen-sink `/dev/dzisiaj-stany`; ciemny motyw na stałe do czasu przełącznika.

#### 3. Backlog

**File**: `context/research/backlog.md` (sekcja „NOT NOW”, `backlog.md:308`)

**Intent**: Zapisać odłożone elementy, żeby nie zginęły.

**Contract**: przełącznik Light/Dark/System (po migracji stron); migracja literałów pozostałych stron na tokeny (z rozszerzeniem listy `lint:ui`); D2–D4 z `research.md` (D1 jest w S-05).

### Success Criteria:

#### Automated Verification:

- `npm run lint:ui` przechodzi na czystym kodzie
- Dowód blokady: commit z celowym `text-blue-100` w `TodayList.tsx` daje czerwony job `ci` na kroku `lint:ui`, revert przywraca zielony (oba SHA w opisie PR)
- `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą; CI (ci + smoke) zielone na PR

#### Manual Verification:

- Autor czyta blok UI w `AGENTS.md` i potwierdza, że jest zrozumiały dla następnego agenta (np. przy karcie S-05)

**Implementation Note**: Po fazie 4: PR B z opisem, przegląd w porcjach przed merge'em (merge robi autor), po merge'u test na telefonie i aktualizacja mapy projektu.

---

## Testing Strategy

### Unit Tests:

- Bez nowych testów logiki: zmiana nie dotyka `today-undo.ts`, `today-plan.ts` ani API; istniejące testy (`npm test`) muszą przejść bez zmian.

### Integration Tests:

- Smoke (`npm run smoke` w CI) bez zmian: sprawdza, że karty, statusy i odhaczanie działają po zmianie klas (atrybuty `data-*` zachowane).
- `npm run lint:ui` jako test kontraktu wizualnego (statyczny).

### Manual Testing Steps:

1. `npm run dev` → `/dev/dzisiaj-stany`: oba motywy, Tab po kontrolkach, widoczny fokus wszędzie.
2. Po merge'u na telefonie: `/dzisiaj` — odhacz, „Cofnij”, sprawdź oznaczenie „Dzisiaj” w pasku; `/`, `/historia`, `/zgoda`, logowanie — płaskie tło, czytelny tekst.
3. Na telefonie: termin z ikoną kalendarza, bez czerwieni.

## Performance Considerations

Bez wpływu: CSS rośnie o kilka tokenów, `lucide-react` importuje 2 ikony (tree-shaking).

## Migration Notes

Brak danych i migracji bazy. Wycofanie: revert commitów faz (wygląd wraca do kosmosu).

## References

- Research: `context/changes/today-ui-contract/research.md` (zarzuty C1–C4, odroczone D1–D4)
- Wartości i zasady: `context/changes/today-ui-contract/tokens-calm-focus.md`
- Prototyp i kontrast: `context/changes/today-ui-contract/preview/`, `screens/compare-mobile.png`, `screens/compare-desktop.png`
- Skill: `/10x-ui` (m2l5), kolejność faz i macierz 7 stanów
- S-05: `context/changes/new-day-reset/change.md` (karta na tym kontrakcie)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Tokeny i motyw

#### Automated

- [ ] 1.1 `npm run lint`, `npx astro check`, `npm test` i `npm run build` przechodzą
- [ ] 1.2 `bg-cosmic` nie występuje w `src/` (grep zwraca 0)
- [ ] 1.3 Raport kontrastu dla tokenów i przezroczystości z fazy 1 (fokus pełnym `ring`) bez FAIL w obu motywach
- [ ] 1.4 Zrzuty 3 stron publicznych z `npm run dev`: płaskie ciemne tło, czytelny tekst, brak białych pasów

#### Manual

- [ ] 1.5 Autor akceptuje zrzuty stron publicznych
- [ ] 1.6 Po merge'u na telefonie: `/`, `/historia`, `/zgoda` mają płaskie tło i czytelny tekst; kontrolki w ciemnym schemacie

### Phase 2: Widok /dzisiaj na tokenach

#### Automated

- [ ] 2.1 Skan literałów na `dzisiaj.astro`, `TodayList.tsx`, `Topbar.astro`, `Layout.astro` zwraca 0 (było 14)
- [ ] 2.2 `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą
- [ ] 2.3 Zrzuty `/dzisiaj` na atrapie danych (jasny i ciemny, 390 i 1280 px) zgodne z prototypem
- [ ] 2.4 Raport kontrastu: stan „zrobione” bez FAIL w obu motywach

#### Manual

- [ ] 2.5 Autor ocenia zrzuty „po” obok prototypu
- [ ] 2.6 Po merge'u na telefonie: odhaczenie i „Cofnij” działają jak w S-04, „Dzisiaj” w pasku oznaczone

### Phase 3: Stany i kitchen-sink

#### Automated

- [ ] 3.1 Smoke: w buildzie produkcyjnym `GET /dev/dzisiaj-stany` zwraca 404, po kroku-strażniku z 200
- [ ] 3.2 Skan literałów na stronie kitchen-sink zwraca 0
- [ ] 3.3 Raport kontrastu rzeczywistych kombinacji (hover, fokus, ostrzeżenie, pole wyboru) bez FAIL w obu motywach
- [ ] 3.4 `npm run lint`, `npx astro check`, `npm test` przechodzą

#### Manual

- [ ] 3.5 Autor przechodzi klawiaturą po `/dev/dzisiaj-stany` w obu motywach
- [ ] 3.6 Zrzuty kitchen-sink (komputer + telefon) zaakceptowane
- [ ] 3.7 W `npm run dev` `/dev/dzisiaj-stany` zwraca 200 i pokazuje macierz
- [ ] 3.8 Po wdrożeniu `curl` na produkcyjne `/dev/dzisiaj-stany` → 404

### Phase 4: Zabezpieczenie

#### Automated

- [ ] 4.1 `npm run lint:ui` przechodzi na czystym kodzie
- [ ] 4.2 Dowód blokady: celowy literał daje czerwony `ci` na `lint:ui`, revert przywraca zielony
- [ ] 4.3 `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą; CI zielone na PR

#### Manual

- [ ] 4.4 Autor potwierdza, że blok UI w `AGENTS.md` jest zrozumiały dla następnego agenta
