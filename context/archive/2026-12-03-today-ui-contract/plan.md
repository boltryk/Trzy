# Kontrakt UI TRZY · Joyful Productivity — plan implementacji

## Overview

Przenosimy Trzy na kontrakt systemu projektowego w języku wizualnym inspirowanym Amie (decyzja autora 2026-12-03, ok. 23:00; zastępuje kierunek „Calm Focus” z wcześniejszej wersji tego planu — historia w gicie, wartości w `tokens-calm-focus.md`). Kontrakt to: semantyczne tokeny w jednym źródle (`src/styles/global.css`) z paletą „TRZY / Joyful Productivity — Playful Minimalism” (`tokens-joyful.md`), font Inter hostowany z naszego Workera, miękkie kształty (karty 12 px, przyciski i nawigacja jako pigułki) i komponenty z repo (`src/components/ui/button.tsx`). Najpierw `/dzisiaj` w ciemnym motywie (PR A, szybko na telefonie), potem S-05, potem migracja pozostałych 6 stron i jasny motyw według ustawień telefonu (PR B). Ćwiczenie lekcji m2l5 (`/10x-ui`).

## Current State Analysis

- Tokeny shadcn są zdefiniowane i publikowane (`global.css:6-111`), ale żaden widok ich nie czyta: 0 plików z klasami ról w `src/pages` i `src/components` (bez `ui/`); jedyny import `@/components/ui` to `SubmitButton.tsx`, który nadpisuje kolor literałami (`SubmitButton.tsx:18`).
- Literały kolorów (skan `/10x-ui`): 103 linie w 18 plikach. Widok `/dzisiaj`: `dzisiaj.astro` 4, `TodayList.tsx` 8, `Topbar.astro` 4. Pozostałe: `DumpFlow.tsx` 22, `DumpHistory.tsx` 11, `Banner.astro` 9 (hex w `<style>`), `auth/confirm.astro` 6, `auth/check-email.astro` 5, `ManualPick.tsx` 5, `FormField.tsx` 5, `zgoda.astro` 4, `historia.astro` 4, `auth/signin.astro` 4, `DeleteAllData.tsx` 4, `ConsentSettings.tsx` 3, `SubmitButton.tsx` 2, `index.astro` 1, `ServerError.tsx` 1.
- Motyw: `<html lang="pl">` bez klasy (`Layout.astro:14`), blok `.dark` martwy; `body` jasne z `@layer base` (`global.css:117-124`); ciemny wygląd daje `bg-cosmic` (hex, `global.css:113-115`) na 7 stronach (`dzisiaj.astro:33`, `historia.astro:43`, `zgoda.astro:39`, `index.astro:28`, `auth/signin.astro:11`, `auth/check-email.astro:6`, `auth/confirm.astro:22`). Brak `color-scheme`, więc natywne kontrolki są jasne.
- `Button`: rozmiary 36/32/40/36 px i `rounded-md` (`button.tsx`); aplikacja pilnuje 44 px (`min-h-11`, 23 miejsca); fokus `ring-ring/50`.
- Font: brak `--font-sans` — krój systemowy.
- Prototyp Joyful (2026-12-03, `preview-amie/`, `screens/amie/`): paleta przechodzi 90 par kontrastu w obu motywach — wszystkie teksty ≥ 7:1, fokus ≥ 4,79:1, obrys pola wyboru ≥ 3,26:1, 0 FAIL (`preview-amie/contrast-report.txt`). Wcześniejszy prototyp pokazał pułapkę przezroczystości: `ring/50` i `opacity-60` na tekście nie przechodzą (`preview/contrast-report.txt`).

## Desired End State

- **PR A:** `/dzisiaj` (strona, wyspa, pasek nawigacji) używa tylko tokenów i `Button`; ciemny motyw Joyful na stałe (`<html class="dark">`); płaskie ciepłe tło z tokenów na 7 stronach; Inter z `@fontsource-variable/inter`; logo „Trzy” z trzema kropkami; nawigacja z pigułek z `aria-current`; karty w wariancie A (kolor ze stanu: zrobione = mint, termin = peach, pusto = sky); przyciski pigułki 44 px.
- **PR B:** każdy stan widoku z macierzy 7 stanów, strona `/dev/dzisiaj-stany` (404 na produkcji); wszystkie strony i komponenty na tokenach (skan literałów = 0 w `src/pages`, `src/components`, `src/layouts` poza `ui/`); motyw według ustawień telefonu (System: jasny albo ciemny) bez mrugnięcia przy ładowaniu; `npm run lint:ui` w CI i blok UI w `AGENTS.md`.
- Weryfikacja: `npm run lint`, `npx astro check`, `npm test`, `npm run build`, `npm run lint:ui`, CI (ci + smoke) zielone; raport kontrastu bez FAIL; zrzuty po każdej fazie wizualnej zgodne z prototypem; test na telefonie po każdym merge'u.

