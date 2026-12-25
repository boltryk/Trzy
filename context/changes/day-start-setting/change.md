---
change_id: day-start-setting
title: Godzina początku dnia (B3, S-11)
status: implemented
created: 2026-12-25
updated: 2026-12-25
---

## Plan (zaakceptowany przez autora 25.12.2026)

1. Tabela `user_settings` z godziną początku dnia, RLS i kaskadą z „Usuń wszystkie dane”. Brak wiersza = 4:00.
2. Ekran „Ustawienia”: pełna godzina od 0:00 do 8:00, wejście z górnego paska, linki do zgody, polityki i usuwania danych.
3. `dayKey` dostaje godzinę użytkownika; używają jej plan, „Później”, limit AI, szkic i pytanie o termin.
4. Zmiana w środku dnia: dzień nigdy się nie cofa.
5. **Nie wchodzi:** inne strefy czasowe, wieczorny plan na jutro (B2), nowe dane dla AI.

## Jak liczy się dzień

| Sytuacja                                       | Wynik                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| przed godziną startu                           | poprzedni dzień kalendarzowy                                             |
| o 5:00 zmiana 4:00 → 6:00                      | dzisiejszy plan zostaje (`not_before` = dziś), 6:00 działa od jutra      |
| o 1:00 zmiana 4:00 → 0:00                      | nowy dzień zaczyna się od razu, ekran o tym mówi; plan wraca na kartę    |
| zaraz potem powrót na 4:00                     | dzień się nie cofa                                                       |
| `not_before` z przyszłości (podrobiony wiersz) | najwyżej dzisiejsza data z kalendarza, więc nie daje nowego limitu AI    |
| błąd odczytu ustawień                          | API i `/dzisiaj` odmawiają; `/` bierze 4:00, bo dzień liczy i tak serwer |

## Prompt

- Stałe „00:00–04:00” zastąpił dopisek w wiadomości: „noc: dzień jeszcze trwa, data kalendarzowa to …”. Pojawia się tylko wtedy, gdy data dnia jest wcześniejsza niż kalendarzowa.
- Godzina startu nie idzie do modelu. Data z kalendarza to nadal „data i godzina” ze zgody, więc `CONSENT_VERSION` bez zmian.
- Nie sprawdzone na prawdziwym modelu: testy używają `MockProvider`. Do sprawdzenia przez autora nocą na produkcji.

- Po północy bez dopisku (start o 0:00 albo wcześniej niż teraz) prompt mówi wprost, że zaczął się już nowy dzień.

## Przegląd (Sonnet 5.6, 25.12.2026)

Poprawione: „Biorę to” z karty otwartej przed zmianą godziny utykało na 409 bez możliwości potwierdzenia terminu. Odmowa podaje teraz `day`, a ekran pyta o termin z dniem serwera. Do tego reguła promptu dla startu o 0:00, mocniejszy test limitu, nagłówek pola i podpowiedź „pora, o której zwykle śpisz”.

Przyjęte świadomie: plan ułożony przed godziną startu należy do poprzedniego dnia, więc o tej godzinie wraca na kartę „Z wczoraj możesz kontynuować”.

## Testy

- Jednostkowe: granice 0:00, 4:00, 6:00, 8:00, obie noce zmiany czasu, zmiana w środku dnia, powrót.
- pgTAP `user_settings.test.sql`; smoke (użytkownik C ma 6:00, B dalej 4:00); klikanie `e2e/settings.spec.ts`.

## Otwarte

- [x] Migracja na produkcji **przed** merge'em (autor, SQL Editor, 25.12).
- [x] Wdrożenie PR #66 sprawdzone zapytaniami do produkcji (25.12): `/ustawienia` i `/api/settings` wymagają logowania, polityka ma nowy punkt.
- [ ] Test na iPhonie: lista godzin, zapis, „Dzisiaj” po zmianie.
- [ ] Jedna propozycja nocą (po północy, przed początkiem dnia) na prawdziwym modelu.
