---
change_id: nothing-lost
title: Nic nie znika bez słowa (S-25)
status: implementing
created: 2027-01-02
updated: 2027-01-02
---

FR-022. Odpowiedź na uwagę 5 z raportu testerki (26.12.2026): wpisane trzy sprawy, widoczne dwie.

## Plan (zaakceptowany przez autora 2.01.2027)

1. **Porównanie:** `leftOut` dzieli zrzut jak S-14 i zwraca kawałki, których nie użyła żadna sprawa. Liczy przeglądarka, bez AI.
2. **Ekran:** pod propozycją „Tego nie ma w propozycji” z przyciskiem „Dodaj”. Gdy nic nie zostało, listy nie ma.
3. **Pamięć:** lista jest w szkicu. Pokazuje się też, gdy AI nie znalazło nic nowego, a w tekście coś zostało.
4. **Testy:** porównanie, szkic, klikanie, klawiatura na komputerze.

**Nie robimy:** migracji, zmian w AI, zgodzie i danych, listy pominiętych w Historii.

## Decyzje autora (2.01.2027)

- „Dodaj” kieruje do „Później”; na dziś bierze sprawę „Na dziś”.
- Lista jest od razu widoczna, a nie zwinięta.

## Ustalenia

- Kawałek jest użyty, gdy cytat sprawy (`source_text`) zachodzi na niego choć trochę. Model cytuje krótko, więc reszta zdania to zwykle szczegóły, a nie osobna sprawa.
- Ten sam cytat w kilku miejscach zajmuje jedno: lepiej pokazać coś drugi raz, niż przemilczeć.
- Przy „Biorę to” stoi zdanie „Nie ma tu: …”, bo sama lista bywa na telefonie pod krawędzią ekranu. Przy więcej niż dwóch kawałkach bez wyliczania i bez liczby (reguła 2).
- Dodana sprawa to pozycja ręczna (`manualItem`): bez terminu, ze stałym pierwszym krokiem. Serwer bez zmian.
- Serwer przyjmuje 30 nowych spraw naraz; przy tylu „Dodaj” jest zablokowane z wyjaśnieniem.

## Świadomie zostaje

- AI celowo pomija nastrój, szczegóły po przecinku i sprawy, które już są w „Później”. One też się pokazują, więc opis niczego nie wymaga.
- Z „oddać książki i umyć rower” AI może wziąć tylko rower i nikt tego nie zauważy: po „i” nie dzielimy (S-14).
- Kopie tej samej sprawy a `done_at` (uwaga z karty `take-from-later`): poza tą zmianą.

## Przegląd Sonnetem (2.01.2027)

Poprawione:

- Potwierdzenie „Dodaj” chowało się za „Biorę to”. Teraz wiersz zostaje na miejscu i mówi, gdzie jest sprawa.
- Tekst dało się zmienić w trakcie „Porządkuję…”, a wtedy serwer odrzucał dodaną sprawę bez słowa. Pole jest wtedy tylko do odczytu.
- Sprawa, którą plan już ma do zrobienia, nie jest na liście pominiętych.
- Region dla czytnika ekranu ma stałe miejsce w drzewie, a Tab po „Dodaj” idzie do następnego wiersza.
- Cytat „spać” nie zajmuje już „wyspać”. Doszły testy brakujących przypadków.

Zostaje do obserwacji: gdy AI zacytuje całą linię z kilkoma sprawami, a zrobi z niej jedną, reszta nie pojawi się na liście (prompt każe cytować krótko). Skrót z kropką („o godz. 12”) dzieli zdanie, więc „Jutro o godz” może wyglądać jak pominięty kawałek (podział z S-14).

## Test autora na iPhonie

- [ ] Wpisz kilka spraw i zdanie o nastroju: zdanie jest na liście „Tego nie ma w propozycji”.
- [ ] „Dodaj”: dopisek „Dodane do „Później”” w tym samym wierszu, sprawa w „Później”, strona nie skacze.
- [ ] Odśwież stronę przed „Biorę to”: lista i dodana sprawa zostają.