### Key Discoveries:

- Źródła wartości: design system Amie (shadcn.io: primary `#11a8ff`, radii 4/6/8/12 px + pill, Inter 400–700) i CSS amie.so (skale 100–900 kolorów, tło ciemne `gray-950`); u Amie biały tekst na `#11a8ff` ma ok. 2,5:1, więc TRZY daje granatowy tekst na błękitnej pigułce (7,79:1) — `tokens-joyful.md`.
- `--radius: 0.5rem` daje dokładnie skalę Amie przez istniejące `--radius-sm/md/lg/xl` (`global.css:76-79`): 4/6/8/12 px.
- `lucide-react` jest w zależnościach (`package.json:32`); ikony: `CalendarDays`, `Check`, `CircleAlert` (w lucide 1.x nie `AlertCircle`).
- Smoke (`scripts/smoke.mjs`) liczy karty po `<li data-testid="today-item">` z `data-item-id`/`data-status` w znaczniku otwierającym i tytule raz w karcie (`smoke.mjs:111, 120, 328-331`); job smoke działa na buildzie produkcyjnym (`ci.yml:50-55`), krok `"signin page renders"` (200) jest w `smoke.mjs:374`.
- Middleware chroni tylko `/`, `/dzisiaj`, `/historia`, `/zgoda` (`src/middleware.ts:6`); `trailingSlash` nieustawione.
- `@custom-variant dark (&:is(.dark *))` (`global.css:4`): klasa `.dark` musi być na `<html>`.

## What We're NOT Doing

- Funkcji kalendarza Amie i żadnej nowej funkcjonalności; zmian backendu, API, danych i logiki biznesowej.
- Kategorii zadań i kolorów przypisywanych przez użytkownika; kolory kart wynikają tylko ze stanów (wariant A) albo są dekoracją (logo, falka).
- Ręcznego przełącznika Light/Dark/System (backlog; PR B wprowadza motyw według ustawień telefonu).
- Fontu Caveat ani innych krojów (odręczny akcent to SVG); Google Fonts.
- Komponentu shadcn `Checkbox` (natywne pole z `appearance-none`), Playwrighta w CI.
- Rose (`destructive`) dla terminów, zaległości i błędów — tylko dekoracja i „Usuń wszystkie dane” (reguła 2).
- Odroczonych D1–D4 z `research.md` (D1 — stan pusty z terminami — w S-05).

## Implementation Approach

Kolejność z `/10x-ui`: wartości tokenów → jeden widok → stany → (tu dodatkowo) migracja pozostałych widoków → zabezpieczenie. Dwa PR-y: **PR A = fazy 1–2** (przegląd w porcjach, merge autora w piątek koło południa, test na telefonie), **potem S-05** (FR-012 ma pierwszeństwo), **PR B = fazy 3–5** na nowej gałęzi od `main`. Jeśli czasu zabraknie, PR B przechodzi na po certyfikacji, a aplikacja zostaje spójna w ciemnym motywie. Każda faza to jeden commit; po każdej fazie wizualnej zrzuty (390 i 1280 px) i skan literałów.

## Critical Implementation Details

- **Przezroczystości a kontrast**: fokus i tekst bez przezroczystości; przezroczystość tylko na powierzchniach dekoracyjnych. Każdą nową kombinację z `/NN` liczymy na rzeczywistym tle (`preview-amie/contrast.mjs` + `mix`).
- **Motyw bez mrugnięcia (faza 4)**: klasa `.dark` musi być ustawiona przed pierwszym malowaniem — inline `<script>` w `<head>` `Layout.astro` (`is:inline`) czytający `matchMedia('(prefers-color-scheme: dark)')` i nasłuchujący zmiany; bez `localStorage`. Do fazy 4 `class="dark"` jest statyczne.
- **Natywne pole wyboru w stylu pigułki**: `appearance-none` + klasy `checked:` na `<input type="checkbox">` zachowuje semantykę, klawiaturę i `aria-labelledby`; ptaszek jako ikona `Check` (`aria-hidden`) nałożona przez `peer-checked:`.

## Faza 1: Tokeny, font i kształt

### Overview

Paleta Joyful trafia do tokenów, Inter do aplikacji, ciemny motyw włącza się na stałe, tło wszystkich stron pochodzi z tokenów, a przycisk dostaje kształt pigułki i cel dotyku 44 px.

### Changes Required:

#### 1. Źródło tokenów

**File**: `src/styles/global.css`

**Intent**: Wartości z `tokens-joyful.md` w `:root` (jasny) i `.dark` (ciemny), nowe tokeny pasteli i semantyczne, font, promień, bez gradientu, globalny fokus w pełnym kolorze.

