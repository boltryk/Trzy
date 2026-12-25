---
change_id: desktop-layout
title: Układ na komputer, układ F (S-16)
status: implementing
created: 2026-12-25
updated: 2026-12-25
---

Pierwszy układ („Dzień i notatnik”, PR #68) wszedł na produkcję 25.12, ale nie spodobał się autorowi. Zastępuje go układ F. Stary plan i jego dowody są w historii tego pliku w gicie.

## Plan (zaakceptowany przez autora 25.12.2026)

1. Górny pasek (Wpisz, Dzisiaj, Historia) zamiast bocznej kolumny. Historia, Ustawienia, Zgoda i Polityka: pasek i spokojna kolumna, bez pola koloru.
2. „Dzisiaj”: pole koloru i duże karty, notatnik znika. Mięta i „Na dziś zrobione. Reszta może poczekać.” dopiero, gdy zrobione jest wszystko z planu i „Z terminem na dziś”.
3. „Wpisz”: bez przenoszenia na `/dzisiaj`; po „Uporządkuj” pole robi się lawendowe i pokazuje wpisany tekst.
4. Testy komputera od nowa, kontrast, zrzuty telefonu przed i po, przegląd Sonnetem.
5. Dokumenty i zasada pilnowania PR-ów w `AGENTS.md`.

**Nie wchodzi:** migracje, nowa zgoda, zmiany danych dla AI, skróty (S-17), dokładanie do planu (S-12).

**Decyzja autora (wariant A):** zdanie „Ten plan zastąpi obecny. Niezrobione sprawy poczekają w »Później«.” i ochrona przed cichym zastąpieniem działają też na telefonie.

## Jak to działa

| Etap dnia            | Strona     | Pole po lewej                         | Po prawej                      |
| -------------------- | ---------- | ------------------------------------- | ------------------------------ |
| wpisywanie           | `/`        | błękit, „Co masz teraz w głowie?”     | duże pole tekstowe             |
| propozycja           | `/`        | lawenda, „Propozycja na dziś” i tekst | karty i „Biorę to”             |
| plan                 | `/dzisiaj` | błękit, „Twoje trzy na dziś”, fale    | karty do odhaczania, „Później” |
| wszystko zrobione    | `/dzisiaj` | mięta, zdanie na koniec, fale cichną  | te same karty                  |
| dzień bez planu      | `/dzisiaj` | błękit na całą szerokość i przycisk   | nic                            |
| Historia, Ustawienia | bez zmian  | nie ma                                | jedna kolumna na środku        |

- Etap to atrybut `data-stage` na szkielecie strony. Ustawia go serwer, potem zmienia wyspa React (`src/lib/stage.ts`).
- Zwinięty tekst jest rysowany w polu tylko od 1024 px; stan zostaje w tej samej wyspie, więc zwężenie okna nic nie gubi.
- Strona „Wpisz” czyta teraz, czy na dziś jest plan. Gdy odczyt się nie uda, serwer odmawia cichego zastąpienia (409 `plan_exists`).

## Przegląd (Sonnet 5.6, 25.12.2026)

Werdykt: można scalić, bez błędów, które gubią dane. Poprawione przed PR-em:

| Ustalenie                                                                         | Poprawka                                                |
| --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Testy nie wykrywały zepsutego pola z tekstem ani mięty przy niezrobionym terminie | dwie asercje; po celowym zepsuciu kodu oba testy padają |
| W niskim oknie „Popraw tekst” był poza ekranem                                    | pole przykleja się tylko w oknie, w którym się mieści   |
| Tab pod polem tekstowym szedł od prawej do lewej                                  | „Co wysyłamy do AI” jest pod przyciskiem, nie obok      |
| Zdania na koniec dnia nie słyszał czytnik ekranu                                  | stały region statusu                                    |
| „Plan zapisany w innym oknie” także wtedy, gdy zapisało go to samo okno           | „Na dziś jest już zapisany plan.”                       |
| Długie słowo bez spacji wchodziło pod pole odhaczania                             | łamie się (też na telefonie)                            |
| Nieaktualne opisy i brak nowych stanów na `/dev/dzisiaj-stany`                    | poprawione                                              |

Do backlogu (było wcześniej): wysoki kontrast, fokus po błędzie zapisu.

## Dowody

- **Telefon się nie zmienił:** 60 zrzutów stron przed i po (15 widoków, dwa motywy, 390 i 1000 px): 48 identycznych, 12 różnych. Próba kontrolna, czyli stara wersja dwa razy: 44 i 16. Rodzaj różnic ten sam: godzina zrzutu w Historii i wygładzanie krawędzi. 30 zrzutów stanów „Wpisz” i propozycji: 23 identyczne, 7 z różnicą do 58 próbek na krawędzi dolnego paska.
- **Kontrast w obu motywach:** tekst co najmniej 7,0:1, obrysy co najmniej 3,5:1.
- **Obejrzane:** 1024, 1280 i 1920 px, niskie okno 560 px, oba motywy, długie tytuły, terminy, kontynuacja z wczoraj.
- **Testy:** `e2e/desktop.spec.ts` (7) i zdanie o zastąpieniu na telefonie w `e2e/today.spec.ts`; lokalnie na atrapie bazy. Smoke i testy SQL tylko w CI.

## Nie sprawdzone

Safari i Firefox na komputerze, prawdziwy czytnik ekranu, powiększenie w samej przeglądarce.

## Otwarte

- [ ] Test autora na komputerze: propozycja, „Biorę to”, drugi plan tego dnia, odhaczenie wszystkiego, oba motywy.
- [ ] Test na iPhonie: zdanie o zastąpieniu planu, reszta jak dotąd.
