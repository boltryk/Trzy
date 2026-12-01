---
change_id: never-lose-dump
title: Nie tracę wpisanego tekstu — szkic zrzutu i tryb bez AI
status: archived
created: 2026-11-30
updated: 2026-12-01
archived_at: 2026-12-01T19:30:00Z
---

## Notes

S-03 z roadmapy M-1 (FR-004, FR-009, must-have): użytkownik odzyskuje niewysłany szkic zrzutu, a gdy uporządkowanie automatyczne jest niedostępne, zapisuje zrzut do ponowienia i ręcznie dodaje do 3 rzeczy na dziś (reguła 5).

Dwa przypadki z produkcji (29–30.11): przejście z `/` pod inny adres kasuje tekst i gotową propozycję (łatka: „Co wysyłamy do AI” w nowej karcie, PR #32), a po 409 zgody odświeżenie czyści pole (backlog). Pytanie badawcze: którymi drogami tekst i propozycja dziś giną, co już istnieje dla zapisu zrzutu bez AI, jakie wcześniejsze decyzje dotyczą szkicu i prywatności, i gdzie bezpiecznie trzymać szkic w przeglądarce telefonu.

Zamknięcie (1.12): ręczne kryteria 3.4–3.6 na telefonie autora ✅ (PR #34). Uwagi Karoliny z testu na produkcji (jedna główna akcja na ekranie zrzutu: zwinięte pole z „Popraw tekst”, bez drugiego „Uporządkuj” przy zgodzie, fokus na nagłówku wyniku) w PR #35 po przeglądzie w 3 porcjach, test na telefonie ✅. Do backlogu: dzielenie zrzutu bez AI (A/B/C) i podwójny przycisk w trybie bez AI.