**Contract**: jasne wartości w `:root, .light { … }` (selektor `.light` pozwala na jasną wyspę wewnątrz `html.dark`, np. w kitchen-sinku), ciemne w `.dark { … }`; wariant `@custom-variant dark (&:where(.dark, .dark *):not(:where(.light, .light *)));` zamiast `(&:is(.dark *))` (`global.css:4`), żeby `dark:` nie działał w jasnej wyspie (jeden poziom zagnieżdżenia; `.dark` w `.light` niewspierane); wyspa sama ustawia `bg-background text-foreground`. Istniejące nazwy zachowane (w tym `chart-*`, `sidebar-*`: `sidebar` = `card`, `sidebar-primary` = `primary` itd.), wartości `oklch(...)` z hexem w komentarzu i linią źródła nad blokiem (`/* TRZY Joyful: context/changes/today-ui-contract/tokens-joyful.md */`), `color-scheme: light` / `dark`, `--radius: 0.5rem`; nowe w obu blokach: `--link`, `--success`, `--warning`, `--ai`, `--info`, `--destructive-foreground`, `--{sky,mint,lavender,peach,rose}-surface`, `--{…}-ink`, dekoracyjne kropki logo `--brand-rose` (`#FF84C3`), `--brand-lavender` (`#C695FF`), `--brand-mint` (`#67DF90`) — te same w obu motywach, bez progu kontrastu, i `--color-*` dla nich w `@theme inline`; w `@theme inline` `--font-sans: "Inter Variable", ui-sans-serif, system-ui, sans-serif`. Usunięte `@utility bg-cosmic`. `@layer base`: `outline-ring` (bez `/50`), `body` `font-sans antialiased`, nagłówki `tracking-tight`. Przeliczenie: `preview-amie/mkcss.mjs`.

#### 2. Font

**Files**: `package.json`, `src/layouts/Layout.astro`

**Intent**: Inter serwowany z naszego Workera, bez zewnętrznych hostów.

**Contract**: zależność `@fontsource-variable/inter` w dokładnej wersji (lekcja nr 3; 5.3.0, OFL-1.1); import w frontmatterze `Layout.astro`.

#### 3. Motyw na stałe

**File**: `src/layouts/Layout.astro`

**Intent**: Ciemny motyw dla całej aplikacji do czasu fazy 4.

**Contract**: `<html lang="pl" class="dark">` z komentarzem, że faza 4 zastąpi to motywem według ustawień telefonu.

#### 4. Tło stron z layoutu

**Files**: `src/pages/dzisiaj.astro:33`, `historia.astro:43`, `zgoda.astro:39`, `index.astro:28`, `auth/signin.astro:11`, `auth/check-email.astro:6`, `auth/confirm.astro:22`

**Intent**: Usunąć `bg-cosmic` i `text-white` z kontenera strony; tło i tekst z `body`.

**Contract**: tylko klasy kontenera strony; układ bez zmian.

#### 5. Przycisk pigułka 44 px

**File**: `src/components/ui/button.tsx`

**Intent**: Domyślny przycisk Trzy: pigułka, cel dotyku 44 px, fokus w pełnym kolorze.

**Contract**: baza `rounded-full` (zamiast `rounded-md`); `size.default` `min-h-11 px-5 py-2`, `sm`/`lg` ≥ `min-h-11`, `icon` `size-11`; `focus-visible:ring-ring` (bez `/50`); komentarz nad `buttonVariants`: odstępstwa od upstream shadcn = standard Trzy (pigułka, 44 px). `SubmitButton.tsx` działa bez zmian w tej fazie.

### Success Criteria:

#### Automated Verification:

- `npm run lint`, `npx astro check`, `npm test` i `npm run build` przechodzą; w `dist` są pliki `inter-*.woff2` (font serwowany z naszego Workera)
- `bg-cosmic` nie występuje w `src/` (grep zwraca 0)
- Raport kontrastu (`preview-amie/contrast.mjs`) bez FAIL w obu motywach dla wartości wpisanych do `global.css`
- Zrzuty 3 stron publicznych z `npm run dev` (ciemny): ciepłe grafitowe tło, czytelny tekst, font Inter, brak białych pasów

#### Manual Verification:

- Autor akceptuje zrzuty stron publicznych
- Po merge'u PR A na telefonie: `/`, `/historia`, `/zgoda` mają płaskie tło i czytelny tekst; kontrolki w ciemnym schemacie

**Implementation Note**: Po fazie 1 zatrzymaj się na akceptację zrzutów (1.5). Krok 1.6 po merge'u PR A — nie blokuje fazy 2.

---

## Faza 2: Koncepcja A · Agenda na ekranach Logowanie, Nowy zrzut i Dzisiaj

> **Zmiana 4.12 (decyzja autora, design-first):** faza przepisana pod prototyp „A · Agenda” (`prototypes/README.md`, `prototypes/screens/sheet-A.png`, źródło `prototypes/src/concepts.py` funkcje `a_*`). Logowanie i ekran zrzutu przeniesione tu z fazy 4. Prototyp jest wzorem kompozycji; implementacja odwzorowuje go tokenami i komponentami repo.

