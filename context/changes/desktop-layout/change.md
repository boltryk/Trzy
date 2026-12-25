---
change_id: desktop-layout
title: Układ na komputer „Dzień i notatnik” (S-16)
status: implementing
created: 2026-12-25
updated: 2026-12-25
---

## Plan (zaakceptowany przez autora 25.12.2026)

1. Nawigacja po lewej od 1024 px: te same przyciski, w kolumnie i z podpisami, bez „Wpisz”.
2. „Dzisiaj” w dwóch kolumnach: plan na środku, notatnik z propozycją i „Biorę to” po prawej. Na komputerze `/` przenosi na `/dzisiaj`, także po logowaniu.
3. Historia, Ustawienia, Zgoda i Polityka: szersza kolumna.
4. Testy: klikanie w oknie 1280 px, sama klawiatura, zrzuty telefonu przed i po.
5. **Nie wchodzi:** skróty i przeciąganie (S-17), strony logowania, migracje, nowa zgoda.

**Decyzja autora:** drugie „Biorę to” tego samego dnia zastępuje cały plan, więc nad przyciskiem stoi zdanie „Ten plan zastąpi obecny. Niezrobione sprawy poczekają w »Później«.” Dokładanie do planu to S-12.

## Jak to działa

| Element              | Telefon i okno poniżej 1024 px           | Od 1024 px                                   |
| -------------------- | ---------------------------------------- | -------------------------------------------- |
| nawigacja            | logo i ikony u góry, pasek na dole       | kolumna po lewej, te same elementy           |
| `/`                  | „Wpisz”                                  | przeniesienie na `/dzisiaj`                  |
| `/dzisiaj`           | sam plan; kod notatnika się nie pobiera  | plan i notatnik (`DumpFlow`, `client:media`) |
| zdanie o zastąpieniu | nie ma go, ekran „Wpisz” nie czyta planu | gdy na dziś jest już plan                    |

- Próg jest w `src/lib/desktop.ts` (`DESKTOP_QUERY`) i w klasach `lg:`.
- Szkic jest ten sam na `/` i w notatniku (`localStorage`), więc zwężenie okna nie gubi tekstu.
- Kolejność Tab zgadza się z kolejnością na ekranie; dlatego zakładki są w kodzie między logo a przyciskami.

## Inaczej niż w szkicu

- Notatnik ma to samo tło co plan i linię między nimi, a nie szare tło: na szarym znikał nieaktywny przycisk „Uporządkuj”.
- W kolumnie po lewej jest też przełącznik motywu, którego na szkicu nie było.

## Dowód, że telefon się nie zmienił

60 zrzutów (15 widoków, dwa motywy, szerokości 390 i 1000 px) przed i po, z próbą kontrolną:

| Porównanie            | Identyczne | Różne |
| --------------------- | ---------- | ----- |
| stara wersja dwa razy | 46         | 14    |
| stara i nowa          | 45         | 15    |

Różnice są tego samego rodzaju co w próbie kontrolnej: godzina zrzutu w Historii i wygładzanie krawędzi (najwyżej 14 na 255). Żadna strona nie zmieniła rozmiaru. Na telefonie zmieniła się tylko kolejność Tab: zakładki są przed przyciskami motywu.

## Testy

- `e2e/desktop.spec.ts` (projekt `komputer`, 1280 px): plan i notatnik razem, zdanie o zastąpieniu także bez AI, szkic po zwężeniu okna, cała droga klawiaturą, fokus nie chowa się pod przyklejonym przyciskiem.
- Jednostkowe: `readOrNull`.

## Otwarte

- [ ] Test autora na komputerze: logowanie, propozycja, „Biorę to”, drugi plan tego dnia, oba motywy.
- [ ] Test na iPhonie: „Wpisz” i „Dzisiaj” jak dotąd.
