# Kontrakt UI Calm Focus dla widoku Dzisiaj — Plan Brief

> Full plan: `context/changes/today-ui-contract/plan.md`
> Research: `context/changes/today-ui-contract/research.md`

## What & Why

Widok `/dzisiaj` przechodzi na kontrakt systemu projektowego: tokeny w jednym źródle z wartościami „TRZY / Calm Focus — Colorful Neutral” (kierunek autora inspirowany Sunsamą) i komponenty z repo. Dziś każdy ekran ma kolory wpisane na sztywno, więc karta S-05 „Z wczoraj możesz kontynuować” skopiowałaby kolejne literały. Zmiana jest ćwiczeniem lekcji m2l5 (`/10x-ui`) przed S-05.

## Starting Point

Tokeny shadcn istnieją w `src/styles/global.css`, ale żaden widok ich nie czyta (0 plików). Ciemny wygląd daje gradient `bg-cosmic` doklejany na 7 stronach, `<html>` nie ma klasy motywu, `Button` ma 36 px przy standardzie 44 px, a na `/dzisiaj` jest 14 linii literałów kolorów.

## Desired End State

`/dzisiaj` używa tylko ról z tokenów i wspólnego przycisku, w spokojnym grafitowym motywie bez gradientu (jasny gotowy w tokenach, włączany później przełącznikiem). Statusy są czytelne bez koloru (przekreślenie, ikona kalendarza, ikona ostrzeżenia), fokus jest widoczny na każdej kontrolce, a CI czerwienieje, gdy ktoś wpisze kolor na sztywno w oczyszczony plik.

## Key Decisions Made

| Decyzja          | Wybór                                                                         | Dlaczego                                                                   | Źródło              |
| ---------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------- |
| Wzorzec wyglądu  | Calm Focus (wartości autora, inspiracja Sunsama), hex → `oklch`               | spokojnie, neutralnie, kolor tylko funkcjonalnie; odejście od „AI landing” | Plan (autor)        |
| Motywy           | oba w tokenach, `<html class="dark">` na stałe; przełącznik po migracji stron | jasny `/dzisiaj` obok kosmicznych stron byłby niespójny                    | Plan                |
| Tło 7 stron      | z tokenów w `body`, bez `bg-cosmic`                                           | jedno płaskie tło bez gradientu, zamyka C3                                 | Plan                |
| Twardy termin    | neutralny chip + ikona kalendarza; rose tylko dla usuwania                    | reguła 2 (bez czerwieni, bez winy)                                         | Plan                |
| Przycisk         | domyślny `Button` 44 px                                                       | cel dotyku nie zależy od pamięci agenta                                    | Plan                |
| Pole wyboru      | natywne z tokenami (`accent-success`)                                         | bez nowej zależności, natywna dostępność                                   | Plan                |
| Błąd             | ikona amber w pasku; „Odśwież” przy błędzie wczytania                         | rozpoznawalny bez koloru, bez czerwieni, z akcją                           | Plan                |
| Bramka wizualna  | `/dev/dzisiaj-stany` (404 na produkcji) + zrzuty w sesji                      | stany widoczne lokalnie bez Supabase                                       | Plan                |
| Kontrola         | `npm run lint:ui` w CI + blok UI w `AGENTS.md`                                | nieudana kontrola lepsza niż zapomniana reguła                             | Plan                |
| Zrobiona pozycja | przekreślenie bez `opacity`                                                   | prototyp: `opacity-60` daje 2,98:1 (FAIL)                                  | Research / prototyp |
| Fokus            | pełny kolor `ring`, bez `/50`                                                 | prototyp: `ring/50` w jasnym 2,48:1 (FAIL)                                 | Research / prototyp |
| Promień          | bez zmian                                                                     | `rounded-*` już czyta `--radius`                                           | Research            |

## Scope

**In scope:** tokeny i motyw (`global.css`, `Layout.astro`), kontener 7 stron, `button.tsx`, widok `/dzisiaj` (strona, `TodayList.tsx`, `Topbar.astro`), strona kitchen-sink, `scripts/lint-ui.mjs` + CI, blok UI w `AGENTS.md`, wpisy w backlogu.

**Out of scope:** przełącznik Light/Dark/System, migracja literałów innych stron, shadcn `Checkbox`, Playwright w CI, logika biznesowa i API, kategorie zadań, D1–D4 z research.

## Architecture / Approach

Kolejność z `/10x-ui`: wartości tokenów → jeden widok → stany → zabezpieczenie. Analogia ETL: najpierw ładujemy słownik (tokeny), potem przepinamy raporty (widok) na klucze słownika; zmiana wyglądu to później zmiana wartości w słowniku, nie w raportach.

## Phases at a Glance

| Faza                          | Co daje                                                                      | Główne ryzyko                                                          |
| ----------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1. Tokeny i motyw             | Calm Focus w tokenach, `.dark` na stałe, płaskie tło 7 stron, `Button` 44 px | zmiana globalna: strony za logowaniem sprawdzalne dopiero na produkcji |
| 2. Widok /dzisiaj na tokenach | 0 literałów, `Button`, `aria-current`, statusy bez koloru                    | regresja odhaczania (atrybuty `data-*` muszą zostać)                   |
| 3. Stany i kitchen-sink       | macierz 7 stanów, fokus, błąd z ikoną, „Odśwież”                             | strona dev nie może wyciec na produkcję (404)                          |
| 4. Zabezpieczenie             | `lint:ui` w CI, reguła w `AGENTS.md`, backlog                                | fałszywe alarmy regexu                                                 |

**Prerequisites:** `npm ci`; zatwierdzone wartości tokenów (`tokens-calm-focus.md`); Playwright w sesji agenta do zrzutów.
**Estimated effort:** ok. pół dnia w jednej sesji, 4 commity, jeden PR.

## Open Risks & Assumptions

- Piątek 4.12 był zarezerwowany na S-05; plan S-05 stoi na pytaniu 1/7. Oba wycinki do soboty 5.12 to ciasny termin.
- Strony za logowaniem (`/`, `/historia`, `/zgoda`) zobaczymy w nowym tle dopiero na produkcji po merge'u.
- Wygląd natywnego pola wyboru zależy od przeglądarki (sprawdzone w Chromium).

## Success Criteria (Summary)

- Na telefonie `/dzisiaj` wygląda jak zrzut z prototypu, odhaczanie i „Cofnij” działają jak wcześniej, „Dzisiaj” w pasku jest oznaczone.
- Każdy status da się rozpoznać bez koloru, fokus jest widoczny, a raport kontrastu rzeczywistych kombinacji nie ma FAIL.
- Celowy literał w oczyszczonym pliku daje czerwone CI.