### Overview

Trzy główne ekrany dostają kompozycję A: nagłówek z logo i wylogowaniem, dolny pływający pasek nawigacji z ikonami, typografia z etykietą-datą i odręczną falką, bloki agendy z kolorową krawędzią, pastelowe powierzchnie ze stanów i ilustracja trzech bloków na logowaniu.

### Changes Required:

#### 1. Wspólne elementy marki

**Files**: `src/components/brand/Wordmark.astro`, `src/components/brand/Squiggle.astro`, `src/components/brand/BlocksIllustration.astro` (nowe)

**Intent**: Logo „Trzy” z trzema kropkami, odręczna falka i ilustracja trzech bloków jako komponenty, żeby ekrany ich nie kopiowały.

**Contract**: SVG inline z `aria-hidden`, kolory wyłącznie przez klasy tokenów (`fill-sky-surface`, `stroke-*-ink`, `bg-brand-*`); bez literałów.

#### 2. Nawigacja

**File**: `src/components/Topbar.astro`

**Intent**: U góry logo + przycisk „Wyloguj” (ikona, `aria-label`), na dole pływający pasek-pigułka z trzema zakładkami z ikonami (Zrzut, Dzisiaj, Historia); bieżąca zakładka `bg-primary text-primary-foreground` + `aria-current="page"`.

**Contract**: `<nav aria-label="Główna nawigacja">` `fixed inset-x-4 bottom-4 … rounded-full bg-popover border shadow-lg`, zakładki `min-h-12`, ikony lucide (`PencilLine`/`Sun`/`History` jako inline SVG lub `lucide` w Astro); reguła bieżącej strony z F5 (obcięty „/”, „/” dokładnie). Formularz wylogowania i czyszczenie szkiców (skrypt) bez zmian. Strony z paskiem mają dolny odstęp (`pb-32`), żeby treść nie chowała się pod paskiem.

#### 3. Logowanie

**Files**: `src/pages/auth/signin.astro`, `check-email.astro`, `confirm.astro`, `src/components/auth/SignInForm.tsx`, `FormField.tsx`, `SubmitButton.tsx`, `ServerError.tsx`

**Intent**: Pierwszy kontakt z osobowością produktu: pastelowa sekcja `bg-sky-surface rounded-b-4xl` z logo i `BlocksIllustration`, pod nią hasło „Masz dziś trzy rzeczy. / Reszta może poczekać.” z falką, formularz z polem-pigułką z ikoną koperty i przyciskiem-pigułką z ikoną wysyłki; `check-email` i `confirm` w tej samej kompozycji.

**Contract**: teksty, nazwy pól, akcje formularzy, `POST`, `noindex`/`no-referrer` bez zmian; `SubmitButton` bez nadpisań koloru (domyślny `Button`), stan „wysyłam” zachowany; błędy `text-warning` + `CircleAlert`; komunikat „Twoje dane zostały usunięte.” zachowany.

#### 4. Nowy zrzut

**Files**: `src/pages/index.astro`, `src/components/dump/DumpFlow.tsx`, `src/components/dump/ManualPick.tsx`

**Intent**: Etykieta „Nowy zrzut” + nagłówek „Co masz teraz w głowie?” z falką; pole tekstu jako duży blok `bg-card rounded-2xl`, po uporządkowaniu zwinięty blok `bg-muted` z „Popraw tekst”; propozycja w `bg-lavender-surface rounded-3xl` z etykietą „Propozycja” (ikona iskier) i blokami 1–2–3 z lawendową krawędzią; „Później” jako zwijany wiersz; główna akcja („Uporządkuj” / „Biorę to” / „Zgadzam się i porządkuj”) jako pigułka przyklejona nad paskiem nawigacji; „Co wysyłamy do AI” z ikoną info.

**Contract**: logika `dump-view.ts` (jedna główna akcja naraz), stany (zgoda, sortowanie, błąd, tryb bez AI/`ManualPick`, szkic), `data-*`, `aria-*`, fokus na nagłówku wyniku i wszystkie teksty bez zmian; tylko warstwa prezentacji.

#### 5. Dzisiaj

**Files**: `src/pages/dzisiaj.astro`, `src/components/today/TodayList.tsx`

**Intent**: Etykieta z datą dnia (Europe/Warsaw), nagłówek „Twoje trzy na dziś” z falką; pozycje jako oś 1–2–3 z blokami (krawędź `sky-ink`, zrobione `mint-surface` + krawędź `mint-ink`, termin `peach-surface` + `peach-ink`), okrągłe pole wyboru po prawej; sekcja „Z terminem na dziś” z ikoną kalendarza; pasek „Zrobione · Cofnij” jako pigułka nad nawigacją; stan pusty jako blok `sky-surface` z pigułką „Nowy zrzut”.

