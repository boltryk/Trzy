# Nie tracę wpisanego tekstu — Plan Brief

> Full plan: `context/changes/never-lose-dump/plan.md` · Badanie: `research.md`

## What & Why

S-03 (FR-004, FR-009, must-have). Na produkcji tekst zrzutu i gotowa propozycja giną przy linkach w pasku, odświeżeniu, wylogowaniu i zamknięciu karty przez telefon (22 drogi w badaniu; dwa zgłoszenia autora 29–30.11). Do tego reguła 5 („aplikacja działa bez LLM”) nie jest spełniona: bez propozycji AI nie da się nic zapisać.

## Starting Point

Tekst i propozycja żyją tylko w stanie Reacta `DumpFlow`; nic nie zapisuje szkicu. `/api/plan` już dziś nie woła modelu, nie sprawdza zgody ani limitu i waliduje każdą pozycję (`source_text` musi być cytatem ze zrzutu).

## Desired End State

Szkic (tekst + propozycja) wraca po każdej drodze utraty na tym urządzeniu dla tego samego użytkownika; propozycja tylko z tego samego dnia i dla niezmienionego tekstu. Znika po „Biorę to”, „Wyloguj” i „Wyczyść”. Gdy AI nie daje propozycji — „Spróbuj ponownie” albo „Wybierz sam do 3 rzeczy” z fragmentów własnego tekstu, zapis do „Dzisiaj”.

## Key Decisions Made

| Decision            | Choice                                                 | Why (1 sentence)                                                                   |
| ------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Zakres (D1)         | Szkic i tryb bez AI w jednej zmianie, szkic najpierw   | Największy ból znika po fazie 1, reguła 5 domknięta w fazie 2.                     |
| Miejsce szkicu (D2) | `localStorage`, klucz per użytkownik                   | Przeżywa zamknięcie karty przez telefon — typowe przy skakaniu między aplikacjami. |
| Zawartość (D3)      | Tekst i propozycja                                     | Zgubiona propozycja zjada kolejne z 20 wywołań dziennie.                           |
| Ważność propozycji  | Tylko ten sam tekst i ten sam dzień (granica 4:00)     | Wczorajsza propozycja nie udaje dzisiejszej.                                       |
| Czyszczenie (D4)    | Po „Biorę to”, przy „Wyloguj”, przyciskiem „Wyczyść”   | Prywatność na współdzielonym telefonie bez szyfrowania.                            |
| Ponowienie (D5)     | Szkic + „Spróbuj ponownie”, bez zapisu w bazie         | Bez migracji i stanu „do ponowienia”; reguła 3 nienaruszona.                       |
| Pozycje ręczne (D6) | Wybór do 3 fragmentów tekstu; `source_text` = fragment | Reguła 4 bez wyjątków, ten sam walidator.                                          |
| Kiedy ręcznie (D7)  | 403, 429, 500, 502, 503 i błąd sieci                   | Reguła 5 wprost: także bez zgody i po limicie.                                     |

## Scope

**In scope:**

- `src/lib/draft.ts` (szkic) i `src/lib/fragments.ts` (fragmenty, pozycje ręczne) z testami
- `DumpFlow`: przywracanie, zapis, „Wyczyść”, „Spróbuj ponownie”, „Wybierz sam do 3 rzeczy”
- Czyszczenie przy „Wyloguj”; dopisek w regule 5 i konwencjach `AGENTS.md`; ryzyko S-08
- Smoke: ręczny plan użytkownika bez zgody

**Out of scope:**

- Szkic na serwerze, między urządzeniami, offline z service workerem
- Zapis zrzutu bez pozycji, migracja, pełny tryb ręczny (reguła 5)
- Playwright e2e; czyszczenie w „Usuń wszystkie dane” (S-08)

## Architecture / Approach

`DumpFlow` ⇄ `draft.ts` ⇄ `localStorage["trzy:draft:v1:<user_id>"]` (dane niezaufane, zod). Błąd „Uporządkuj” → `fragments.ts` → `manualItem` → istniejące `POST /api/plan` → `runPlan` (pełny walidator) → `create_plan`. Serwer bez zmian.

## Phases at a Glance

| Phase                | What it delivers                                        | Key risk                                                              |
| -------------------- | ------------------------------------------------------- | --------------------------------------------------------------------- |
| 1. Szkic             | Tekst i propozycja przeżywają nawigację i przeładowanie | Rozjazd hydracji (odczyt tylko po zamontowaniu wyspy)                 |
| 2. Tryb bez AI       | „Spróbuj ponownie” i wybór do 3 fragmentów              | Fragment musi przejść walidator — test kontraktu z `validateProposal` |
| 3. Smoke i produkcja | Ręczny plan B na prawdziwej bazie, przegląd, telefon    | Zachowanie `localStorage` na iOS — sprawdza test na telefonie         |

**Prerequisites:** S-01 i S-09 na produkcji (zrobione). Bez migracji.
**Estimated effort:** ~2 sesje.

## Open Risks & Assumptions

- Szkic leży na urządzeniu niezaszyfrowany do czasu „Biorę to”, „Wyloguj” albo „Wyczyść” — akceptowane (decyzja D2/D4).
- Ręczny tryb bez zgody zmienia zachowanie z S-09: odmowa AI zostaje, ale aplikacja nadal działa (reguła 5).
- „Usuń wszystkie dane” (S-08) musi czyścić szkice — wymaganie zapisane w roadmapie.
- Ręczny plan to nowy plan dnia: wcześniejszy plan AI z tego dnia znika z „Dzisiaj” (zostaje w historii), jak przy drugim „Biorę to” (S-01).
- `draft.ts` i `fragments.ts` trafiają do przeglądarki: bez zod (lekcja z S-09; sprawdza kryterium 1.4).

## Success Criteria (Summary)

- Odświeżenie, linki w pasku i zamknięcie przeglądarki nie kasują tekstu ani propozycji.
- Bez AI (błąd, limit, brak zgody) da się zapisać do 3 rzeczy na dziś z własnego tekstu.
- Smoke na prawdziwej bazie: użytkownik bez zgody zapisuje ręczny plan.
