# Wartości tokenów: TRZY / Joyful Productivity — Playful Minimalism

**Status: propozycja do zatwierdzenia (2026-12-03, ok. 23:00).** Zastępuje kierunek „Calm Focus” (`tokens-calm-focus.md`, historia decyzji). Decyzja autora: Amie jako główna i nadrzędna referencja.

## Źródła (pobrane 3.12 przez środowisko „Trzy”)

- Design system Amie dla shadcn: https://www.shadcn.io/design/amie — primary `#11a8ff`, primary-soft `#cfeeff`, primary-deep `#2c76a0`, accent-pink `#f6a6a6`, event-mint `#ccf4da`, event-purple `#a050ff`, highlight-yellow `#ffd700`; Inter 12–56 px, 400–700; radii 4/6/8/12/32 px + pill; spacing 4 px.
- CSS amie.so (`/_next/static/css/a69a22c72e83fd95.css`): skale 100–900 `blue`, `green`, `pink`, `purple`, `orange`, `yellow`, `red`, `gray` (np. blue-100 `#cfeeff`, green-100 `#ccf4da`, pink-100 `#ffd6eb`, purple-100 `#ecdcff`, orange-100 `#ffe1cc`), tło ciemne `gray-950 #0f0f0f`; fonty Inter, Caveat (odręczny), Averia Serif Libre.
- amie.so, mobileappdesign.io, uiland.design: galerie zrzutów (obrazy na `images.uiland.design` — host zablokowany, nie oglądane); nicelydone.club: 403.
- **To nie są tokeny Amie 1:1**: powierzchnie ocieplone (Amie ma czysto szare), akcent i atramenty przyciemnione pod WCAG — biały tekst na `#11a8ff` u Amie ma ok. 2,5:1.

## Paleta TRZY (hex; w `global.css` jako `oklch` z hexem w komentarzu, `--radius: 0.5rem`)

| Token                  | Light   | Dark    |
| ---------------------- | ------- | ------- |
| background             | #FAF8F5 | #141210 |
| foreground             | #1C1A17 | #F6F3EE |
| card                   | #FFFFFF | #1F1C19 |
| card-foreground        | #1C1A17 | #F6F3EE |
| popover                | #FFFFFF | #24211D |
| popover-foreground     | #1C1A17 | #F6F3EE |
| muted                  | #F1EEE9 | #2B2723 |
| muted-foreground       | #4A453F | #CEC7BD |
| secondary              | #F1EEE9 | #2B2723 |
| secondary-foreground   | #1C1A17 | #F6F3EE |
| primary                | #11A8FF | #5CC4FF |
| primary-foreground     | #021522 | #062033 |
| accent                 | #E3F4FF | #1E3442 |
| accent-foreground      | #1C1A17 | #F6F3EE |
| border                 | #E4DFD8 | #3B3631 |
| input                  | #857E74 | #9C948A |
| ring                   | #175A82 | #7FD1FF |
| link                   | #175A82 | #7FD1FF |
| success                | #175C31 | #8FE3AE |
| warning                | #7A400F | #FFC08A |
| destructive            | #932A42 | #FF9DB5 |
| destructive-foreground | #FFFFFF | #3A1019 |
| ai                     | #6B4596 | #CDB2FF |
| info                   | #175A82 | #7FD1FF |
| sky-surface            | #DDF2FF | #173244 |
| sky-ink                | #0E4E73 | #B5E5FF |
| mint-surface           | #D9F6E3 | #173A26 |
| mint-ink               | #145429 | #B4F0C9 |
| lavender-surface       | #EEE3FF | #2E2442 |
| lavender-ink           | #5A3A85 | #DCCBFF |
| peach-surface          | #FFE6D5 | #3D2A1C |
| peach-ink              | #6E380D | #FFD4B3 |
| rose-surface           | #FFE0EC | #3E2030 |
| rose-ink               | #7A2650 | #FFC6DC |

Dekoracyjne kropki logo (te same w obu motywach, bez progu kontrastu): `brand-rose` `#FF84C3`, `brand-lavender` `#C695FF`, `brand-mint` `#67DF90` (pink-300, purple-300, green-300 z CSS amie.so).

**Decyzje autora 3.12:** wariant A (kolory ze stanów), PR A ciemny na stałe → PR B migracja 6 stron i motyw według telefonu, Inter przez `@fontsource-variable/inter`.

Kontrast: `preview-amie/contrast-report.txt` — wszystkie pary tekstowe ≥ 7:1 w obu motywach, fokus ≥ 4,79:1, obrys pola wyboru ≥ 3,26:1, 0 FAIL.

## Użycie w komponentach (propozycja)

| Komponent                               | Light / Dark                                                                                     | Uwagi                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| Tło strony                              | `bg-background` (ciepła biel / ciepły grafit)                                                    | bez gradientu                              |
| Logo „Trzy”                             | Inter 700 + trzy kropki rose · lavender · mint                                                   | dekoracja, bez progu kontrastu             |
| Nawigacja                               | segmenty pill w `bg-muted`, bieżąca: `bg-card` + `text-link` + `aria-current`                    | 44 px                                      |
| Nagłówek strony                         | Inter 700, ujemny rozstrzał, odręczna falka SVG w `rose-ink`                                     | dekoracja `aria-hidden`                    |
| Główna akcja                            | `Button` pill (`rounded-full`), `bg-primary` (jasny błękit) + `text-primary-foreground` (granat) | tekst ≥ 7:1                                |
| Akcja drugorzędna („Cofnij”)            | pill outline `border-input`                                                                      |                                            |
| Karta pozycji                           | `rounded-xl` (12 px), cień `shadow-sm`                                                           | kolor wg wariantu A/B                      |
| Zrobione                                | `mint-surface` + okrągły ptaszek `mint-ink` + przekreślenie                                      | status bez koloru: ptaszek + przekreślenie |
| Twardy termin                           | chip pill `peach-surface`/`peach-ink` + ikona kalendarza + „Termin:”                             | **nie rose** (reguła 2)                    |
| Sekcja „Z terminem na dziś” (wariant A) | karta `peach-surface`                                                                            | stan istniejący, nie kategoria             |
| Stan pusty / karta S-05                 | `sky-surface`, tytuł `sky-ink`, pill „Nowy zrzut”                                                |                                            |
| AI („Uporządkuj”, propozycja)           | `lavender`                                                                                       | po migracji ekranu zrzutu                  |
| Pasek akcji                             | pill `bg-popover` + cień                                                                         |                                            |
| Rose                                    | tylko dekoracja (kropka logo, falka) i „Usuń wszystkie dane”                                     | nigdy terminy ani błędy                    |

## Warianty kolorów kart (do wyboru)

- **A — kolory ze stanów:** aktywne karty neutralne (białe/grafitowe), zrobione mint, termin peach, pusto sky.
- **B — trzy kolory slotów:** trzy pozycje planu = sky, lavender, rose (dekoracja „trzy rzeczy, trzy kolory”), zrobione nadpisuje mint; sekcja terminów neutralna.

Zrzuty: `screens/amie/compare-variants-mobile.png`, `compare-amie-mobile.png`, `compare-empty-mobile.png`, `compare-amie-desktop.png`.