**Contract**: jak dotąd (F4 z przeglądu: natywne pole `appearance-none` z `peer`, `relative`/`absolute`, `peer-disabled:`; ograniczenia smoke: `<li data-testid data-item-id data-status>`, tytuł raz w karcie, bez zagnieżdżonego `<li>`); data z `dayKey`/`Intl` w Europe/Warsaw; logika `today-undo.ts` bez zmian.

### Success Criteria:

#### Automated Verification:

- Skan literałów (regex z warunkiem `(?![-\w])`) na plikach fazy 2 zwraca 0
- `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą
- Zrzuty Logowania, Nowego zrzutu (atrapa) i Dzisiaj (atrapa) w obu motywach (`.light`/`.dark`) zgodne z `prototypes/screens/sheet-A.png` (różnice opisane)
- Pomiar kontrastu wyrenderowanych stron (`prototypes/src/shoot.cjs` AUDIT) bez FAIL, teksty ≥ 7:1 w obu motywach

#### Manual Verification:

- Autor ocenia zrzuty obok prototypu A
- Po merge'u PR A na telefonie: logowanie magic linkiem, zrzut → „Uporządkuj” → „Biorę to” → Dzisiaj, odhaczenie i „Cofnij” działają jak wcześniej; dolny pasek nie zasłania treści

**Implementation Note**: Po fazie 2 pauza na ocenę zrzutów (2.5); 2.6 po merge'u PR A.

---

## Faza 3: Historia, zgoda i motyw według ustawień telefonu

### Overview

Pozostałe strony za logowaniem przechodzą na tokeny w języku A, a aplikacja pokazuje jasny albo ciemny motyw zgodnie z `prefers-color-scheme` (decyzja autora 4.12: jasny już w PR A).

### Changes Required:

#### 1. Historia i zgoda

**Files**: `src/pages/historia.astro`, `src/components/history/DumpHistory.tsx`, `src/pages/zgoda.astro`, `src/components/consent/ConsentSettings.tsx`, `src/components/consent/DeleteAllData.tsx`, `src/components/Banner.astro`

**Intent**: Etykieta + nagłówek z falką, karty zrzutów `bg-card rounded-2xl`, akcje jako `Button` (`outline`/`ghost`); potwierdzenie usuwania na `rose-surface` z przyciskiem `destructive` (rose tylko tu, reguła 2); `Banner` z klasami tokenów zamiast hex.

**Contract**: zachowane `data-dump-id`, `<time datetime>`, „edytowano”, `data-testid="consent-state"` i ich treść (smoke `smoke.mjs:172, 203, 245`), teksty i akcje bez zmian.

#### 2. Motyw według ustawień telefonu

**File**: `src/layouts/Layout.astro`

**Intent**: Jasny albo ciemny motyw zgodnie z `prefers-color-scheme`, bez mrugnięcia.

**Contract**: statyczne `class="dark"` zastąpione inline `<script is:inline>` jako pierwszy element `<head>` po `meta charset`/`viewport`, przed `<slot name="head" />` (`Layout.astro:20`) i arkuszami stylów. Skrypt ustawia `document.documentElement.classList.toggle("dark", matchMedia("(prefers-color-scheme: dark)").matches)` i nasłuchuje zmiany; `<meta name="color-scheme" content="light dark">`; bez `localStorage`. Komentarz: projekt nie ma CSP; jeśli dojdzie, skrypt wymaga nonce albo hasha.

### Success Criteria:

#### Automated Verification:

- Skan literałów na całym UI (bez `src/components/ui/`) zwraca 0 (było 103)
- `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą; smoke w CI zielony
- Zrzuty stron publicznych w obu motywach (emulacja `prefers-color-scheme`) bez mrugnięcia (klasa ustawiona przed pierwszym malowaniem)
- Pomiar kontrastu wyrenderowanych stron w obu motywach bez FAIL

#### Manual Verification:

- Po merge'u PR A na telefonie w trybie jasnym i ciemnym: wszystkie strony czytelne i spójne, bez mrugnięcia przy ładowaniu
- Autor (i Karolina) oceniają jasny motyw na telefonie

**Implementation Note**: Po fazie 3: PR A z opisem, przegląd w porcjach, merge robi autor; potem 2.6, 3.5, 3.6 na telefonie. Następnie S-05. Fazy 4–5 jako PR B na nowej gałęzi od `main`.

---

## Faza 4: Stany i kitchen-sink

### Overview

Każda kontrolka `/dzisiaj` ma komplet stanów z macierzy `/10x-ui`; strona deweloperska pokazuje je naraz w obu motywach.

### Changes Required:

#### 1. Stany w wyspie i na stronie

**Files**: `src/components/today/TodayList.tsx`, `src/pages/dzisiaj.astro`

**Intent**: Fokus na polu wyboru, czytelny stan „w trakcie”, błąd zapisu odróżnialny bez koloru, błąd wczytania z akcją.

