---
change_id: later-list-review
title: Ekran „Później” (S-06, FR-013)
status: accepted
created: 2026-12-24
updated: 2026-12-24
---

## Karta (zaakceptowana przez autora 24.12.2026)

**Cel:** po „Biorę to” każda aktywna sprawa ma widoczne miejsce w aplikacji. FR-013, uwaga testerki z 5.12 (`context/research/backlog.md`).

**Wchodzi**

- Zwinięta sekcja „Później” na dole `/dzisiaj`, bez liczby spraw (reguła 2).
- Po rozwinięciu: tytuł, pierwszy krok i ewentualna data. Odhaczanie z „Cofnij” jak w planie dnia.
- Sprawa jest zawsze w jednym miejscu: plan, terminy, karta z wczoraj albo „Później”.
- Sprawy starsze niż 14 dni znikają z sekcji bez komunikatu. Zrzut zostaje w historii.

**Nie wchodzi:** „Weź na dziś” z „Później”, usuwanie, edycja, przenoszenie między listami (S-02), granica dnia (B3), zmiany w `/historia`.

**Granice i dane**

- Wiek liczony przy odczycie od `day_key`, bez zapisu przy otwarciu i bez crona (jak w S-05). Bez migracji.
- Sprawa z datą dzisiejszą lub przyszłą nie znika po 14 dniach. Aktywny miniony twardy termin też nie (reguła 7); minione ponad limit 20 z sekcji terminów trafiają do „Później” (S-05, `follow-ups/review-fixes.md`).
- `laterTitles` (`src/lib/plan-store.ts`) musi pominąć sprawy ukryte po 14 dniach. Prompt każe modelowi nie tworzyć ponownie spraw z tej listy, więc ukryta sprawa wpisana drugi raz mogłaby przepaść. Do modelu idzie mniej tytułów niż dziś, rodzaj danych bez zmian, więc `CONSENT_VERSION` zostaje (decyzja 2).

**Test na iPhonie**

1. Wpisz 5 drobnych spraw, „Uporządkuj”, „Biorę to”.
2. Na „Dzisiaj” rozwiń „Później”: jest tam wszystko, co nie weszło do planu.
3. Odhacz jedną sprawę i użyj „Cofnij”.

Próg 14 dni sprawdzają testy automatyczne.

## Decyzje

1. **„Weź na dziś” z „Później”: nie w tej zmianie** (decyzja autora 24.12.2026), kandydat na następną. Funkcja `take_for_today` przyjmuje dziś tylko sprawy z ostatniego planu i tylko przy pustym planie dnia, więc wymaga migracji i nowej reguły dla limitu 3.
2. **`CONSENT_VERSION` bez zmian** (decyzja autora 24.12.2026). Samo ograniczenie danych wysyłanych do modelu nie wymaga nowej zgody; wyjątek dopisany w `AGENTS.md`.
