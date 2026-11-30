---
change_id: proposal-quality
title: Jakość propozycji — pora dnia, naturalna kolejność i jeden pierwszy krok
status: archived
created: 2026-11-29
updated: 2026-11-30
archived_at: 2026-11-30T19:51:04Z
---

## Notes

Znaleziska z testu S-01 na produkcji (28.11, Claude Haiku 5.5): (1) pierwszy krok bywa podwójny lub z alternatywą („Sprawdź rozkład autobusu lub kieruj samochód do mamy”, „Otwórz lodówkę i sprawdź…”); (2) o 23:30 ze zrzutu „spać / wstać / obiad” model dał „spać” i „obiad”, pomijając „wstać” — nie zna godziny ani naturalnej kolejności i zależności spraw. Decyzje autora: godzina w Warszawie może trafiać do modelu (doprecyzować regułę 6 w AGENTS.md); wariant B1 — „Dzisiaj” to reszta dnia do snu, sprawy po śnie trafiają do „Później”; B2 (wieczorny plan na jutro) jest w backlogu jako decyzja przed S-05.