**Contract**: pole wyboru `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`; pozycja w trakcie: `aria-busy="true"` na karcie i obrys `border-input` bez przygaszania tekstu (animacja wyłączona przy `motion-reduce`); błąd zapisu (`message === SAVE_ERROR`): ikona `CircleAlert` (`text-warning`, `aria-hidden`) przed tekstem w `text-foreground`, ten sam `role="status"`; błąd wczytania: karta `bg-peach-surface` z tekstem + link „Odśwież” (`buttonVariants({ variant: "outline" })`, `href="/dzisiaj"`). Bez czerwieni.

#### 2. Kitchen-sink

**File**: `src/pages/dev/dzisiaj-stany.astro` (nowy)

**Intent**: Macierz 7 stanów w obu motywach, tylko w trybie deweloperskim, bez Supabase.

**Contract**: na początku frontmattera `if (import.meta.env.PROD) return new Response(null, { status: 404 });` z komentarzem (pierwszy taki wzorzec w `src/pages`, działa przy `output: "server"`, `astro.config.mjs:11`); dwie kolumny (`<div class="dark bg-background text-foreground">` i `<div class="light bg-background text-foreground">`, kontrakt z fazy 1) z `TodayList` na atrapie danych i stanami: default, hover (opis), focus-visible (instrukcja „Tab”), disabled/pending, error (pasek z błędem), empty (karta sky), loading (N/A z powodem: SSR wyspy). Komentarz: kliknięcie woła prawdziwe `PATCH /api/items` (401/404), więc pokazany błąd zapisu jest zamierzonym stanem „error”.

#### 3. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Automatycznie potwierdzić, że strona deweloperska nie wycieka na build produkcyjny.

**Contract**: krok `["dev states page is hidden in production", () => request("/dev/dzisiaj-stany"), { status: 404 }]` zaraz po `"signin page renders"` (200, `smoke.mjs:374`) — strażnik w tym samym przebiegu (lekcja nr 7).

### Success Criteria:

#### Automated Verification:

- Smoke: w buildzie produkcyjnym `GET /dev/dzisiaj-stany` zwraca 404, po kroku-strażniku z 200
- Skan literałów na stronie kitchen-sink zwraca 0
- Raport kontrastu stanów (hover `bg-accent`, fokus `ring` na `card`/`mint-surface`/`peach-surface`, `text-warning` na `popover`) bez FAIL w obu motywach
- `npm run lint`, `npx astro check`, `npm test` przechodzą

#### Manual Verification:

- Autor przechodzi klawiaturą po `/dev/dzisiaj-stany` w obu motywach
- Zrzuty kitchen-sink (komputer + telefon) zaakceptowane
- W `npm run dev` `/dev/dzisiaj-stany` zwraca 200 i pokazuje macierz
- Po wdrożeniu `curl` na produkcyjne `/dev/dzisiaj-stany` → 404 (lekcja nr 4)

**Implementation Note**: Po fazie 3 zatrzymaj się na przejście klawiaturą (4.5–4.7). Krok 4.8 po merge'u PR B.

---

## Faza 5: Zabezpieczenie

### Overview

Kolejny agent nie wróci po cichu do literałów, a reguła mówi mu, gdzie są tokeny, komponenty i zasady kolorów.

### Changes Required:

#### 1. Kontrola literałów

**Files**: `scripts/lint-ui.mjs` (nowy), `package.json`, `.github/workflows/ci.yml`

**Intent**: Skan `/10x-ui` w CI na całym UI aplikacji.

**Contract**: skrypt Node bez zależności; regex ze skilla `/10x-ui` (hex, `rgb/hsl/oklch(`, wartości arbitralne `-[…px|rem]`, klasy palety Tailwinda dla `bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|divide|accent|decoration|placeholder`) z warunkiem `(?![-\w])` po nazwie koloru — inaczej `text-rose-ink`, `fill-rose-surface` (nasze tokeny pasteli) dają fałszywy alarm (znalezisko z prototypów 4.12); zakres: `src/pages`, `src/components`, `src/layouts` bez `src/components/ui/`; wyjście `plik:linia: trafienie`, kod 1 przy trafieniu; `npm run lint:ui`; krok w jobie `ci` po `npm run lint` (`ci.yml:20`).

#### 2. Reguła dla agentów

**File**: `AGENTS.md`

**Intent**: Blok UI w „Struktura i konwencje”.

**Contract**: tokeny Joyful w `src/styles/global.css` (źródło w archiwum zmiany), komponenty w `src/components/ui/` — sprawdź przed utworzeniem, brakujące przez `npx shadcn add <name>`; bez literalnych kolorów i wartości arbitralnych (`npm run lint:ui`); przyciski = pigułki 44 px (domyślny `Button`); kolory kart tylko ze stanów (zrobione mint, termin peach, pusto/kontynuacja sky, AI lavender) albo dekoracja; rose tylko dla usuwania (reguła 2); statusy rozpoznawalne bez koloru; przezroczystość nie na tekście ani fokusie; font Inter z `@fontsource-variable/inter`, bez Google Fonts; kitchen-sink `/dev/dzisiaj-stany`; motyw według ustawień telefonu.

