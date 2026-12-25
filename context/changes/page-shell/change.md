---
change_id: page-shell
title: Wspólny szkielet stron (F-03)
status: implementing
created: 2026-12-25
updated: 2026-12-25
---

## Plan (zaakceptowany przez autora 25.12.2026)

1. `AppPage.astro`: pasek, etykieta, nagłówek z falką i miejsce na treść. Używa go 6 stron: Wpisz, Dzisiaj, Historia, Ustawienia, „Co wysyłamy do AI”, Polityka prywatności (także bez logowania).
2. `AuthPage.astro`: niebieska sekcja z logo i treść. Używają go 3 strony logowania.
3. Dowód, że nic się nie zmieniło: zrzuty przed i po, porównane piksel po pikselu, oraz obecne testy.
4. Dokumenty i zasada „nowa strona używa szablonu”.
5. **Nie wchodzi:** układ na komputer, boczna nawigacja, zmiany w tekstach i kolorach, migracje, nowa zgoda.

## Po co

Szerokość, pasek i nagłówek były skopiowane na każdej stronie. Układ na komputer (S-16) wymagałby zmiany w każdej kopii osobno; teraz szerokość treści zmienia się w jednym miejscu, a dolnego paska w `Topbar.astro`.

## Porównanie przed i po

15 widoków, oba motywy, szerokości 390 i 1280 px: 60 zrzutów na przebieg. Próba kontrolna to ta sama stara wersja uruchomiona drugi raz.

| Porównanie              | Identyczne | Różne | Największa różnica piksela |
| ----------------------- | ---------- | ----- | -------------------------- |
| stara wersja dwa razy   | 43–48      | 12–17 | 14 na 255                  |
| stara wersja i szkielet | 49         | 11    | 14 na 255                  |

Różnice po zmianie leżą w tych samych miejscach co w próbie kontrolnej (wygładzanie krawędzi ikon) i żadna strona nie zmieniła rozmiaru. Czyli: nie widać zmiany, ale nie jest to „60 na 60 identycznych”.

Zmiany w HTML, niewidoczne na zrzutach:

- Historia, Zgoda i Polityka mają teraz `min-h-screen`, tak jak pozostałe strony. Na iPhonie krótka strona może dać się lekko przewinąć, jak dziś „Wpisz” i „Ustawienia”; zrzuty tego nie pokażą.
- Na `/` nagłówek ma `id="tresc"`, jak wszędzie; zniknęły `dump-heading` i dodatkowy kontener. Pole zrzutu bierze nazwę z tego nagłówka.

Zrzuty były robione na atrapie bazy, narzędzie nie jest w repozytorium. `/dev/dzisiaj-stany` nie zmieniło się.

## Przegląd (Sonnet 5.6, 25.12.2026)

Bez błędów w kodzie. Poprawione w dokumentach: osobna szerokość dolnego paska i uwaga o `min-h-screen` na iPhonie.

## Otwarte

- [ ] Test na iPhonie: Historia, Zgoda i Polityka wyglądają jak dotąd (także przewijanie krótkiej strony).

## Do S-16

Pole zrzutu stanie obok nagłówka planu, więc `DumpFlow` będzie potrzebował własnego nagłówka zamiast `aria-labelledby="tresc"`.
