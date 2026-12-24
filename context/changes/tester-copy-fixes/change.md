---
change_id: tester-copy-fixes
title: Teksty po uwagach Karoliny (S-10)
status: implemented
created: 2026-12-24
updated: 2026-12-24
---

## Plan i teksty (zaakceptowane przez autora 24.12.2026)

1. **Logowanie:** „Wpisz e-mail — wyślemy link do logowania. Za pierwszym razem utworzymy Ci konto.”
2. **Limit 3 w propozycji:** przy pełnym planie „Na dziś trzy, reszta poczeka w „Później”.”, przy mniejszym „Reszta poczeka w „Później”.” (`laterNote` w `src/lib/dump-view.ts`). Bez liczby odłożonych spraw (reguła 2).
3. **„Wyloguj”:** okno „Wylogować? Niedokończony tekst zniknie z tej przeglądarki.” z „Wyloguj” i „Zostaję”.
4. **Testy klikania:** „Zostaję” zachowuje tekst, „Wyloguj” wylogowuje i czyści szkic (`e2e/signout.spec.ts`).
5. **Nie wchodzi:** oznaczanie zrobionych w historii (S-13), zmiany w bazie i w danych dla AI.

## Decyzje w trakcie

- Okno to `<dialog>` z przeglądarki: samo blokuje tło, obsługuje Esc i oddaje fokus. Bez nowej biblioteki.
- Po otwarciu fokus jest na „Zostaję”, więc przypadkowy Enter nie kasuje tekstu.
- Przy pustym „Dzisiaj” nie ma nowego zdania: ekran ma już własne („Na dziś nic pilnego…”).
- Bez JavaScriptu przycisk wylogowuje od razu, jak dotąd.