#### 3. Backlog

**File**: `context/research/backlog.md` (sekcja „NOT NOW”, `backlog.md:308`)

**Intent**: Zapisać odłożone elementy.

**Contract**: ręczny przełącznik Light/Dark/System; D2–D4 z `research.md`.

### Success Criteria:

#### Automated Verification:

- `npm run lint:ui` przechodzi na czystym kodzie
- Dowód blokady: commit z celowym `text-blue-100` daje czerwony job `ci` na `lint:ui`, revert przywraca zielony (oba SHA w opisie PR B)
- `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą; CI zielone na PR B

#### Manual Verification:

- Autor potwierdza, że blok UI w `AGENTS.md` jest zrozumiały dla następnego agenta

**Implementation Note**: Po fazie 5: PR B z opisem, przegląd w porcjach, merge autora, test na telefonie (4.5, 4.6, 3.8), aktualizacja mapy projektu.

---

## Testing Strategy

### Unit Tests:

- Bez nowych testów logiki: zmiana nie dotyka `today-undo.ts`, `today-plan.ts`, `dump-view.ts` ani API; `npm test` przechodzi bez zmian.

### Integration Tests:

- Smoke (`npm run smoke` w CI) bez zmian w asercjach: karty, statusy, historia, zgoda i logowanie działają po zmianie klas; nowy krok 404 strony deweloperskiej (faza 3).
- `npm run lint:ui` jako test kontraktu wizualnego (statyczny).

### Manual Testing Steps:

1. `npm run dev` → `/dev/dzisiaj-stany`: oba motywy, Tab po kontrolkach.
2. Po PR A na telefonie: `/dzisiaj` — odhacz, „Cofnij”, nawigacja, logo, stan pusty.
3. Po PR B na telefonie w trybie jasnym i ciemnym: wszystkie strony, przeładowanie bez mrugnięcia, termin bez czerwieni.

## Performance Considerations

Domyślny import `@fontsource-variable/inter` ma 7 podzbiorów (ok. 218 KB w `dist`), ale przeglądarka pobiera tylko potrzebne według `unicode-range`: dla polskiego tekstu `latin` + `latin-ext` ≈ 133 KB przy pierwszym wejściu, potem z cache; `font-display: swap`. Inline skrypt motywu ma kilka linii.

## Migration Notes

Brak danych i migracji bazy. Wycofanie: revert commitów fazy (PR A albo PR B osobno).

## References

- Research: `context/changes/today-ui-contract/research.md` (zarzuty C1–C4, odroczone D1–D4)
- Wartości i użycie: `context/changes/today-ui-contract/tokens-joyful.md` (Amie); historia: `tokens-calm-focus.md`
- Prototyp i kontrast: `preview-amie/`, `screens/amie/`; wcześniejszy: `preview/`, `screens/compare-*.png`
- Przegląd poprzedniej wersji planu: `reviews/plan-review.md` (F1–F6 przeniesione do tej wersji)
- S-05: `context/changes/new-day-reset/change.md`

## Stan po wdrożeniu (2026-12-05, przy archiwizacji)

Plan jest zapisem decyzji sprzed wdrożenia. Rzeczywistość różni się w punktach poniżej (ustalenie F7 z `reviews/impl-review.md`); źródłem prawdy o kodzie jest `AGENTS.md` (blok UI).

| Plan mówi                                                                         | Jest                                                                                                                                                    |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR A = fazy 1–2 z ciemnym motywem na stałe, PR B = fazy 3–5                       | PR #43 = fazy 1–3 (z jasnym motywem), PR #47 = fazy 4–5                                                                                                 |
| Motyw według ustawień telefonu, bez `localStorage`; ręczny przełącznik w backlogu | PR #44/#45: dwa przyciski „Motyw jasny / ciemny”, domyślnie urządzenie, wybór w `localStorage` `trzy:theme`; w backlogu zostaje opcja „Jak w telefonie” |
| Zakładka „Zrzut”, etykieta i pigułka „Nowy zrzut”                                 | „Wpisz”, „Wpisz, co masz w głowie” (PR #45)                                                                                                             |
| `pb-32`, `bottom-4`, `bottom-24`, `scroll-pb-40`                                  | `pb-safe-32`, `bottom-safe-4`, `bottom-safe-24`, `scroll-pb-safe-40`, `top-safe-*` (PR #46, #50)                                                        |
| Karty 12 px (`rounded-xl`)                                                        | karty `rounded-2xl` (16 px); faza 2 planu już to dopuszczała                                                                                            |
| Rose tylko dla „Usuń wszystkie dane”                                              | rose jako dekoracja (falka, logo) i przy każdym usuwaniu (AGENTS.md po F8)                                                                              |
| `disabled:opacity-50` z shadcn                                                    | stany nieaktywne na tokenach (PR #50, F5)                                                                                                               |
| —                                                                                 | „Przejdź do treści”, fokus w historii i zgodzie, formularz z `aria-invalid` (PR #50)                                                                    |

Numery linii w „Current State Analysis” są historyczne. W `plan-brief.md` fazy 3 i 4 są zamienione względem planu; obowiązuje plan. `tokens-joyful.md` ma status „propozycja” i opis nawigacji sprzed wdrożenia; wartości tokenów są aktualne (90/90 zgodne z `global.css`).

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Tokeny, font i kształt

#### Automated

- [x] 1.1 `npm run lint`, `npx astro check`, `npm test` i `npm run build` przechodzą; w `dist` są pliki `inter-*.woff2` — 274e357
- [x] 1.2 `bg-cosmic` nie występuje w `src/` (grep zwraca 0) — 274e357
- [x] 1.3 Raport kontrastu bez FAIL w obu motywach dla wartości wpisanych do `global.css` — 274e357
- [x] 1.4 Zrzuty 3 stron publicznych z `npm run dev`: ciepłe grafitowe tło, czytelny tekst, Inter, brak białych pasów — 274e357

#### Manual

- [x] 1.5 Autor akceptuje zrzuty stron publicznych — 274e357
- [ ] 1.6 Po merge'u PR A na telefonie: `/`, `/historia`, `/zgoda` mają płaskie tło i czytelny tekst; kontrolki w ciemnym schemacie

### Phase 2: Koncepcja A · Agenda na ekranach Logowanie, Nowy zrzut i Dzisiaj

#### Automated

- [x] 2.1 Skan literałów na plikach fazy 2 zwraca 0 — 9121f3f
- [x] 2.2 `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą — 9121f3f
- [x] 2.3 Zrzuty trzech ekranów w obu motywach zgodne z prototypem A — 9121f3f
- [x] 2.4 Pomiar kontrastu wyrenderowanych stron bez FAIL, teksty ≥ 7:1 w obu motywach — 9121f3f

