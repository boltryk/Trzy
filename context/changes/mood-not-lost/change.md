---
change_id: mood-not-lost
title: Nastrój to nie zguba (S-26)
status: implementing
created: 2027-01-02
updated: 2027-01-02
---

FR-022, ciąg dalszy S-25. Uwaga autora: „jestem dziś padnięty” nie może wyglądać jak pominięte. Claude bierze zmęczenie pod uwagę przy układaniu planu, ale ekran pokazywał to zdanie na liście „Tego nie ma w propozycji” z „Dodaj”.

## Plan (zaakceptowany przez autora 2.01.2027)

1. **Próba po polsku przed budową.** Warunek: żadna prawdziwa sprawa nie zostaje uznana za nastrój.
2. **Serwer:** po propozycji jedno zapytanie do modelu System One (Jev) o kawałki, których Claude nie użył. Bez odpowiedzi w 2 s działa lista z S-25.
3. **Ekran:** „Przeczytane, to nie sprawa: „…”.”, z cytatem i bez przycisku.
4. **Zgoda w wersji 3 i polityka prywatności.**

**Nie robimy:** migracji, zapisywania nastroju w bazie, zmiany instrukcji dla Claude.

## Decyzje autora (2.01.2027)

- Drugi, szybki model zamiast oznaczania nastroju przez samego Claude.
- PR #77 (S-25) czeka i wchodzi tuż przed tą zmianą.

## Próba po polsku (wymyślone zdania)

| Etap                                                                | Próg | Sprawy schowane            | Nastrój rozpoznany |
| ------------------------------------------------------------------- | ---- | -------------------------- | ------------------ |
| Pierwsze pytanie, 37 nowych kawałków                                | 0,9  | 0 z 20                     | 14 z 14            |
| To samo pytanie, sprawy ukryte w stwierdzeniach (uwaga z przeglądu) | 0,95 | **1 z 8**: „boli mnie ząb” | 8 z 8              |
| Nowe pytanie, 20 kolejnych nowych zdań                              | 0,8  | 0 z 10                     | 10 z 10            |
| Nowe pytanie, powtórka pierwszego zestawu, gotowy kod, 3 przebiegi  | 0,8  | 0 z 93                     | 60 z 69            |

Przy nowym pytaniu żadna sprawa nie przekroczyła 0,11. Próg 0,8 wybrany po zobaczeniu tych wyników, więc ostatecznym sprawdzianem jest codzienne używanie. „Głowa mnie boli” i „jestem głodny” zostają na liście z „Dodaj”: to bezpieczna strona pomyłki, bo może za nimi stać sprawa (leki, jedzenie).

Mediana odpowiedzi 162 ms, najdłużej 420 ms, mierzone z maszyny agenta.

## Ustalenia

- Do Jev idą tylko kawałki, których Claude nie użył, a nie cały tekst. W próbie wynik był równie dobry.
- Nazwa modelu jest w kodzie (`JEV_MODEL`), bo podaje ją treść zgody. Klucz OpenRouter ten sam, bez nowych ustawień na produkcji.
- Pomyłka ma zostawić kawałek na liście: wysoki próg, „sprawa” jako pierwsza opcja, każdy błąd i zła odpowiedź = brak oceny.
- `ai_runs` zapisuje jak dotąd jeden wiersz na uporządkowanie, z czasem samego Claude.

## Przegląd Sonnetem (2.01.2027)

Poprawione: pytanie do modelu (sprawy ukryte w stwierdzeniach), zdanie o nastroju stoi nad propozycją, bo niżej chowało się pod krawędzią telefonu, log ze statusem HTTP, brakujące testy, README. Przy okazji S-25: cytat „spa” nie zajmuje już „spać”. Poprawki nie były przeglądane drugi raz.

## Świadomie zostaje

- Gdy Claude nie znajdzie żadnej sprawy (sam nastrój w tekście), ekran mówi jak dotąd, że nie udało się wyłowić spraw.
- Kawałek błędnie uznany za nastrój da się dodać tylko przez „Popraw tekst”. Cytat jest na ekranie, więc pomyłkę widać.
- Najwyżej 30 kawałków na raz; reszta zostaje na liście.

## Test autora na iPhonie

- [ ] Nowa zgoda pojawia się raz, przy pierwszym „Uporządkuj”.
- [ ] „kupić karmę, jestem dziś padnięty”: zdanie „Przeczytane, to nie sprawa”.
- [ ] Jeśli AI pominie prawdziwą sprawę, jest ona na liście z „Dodaj”.
