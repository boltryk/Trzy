# Jakość propozycji — Plan Brief

> Full plan: `context/changes/proposal-quality/plan.md`

## What & Why

Na produkcji (28.11) model zaproponował o 23:30 „spać” i „obiad”, pomijając „wstać”, a pierwsze kroki miały po dwie czynności albo alternatywę („Sprawdź rozkład autobusu lub kieruj samochód do mamy”). Dla osoby z trudnościami wykonawczymi pierwszy krok ma obniżać próg startu, a „Dzisiaj” ma odpowiadać realnej reszcie dnia — inaczej propozycja dokłada decyzji zamiast je zdejmować.

## Starting Point

Prompt ma jedno zdanie o pierwszym kroku i żadnych reguł pory dnia; model dostaje tylko datę. Walidator stawia pilne twarde terminy zawsze na początku „Dzisiaj”, więc nawet dobra kolejność modelu nie dociera na ekran.

## Desired End State

Model zna datę i godzinę w Warszawie, wie, że „Dzisiaj” to reszta dnia do snu, nie rozdziela spraw zależnych i pisze pierwszy krok jako jedno zdanie z jedną czynnością, w różnych formach („Aby zrobić obiad, otwórz lodówkę.”, „Jeśli chcesz…”, „Zacznij od…”, raz partnerskie „Zacznijmy od prostego: …”). Na ekranie pozycje stoją w kolejności dnia, a twarde terminy nadal mają pierwszeństwo przy wyborze 3 pozycji.

## Key Decisions Made

| Decision           | Choice                                                                                                                          | Why (1 sentence)                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Pora dnia (D1)     | Prompt z progami; po ok. 21:00 tylko krótkie sprawy i sen                                                                       | Mały model (Haiku) lepiej trzyma się konkretnych progów niż ogólnej zasady.  |
| Zależności (D2)    | Obie sprawy albo żadna; po śnie = jutro = „Później”                                                                             | Wprost naprawia „spać + obiad bez wstać”.                                    |
| Kolejność (D3)     | Wybór z pierwszeństwem terminów, wyświetlanie w kolejności modelu                                                               | Naturalna kolejność dnia bez osłabiania reguł 1 i 7.                         |
| Rutyny (D4)        | Sen, pobudka, posiłek to zwykłe pozycje                                                                                         | Szanuje to, co wpisał użytkownik (reguła 3).                                 |
| Pierwszy krok (D5) | Jedno zdanie, jedna czynność, bez „i”/„lub”, do ok. 2 min, bez rodzaju gramatycznego                                            | Obniża próg startu i nie dokłada decyzji; neutralne dla każdego użytkownika. |
| Formy (D9)         | 7 form (cel, cel rzeczownikowy, warunek, start, potrzeba, przygotowanie, mikroobietnica), różne w propozycji; „my” najwyżej raz | Nie brzmi jak szablon; „my” daje partnerstwo bez „pielęgniarskiego my”.      |
| Zaimki (D10)       | „Ci/Ciebie/Twój” wielką literą, „nam/nas” małą                                                                                  | Decyzja autora: forma grzecznościowa.                                        |
| Etykieta (D11)     | Karta bez „Pierwszy krok:”, zdanie od modelu wprost                                                                             | Formy z odmianą („Do zrobienia…”) może napisać tylko model.                  |
| Czas (D6)          | Data + godzina `HH:MM` (Europe/Warsaw); reguła 6 doprecyzowana                                                                  | Model sam stosuje progi; godzina nie identyfikuje użytkownika.               |
| Noc (D7)           | 0:00–4:00: sen i najwyżej jedna krótka sprawa                                                                                   | Spójne z granicą dnia 4:00 i B1.                                             |
| Weryfikacja (D8)   | 3 zrzuty wzorcowe ręcznie na produkcji                                                                                          | CI ma mock; skrypt ewaluacyjny nie mieści się przed 6.12.                    |

## Scope

**In scope:**

- `warsawTime` w `day.ts`, godzina w wiadomości do modelu
- Kolejność modelu na ekranie (walidator, tylko porządek wybranych pozycji)
- Reguły i przykłady w prompcie, test promptu
- Karta pozycji bez etykiety „Pierwszy krok:” (propozycja i `/dzisiaj`)
- Reguła 6 w `AGENTS.md`

**Out of scope:**

- B2/B3 (plan na jutro, granica dnia użytkownika) — przed S-05
- Reguły pory dnia lub walidacja pierwszego kroku w kodzie
- Skrypt ewaluacyjny z prawdziwym modelem
- Poprawka „drugie Tak, wchodzę”

## Architecture / Approach

`runProposal` → `OpenRouterProvider.propose` liczy `dayKey(now)` i `warsawTime(now)` → `buildMessages(input, today, time)` (reguły + przykłady w wiadomości systemowej; data, godzina, „Później”, zrzut w wiadomości użytkownika) → odpowiedź jako `unknown` → `validateProposal`: schemat → pokrycie → pierwszeństwo terminów → limit 3 → **sortowanie wybranych po indeksie w odpowiedzi modelu** → `/dzisiaj` po `position`.

## Phases at a Glance

| Phase                        | What it delivers                                          | Key risk                                                      |
| ---------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- |
| 1. Czas i kolejność w kodzie | Godzina w wiadomości, kolejność modelu na ekranie         | Sortowanie przed obcięciem zmieniłoby skład „Dzisiaj”         |
| 2. Prompt                    | Reguły D1–D10 z przykładami; karta bez etykiety; reguła 6 | Model może nie trzymać się reguł — widać to dopiero w Fazie 3 |
| 3. Weryfikacja na produkcji  | Przegląd w porcjach, merge, 3 zrzuty wzorcowe             | Testy zależne od pory dnia (23:30, 18:00) wymagają planu dnia |

**Prerequisites:** S-01 na produkcji (zrobione); klucz OpenRouter i model z ZDR (ustawione).
**Estimated effort:** ~1 sesja na Fazy 1–2, Faza 3 rozłożona na dzień (testy o różnych porach).

## Open Risks & Assumptions

- Jakość zależy od modelu: jeśli Haiku 5.5 nie trzyma się reguł mimo przykładów, kolejny krok to większy model albo walidacja w kodzie (poza tą zmianą).
- Progi pory dnia są przybliżeniem (kto je obiad o 21:30, dostanie go w „Później”).
- Plany zapisane przed zmianą zachowują starą kolejność.

## Success Criteria (Summary)

- O 23:30 ze zrzutu „spać / wstać / obiad” w „Dzisiaj” jest tylko spanie.
- Każdy pierwszy krok to jedno zdanie z jedną czynnością, w różnych formach, z „my” najwyżej raz.
- Twardy termin nadal trafia do „Dzisiaj”, ale stoi tam, gdzie postawił go model.
