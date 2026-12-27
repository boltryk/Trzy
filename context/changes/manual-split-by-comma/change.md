---
change_id: manual-split-by-comma
title: Wybór bez AI z części po przecinkach (S-14)
status: implementing
created: 2026-12-27
updated: 2026-12-27
---

FR-009. Bez AI tekst „teatr, kino, pianino, spacer” był jedną rzeczą do wyboru (test S-03, 1.12).

## Plan (zaakceptowany przez autora 27.12.2026)

1. **Podział:** nowa funkcja `splitParts` tnie fragment po przecinkach. Nie tnie liczb („3,50 zł”) ani przed słowami typu „bo”, „że”, „który”. `splitFragments` bez zmian, bo skorzysta z niego S-25.
2. **Ekran:** całe zdanie zostaje do wyboru, a pod nim są części. Całość i jej części się wykluczają. Limit trzech bez zmian.
3. **Testy:** podział, zgodność części z tekstem zrzutu (reguła 4), klikanie, nowy stan na `/dev/dzisiaj-stany`.

**Nie robimy:** migracji, zmian w AI i zgodzie, dzielenia po „i” („Zadzwonić do Ani i Tomka” dałoby sprawę „Tomka”).

## Ustalenia

- Części pokazujemy przy każdym zdaniu z przecinkiem, a nie tylko, gdy fragmentów jest mało (wariant A z backlogu): skoro całość zostaje, zgadywanie nie jest potrzebne.
- Nie tniemy też w zamkniętym nawiasie ani przed innym słowem, które ciągnie zdanie („i”, „ale”, „żebym”, „aż”, „tylko”); działa też bez ogonków („zeby”).
- Ta sama treść jest do wyboru raz: linia wygrywa z częścią. Części jest najwyżej 30 na cały zrzut, jak fragmentów.
- Część nie dostaje słów, których w niej nie ma: z „kupić mleko, chleb” zostaje samo „chleb”.
- Serwer bez zmian: część to dosłowny wycinek zrzutu, więc przechodzi ten sam walidator.
- Bez lookbehind w wyrażeniu: starszy Safari nie wczytałby przez nie całej wyspy.

## Przegląd (Sonnet 5.6, 27.12.2026): do poprawy, nic nie blokuje

| Uwaga                                                                         | Co z nią                                  |
| ----------------------------------------------------------------------------- | ----------------------------------------- |
| „:)” na końcu albo „2)” wyłączały podział                                     | poprawione, testy                         |
| każde krótkie słowo przed „który” liczyło się jak przyimek („płyn który…”)    | poprawione: jawna lista przyimków         |
| brak „żebym”, „aż”, „chociaż”, „tylko” i podobnych; pisownia bez ogonków      | poprawione, testy                         |
| nazwa grupy części mogła nie być czytana w VoiceOver                          | poprawione (`role="group"`), bez iPhone’a |
| testy nie wykrywały wielkich liter ani „i” i „oraz” po przecinku              | dopisane                                  |
| niedomknięty nawias, data po przecinku, jedna część pod zdaniem po duplikacie | zostaje: całe zdanie i tak jest do wyboru |

Recenzja sprawdziła losowo 72 tys. pól: wszystkie przeszły walidator serwera.

## Test autora na iPhonie

Najłatwiej w trybie samolotowym: „Uporządkuj” kończy się błędem i pojawia się „Wybierz sam do 3 rzeczy”. Przed zapisem włącz sieć.

- [ ] „mleko, karma, telefon do mamy, spacer”: pod całym zdaniem są cztery części.
- [ ] Wybór całego zdania odznacza części i odwrotnie.
- [ ] Po trzech wyborach reszta jest zablokowana, a plan ma kolejność z tekstu.
