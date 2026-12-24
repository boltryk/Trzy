---
change_id: later-list-review
title: Ekran „Później” (S-06, FR-013)
status: archived
created: 2026-12-24
updated: 2026-12-24
archived_at: 2026-12-24T22:31:20Z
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
3. **Ta sama sprawa wpisana dwa razy: widać tylko nowszą** (plan zaakceptowany przez autora 24.12.2026). Porównanie po tytule i dacie, jak w sekcji terminów (S-05, F2). Starsza kopia nie wraca po odhaczeniu nowszej i zostaje w historii. Podobne, ale inaczej nazwane sprawy nadal widać osobno.
   **Doprecyzowanie po przeglądzie kodu (potwierdzone przez autora 24.12.2026):** kopia to ta sama sprawa z **innego** zrzutu. Dwie sprawy o tym samym tytule w jednym zrzucie widać obie, żeby żadna nie zniknęła.

## Przegląd kodu (24.12.2026)

- Smoke: krok bez oczekiwanego adresu nie patrzył na diagnostykę, więc sprawdzenia treści strony przechodziły zawsze (od 28.11, także izolacja użytkownika B). Runner wymaga teraz pustej diagnostyki.
- Starsza kopia sprawy z datą wracała po odhaczeniu nowszej, gdy nowsza miała ponad 14 dni. Zapytanie o zrobione ma teraz ten sam filtr co aktywne.
- Nieświeża kopia zasłaniała świeżą. Porównywane są teraz tylko sprawy, które przechodzą próg.
- Model dostawał tytuł sprawy ukrytej za zrobioną kopią. `laterTitles` i sekcja mają wspólną regułę (`withoutOlderCopies`).
- Otwarte, starsze niż S-06 (wpis w `context/research/backlog.md`): ten sam termin z dwóch zrzutów może być naraz w terminach i na karcie z wczoraj, a odhaczenie jednej kopii terminu odsłania drugą.

## Stan po wdrożeniu kodu

- Minione twarde terminy ponad 20 są w „Później” (`follow-ups/review-fixes.md` z S-05 domknięte w tym punkcie).
- PR #60 zmergowany i wdrożony 24.12.2026. Test na iPhonie z karty wykonany przez autora 24.12.
- Przegląd PR: porcja 1 (dane) przed merge'em, porcje 2 (ekran) i 3 (testy) do zrobienia po fakcie.
- Otwarte: F4 z S-05 (grupa planu starsza niż 14 dni) → S-15 w roadmapie.
- Bez testu na prawdziwej bazie lokalnie (brak Dockera): filtr i zapytania sprawdza smoke w CI.
