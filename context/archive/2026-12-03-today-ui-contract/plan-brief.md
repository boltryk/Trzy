# Kontrakt UI TRZY · Joyful Productivity — Plan Brief

> Full plan: `context/changes/today-ui-contract/plan.md`
> Research: `context/changes/today-ui-contract/research.md`

## What & Why

Trzy dostaje własny, rozpoznawalny język wizualny inspirowany Amie („Joyful Productivity / Playful Minimalism”): ciepłe neutralne powierzchnie, pastele ze stanów, jasny błękit jako akcent, pigułki, Inter, logo z trzema kropkami — w równorzędnym jasnym i ciemnym motywie. Dziś każdy ekran ma kolory wpisane na sztywno, więc karta S-05 skopiowałaby kolejne literały. Ćwiczenie lekcji m2l5 (`/10x-ui`).

## Starting Point

Tokeny shadcn istnieją w `src/styles/global.css`, ale żaden widok ich nie czyta. Ciemny wygląd daje gradient `bg-cosmic` doklejany na 7 stronach, `<html>` nie ma klasy motywu, `Button` ma 36 px i ostre rogi, krój jest systemowy, a w UI jest 103 linie literałów kolorów w 18 plikach.

## Desired End State

Najpierw (PR A) `/dzisiaj` na telefonie w ciemnym motywie Joyful: logo „Trzy” z kropkami, nawigacja z pigułek, karty — zrobione mint, termin peach z ikoną, pusto sky — i pigułki 44 px. Po S-05 (PR B) cała aplikacja na tokenach, motyw jasny albo ciemny według ustawień telefonu, stany widoczne na `/dev/dzisiaj-stany`, a CI czerwienieje przy kolorze wpisanym na sztywno.

## Key Decisions Made

| Decyzja            | Wybór                                                                               | Dlaczego                                                                                       | Źródło                      |
| ------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------- |
| Referencja         | Amie (zastępuje Calm Focus/Sunsamę)                                                 | radosny minimalizm, pastele, pigułki                                                           | Plan (autor)                |
| Wartości           | paleta z CSS amie.so i design systemu shadcn.io, ocieplona i dostrojona             | Amie: biały tekst na `#11a8ff` = 2,5:1; TRZY: granat na błękicie 7,8:1, wszystkie teksty ≥ 7:1 | Plan / prototyp             |
| Kolory kart        | wariant A — ze stanów (zrobione mint, termin peach, pusto sky, AI lavender)         | kolor zawsze coś znaczy, spokój dla osób z ADHD                                                | Plan                        |
| Rose               | tylko dekoracja i „Usuń wszystkie dane”                                             | reguła 2 (bez czerwieni i winy)                                                                | Plan                        |
| Motyw              | PR A ciemny na stałe; PR B migracja 6 stron + motyw według telefonu                 | jasny wymaga przepisania literałów innych stron                                                | Plan                        |
| Przełącznik ręczny | backlog                                                                             | zakres przed certyfikacją                                                                      | Plan                        |
| Font               | Inter przez `@fontsource-variable/inter` (OFL)                                      | bez Google Fonts (RODO), ten sam krój wszędzie                                                 | Plan                        |
| Kształt            | `--radius: 0.5rem` (4/6/8/12 px), przyciski i nawigacja pigułki 44 px               | skala Amie + cel dotyku Trzy                                                                   | Plan                        |
| Pole wyboru        | natywne, okrągłe przez `appearance-none`                                            | bez nowej zależności, natywna dostępność                                                       | Plan                        |
| Zrobiona pozycja   | przekreślenie + ptaszek, bez `opacity`                                              | `opacity-60` dawało 2,98:1                                                                     | Prototyp                    |
| Fokus              | pełny kolor `ring`                                                                  | `ring/50` dawało 2,48:1                                                                        | Prototyp                    |
| Bramka i kontrola  | `/dev/dzisiaj-stany` (404 na produkcji, krok smoke ze strażnikiem) + `lint:ui` w CI | lekcje 4 i 7; nieudana kontrola lepsza niż zapomniana reguła                                   | Przegląd poprzedniego planu |

## Scope

**In scope:** tokeny, font, kształt, motyw; `/dzisiaj` (strona, wyspa, pasek); stany i kitchen-sink; migracja ekranu zrzutu, historii, zgody, logowania i wspólnych komponentów; motyw według ustawień telefonu; `lint:ui`, blok UI w `AGENTS.md`, backlog.

**Out of scope:** funkcje kalendarza Amie, kategorie zadań, ręczny przełącznik motywu, Caveat i Google Fonts, shadcn `Checkbox`, Playwright w CI, backend i logika, D1–D4.

## Architecture / Approach

Kolejność `/10x-ui`: tokeny → jeden widok → stany → migracja reszty → zabezpieczenie. Analogia ETL: najpierw słownik (tokeny), potem przepinanie raportów (widoki) na klucze słownika; zmiana wyglądu to później zmiana wartości w słowniku. Dwa PR-y: A (fazy 1–2) → S-05 → B (fazy 3–5).

## Phases at a Glance

| Faza                                   | Co daje                                                                    | Główne ryzyko                                              |
| -------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 1. Tokeny, font i kształt (PR A)       | paleta Joyful, Inter, `.dark` na stałe, płaskie tło 7 stron, pigułka 44 px | zmiana globalna; strony za logowaniem dopiero na produkcji |
| 2. /dzisiaj w języku Amie (PR A)       | logo, nawigacja-pigułki, karty A, stan pusty, pasek-pigułka                | regresja odhaczania (atrybuty `data-*`)                    |
| 3. Stany i kitchen-sink (PR B)         | macierz 7 stanów, fokus, błąd z ikoną, „Odśwież”                           | strona dev na produkcji (404 + smoke)                      |
| 4. Migracja stron i jasny motyw (PR B) | 103 → 0 literałów, motyw według telefonu                                   | ok. 16 plików; mrugnięcie motywu; smoke                    |
| 5. Zabezpieczenie (PR B)               | `lint:ui` w CI, reguła, backlog                                            | fałszywe alarmy regexu                                     |

**Prerequisites:** `npm ci`; zatwierdzone `tokens-joyful.md`; Playwright w sesji agenta do zrzutów; środowisko „Trzy” (hosty referencji).
**Estimated effort:** PR A ok. pół dnia; PR B ok. dnia (faza 4 największa).

## Open Risks & Assumptions

- Piątek 4.12: PR A + S-05 + PR B to więcej niż dzień pracy; PR B może przejść na po certyfikacji (aplikacja zostaje spójna w ciemnym motywie).
- Galerie zrzutów Amie (obrazy na `images.uiland.design`) nie zostały obejrzane — język wizualny wyprowadzony z design systemu i CSS amie.so.
- Wygląd natywnego okrągłego pola wyboru sprawdzony w Chromium; Safari na iPhonie do sprawdzenia po PR A.

## Success Criteria (Summary)

- Na telefonie `/dzisiaj` wygląda jak prototyp, odhaczanie i „Cofnij” działają jak wcześniej, ekran jest radosny, ale spokojny.
- Wszystkie teksty ≥ 7:1 w obu motywach, statusy rozpoznawalne bez koloru, fokus widoczny.
- Po PR B cała aplikacja w jednym języku wizualnym w obu motywach, a celowy literał daje czerwone CI.