#### Manual

- [ ] 2.5 Autor ocenia zrzuty obok prototypu A
- [ ] 2.6 Po merge'u PR A na telefonie: logowanie, zrzut → plan → Dzisiaj, odhaczenie i „Cofnij” działają; pasek nie zasłania treści

### Phase 3: Historia, zgoda i motyw według ustawień telefonu

#### Automated

- [x] 3.1 Skan literałów na całym UI zwraca 0 (było 103) — 3f716e6
- [x] 3.2 `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą; smoke w CI zielony — f4efef4
- [x] 3.3 Zrzuty stron publicznych w obu motywach bez mrugnięcia — 3f716e6
- [x] 3.4 Pomiar kontrastu wyrenderowanych stron w obu motywach bez FAIL — 3f716e6

#### Manual

- [ ] 3.5 Po merge'u PR A na telefonie w trybie jasnym i ciemnym: wszystkie strony czytelne, spójne, bez mrugnięcia
- [ ] 3.6 Autor (i Karolina) oceniają jasny motyw na telefonie

### Phase 4: Stany i kitchen-sink

#### Automated

- [x] 4.1 Smoke: w buildzie produkcyjnym `GET /dev/dzisiaj-stany` zwraca 404, po kroku-strażniku z 200 — b0f709e
- [x] 4.2 Skan literałów na stronie kitchen-sink zwraca 0 — b0f709e
- [x] 4.3 Raport kontrastu stanów bez FAIL w obu motywach — b0f709e
- [x] 4.4 `npm run lint`, `npx astro check`, `npm test` przechodzą — b0f709e

#### Manual

- [ ] 4.5 Autor przechodzi klawiaturą po `/dev/dzisiaj-stany` w obu motywach
- [ ] 4.6 Zrzuty kitchen-sink (komputer + telefon) zaakceptowane
- [ ] 4.7 W `npm run dev` `/dev/dzisiaj-stany` zwraca 200 i pokazuje macierz
- [x] 4.8 Po wdrożeniu `curl` na produkcyjne `/dev/dzisiaj-stany` → 404 — 24ceca2 (curl na produkcję: /dev/dzisiaj-stany 404, strażnik /auth/signin 200; 4.12 i 5.12)

### Phase 5: Zabezpieczenie

#### Automated

- [x] 5.1 `npm run lint:ui` przechodzi na czystym kodzie — 2c90366
- [x] 5.2 Dowód blokady: celowy literał daje czerwony `ci` na `lint:ui`, revert przywraca zielony — b508732 (czerwony lint:ui), 557f58c (zielony po revercie)
- [x] 5.3 `npm run lint`, `npx astro check`, `npm test`, `npm run build` przechodzą; CI zielone na PR B — 557f58c

#### Manual

- [ ] 5.4 Autor potwierdza, że blok UI w `AGENTS.md` jest zrozumiały dla następnego agenta
