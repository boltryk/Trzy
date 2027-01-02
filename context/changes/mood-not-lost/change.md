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

## Próba (57 wymyślonych kawałków z 25 wpisów)

Pytanie i próg 0,9 ustalone na 20 kawałkach, potem jeden przebieg na 37 nowych: 0 z 20 spraw schowanych, 14 z 14 zdań o nastroju rozpoznanych, 3 niejednoznaczne bez oceny. Najbliżej pomyłki było pojedyncze „śmieci” (0,83), więc próg w kodzie jest wyższy: 0,95.

Gotowy kod z prawdziwym modelem, trzy przebiegi na całym zestawie: 0 z 93 spraw schowanych, 68 z 69 zdań o nastroju rozpoznanych; mediana 162 ms, najdłużej 375 ms z maszyny autora. To nie jest już niezależny sprawdzian, bo zestaw był znany.

## Ustalenia

- Do Jev idą tylko kawałki, których Claude nie użył, a nie cały tekst. W próbie wynik był równie dobry.
- Nazwa modelu jest w kodzie (`JEV_MODEL`), bo podaje ją treść zgody. Klucz OpenRouter ten sam, bez nowych ustawień na produkcji.
- Pomyłka ma zostawić kawałek na liście: wysoki próg, „sprawa” jako pierwsza opcja, każdy błąd i zła odpowiedź = brak oceny.
- `ai_runs` zapisuje jak dotąd jeden wiersz na uporządkowanie, z czasem samego Claude.

## Świadomie zostaje

- Gdy Claude nie znajdzie żadnej sprawy (sam nastrój w tekście), ekran mówi jak dotąd, że nie udało się wyłowić spraw.
- Kawałek błędnie uznany za nastrój da się dodać tylko przez „Popraw tekst”. Cytat jest na ekranie, więc pomyłkę widać.
- Najwyżej 30 kawałków na raz; reszta zostaje na liście.

## Test autora na iPhonie

- [ ] Nowa zgoda pojawia się raz, przy pierwszym „Uporządkuj”.
- [ ] „kupić karmę, jestem dziś padnięty”: zdanie „Przeczytane, to nie sprawa”.
- [ ] Jeśli AI pominie prawdziwą sprawę, jest ona na liście z „Dodaj”.
