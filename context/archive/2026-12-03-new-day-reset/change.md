---
change_id: new-day-reset
title: Nowy dzień o 4:00 bez zaległości (S-05, FR-012)
status: archived
created: 2026-12-03
updated: 2026-12-05
archived_at: 2026-12-05T08:13:59Z
---

## Notes

S-05 „nowy dzień o 4:00” (FR-012). W planie uwzględnić: decyzję o done_at, F2 z S-01 (twardy termin po drugim „Biorę to”), F1 i F5 z archive/2026-12-02-today-done-and-undo/follow-ups/review-fixes.md. Implementacja w piątek 4.12.

### Stan planowania (2026-12-03, wstrzymane przed /10x-ui)

- Złożoność MEDIUM, budżet 7 pytań (potwierdzony). Reset leniwy przy otwarciu, bez crona (prd.md:121, infrastructure.md:92).
- **Pytanie 1/7 — „rozpoczęte”** (decyzja autora): niezrobione pozycje z ostatniego planu poprzedniego dnia; na pustym `/dzisiaj` łagodna karta „Z wczoraj możesz kontynuować” (bez liczb), wybór do 3 i „Weź na dziś” przenosi je do „Dzisiaj” (`pick_count` +1, US-004).
- Zostały pytania 2–7: reguła 7 przy resecie (sekcja „Z terminem na dziś” już istnieje), F2 (starszy plan dnia), `done_at`, B2, F1 (forma testu — brak infrastruktury testów SQL), test granicy dnia.
- Kolejność (decyzja autora): najpierw `/10x-ui` (m2l5) dla `/dzisiaj`, nowa karta S-05 ma użyć jego kontraktu.
- **Pytanie 2/7 — powrót do „Później”** (decyzja autora 4.12, wariant B): bez zapisu przy otwarciu; „Później” liczone przy odczycie (jak widok SQL): `bucket = 'later'` albo (`bucket = 'today'`, `day_key` < dziś, `status = 'active'`). Zapis tylko przy „Weź na dziś” (reguła 3). Pozycje `is_hard` z terminem ≤ dziś trafiają przez tę regułę do sekcji „Z terminem na dziś” (reguła 7).
- **Pytanie 3/7 — F2** (decyzja autora 4.12, wariant A): ta sama reguła widoku: aktualny plan = najnowszy plan z dzisiejszego `day_key`; niezrobione pozycje `today` spoza niego (starszy plan dnia albo wcześniejszy dzień) liczą się jako „Później”. Bez zmian w `create_plan`.
- **Pytanie 4/7 — `done_at`** (decyzja autora 4.12, wariant A, wbrew rekomendacji B „nie teraz”): migracja `items.done_at timestamptz`; ustawia trigger w bazie (wzorzec `dumps_set_updated_at`): przejście na `done` → `now()`, wyjście z `done` → `null`, ręczna zmiana nadpisana. Istniejące zrobione pozycje: `null`. W UI nigdzie nie pokazywane (reguła 2). Migracja na produkcyjnym Supabase przed merge'em.
- **Pytanie 5/7 — B2** (decyzja autora 4.12): w S-05 wariant A — wieczorny plan rano wraca przez kartę „Z wczoraj możesz kontynuować” (1 dotknięcie). Autor chce B3 (granica dnia per użytkownik) jako **następny slice po S-05**; zakres zapisany w `context/research/backlog.md`.
- **Pytanie 6/7 — testy SQL** (decyzja autora 4.12, wariant A): pgTAP przez `npx supabase test db` (`supabase/tests/*.test.sql`), krok w jobie `smoke` na lokalnym Supabase. Zakres: trigger `done_at` (`done` → data, cofnięcie → `null`, ręczna zmiana nadpisana) i F1 (`dismissed` → 0 wierszy, strażnik `active` → 1 wiersz, lekcja 7). Lokalnie w sesji agenta brak Dockera: wynik tylko w CI.
- **Pytanie 7/7 — test granicy dnia** (decyzja autora 4.12, wariant A): Vitest na czystej funkcji widoku (wiersze + `day` jako tekst): wczorajszy plan → „Później” + karta kontynuacji, starszy plan dnia (F2) → „Później”, `is_hard` z terminem ≤ dziś → sekcja terminów, `done` nie wraca. Granica 3:59/4:00 już pokryta testami `dayKey`. Bez furtki zegara w kodzie produkcyjnym i bez Playwrighta.
