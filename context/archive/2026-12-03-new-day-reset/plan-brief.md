# Nowy dzień o 4:00 bez zaległości (S-05, FR-012) — Plan Brief

> Full plan: `context/changes/new-day-reset/plan.md`

## What & Why

Po granicy dnia (4:00 Europe/Warsaw) „Dzisiaj” startuje puste, a niezrobione pozycje wracają do „Później” bez śladu zaległości (FR-012, reguła 2). Rozpoczęte wczoraj można łagodnie wziąć z powrotem: karta „Z wczoraj możesz kontynuować” i przycisk „Weź na dziś”. Przy okazji domykamy F2 z S-01 (twardy termin ze starszego planu dnia znikał z widoku) oraz F1 i F5 z S-04.

## Starting Point

Dziś „Dzisiaj” to najnowszy plan z bieżącego `day_key` (`src/lib/today-plan.ts:34-67`). Wczorajsze niezrobione pozycje zostają w bazie jako `today` z wczorajszą datą i nie widać ich nigdzie. Sekcja „Z terminem na dziś” czyta tylko `bucket='later'`. W repo nie ma testów SQL, `ItemStatus` jest zdefiniowany dwa razy, a `pick_count` i `done_at` nie są używane.

## Desired End State

Rano `/dzisiaj` jest puste. Jeśli wczorajszy plan ma niezrobione pozycje, widać kartę sky z polami wyboru (do 3), „Weź na dziś” i „Wpisz, co masz w głowie”. Po „Weź na dziś” wybrane pozycje są planem dnia. Twarde terminy spoza bieżącego planu są w „Z terminem na dziś”. Zrobione pozycje nie wracają. `done_at` ustawia baza, ale w UI go nie widać. pgTAP, Vitest i smoke pilnują nowych reguł w CI.

## Key Decisions Made

| Decyzja              | Wybór                                                                                                                       | Dlaczego                                                                                                    | Źródło        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------- |
| Rozpoczęte           | niezrobione „today” z ostatniego planu sprzed dziś; karta na pustym `/dzisiaj`, wybór do 3, „Weź na dziś” (`pick_count` +1) | łagodny powrót bez winy, człowiek wybiera                                                                   | change.md (1) |
| Powrót do „Później”  | liczony przy odczycie jak widok SQL, bez zapisu przy otwarciu                                                               | lekcja nr 1, brak crona                                                                                     | change.md (2) |
| F2                   | aktualny plan = najnowszy plan dnia; reszta „today” to „Później”, `create_plan` bez zmian                                   | jedna reguła dla wczoraj i starszego planu dnia                                                             | change.md (3) |
| `done_at`            | kolumna + trigger (wzorzec `dumps_set_updated_at`), w UI niewidoczny                                                        | ślad danych bez nacisku na użytkownika                                                                      | change.md (4) |
| Wieczorny plan (B2)  | obsługuje go karta kontynuacji; B3 osobno                                                                                   | 1 dotknięcie rano                                                                                           | change.md (5) |
| Testy SQL            | pgTAP `supabase test db` w jobie `smoke` (trigger, F1)                                                                      | test na prawdziwej bazie                                                                                    | change.md (6) |
| Test granicy dnia    | Vitest na czystej funkcji widoku z `day` jako tekstem                                                                       | bez furtki zegara                                                                                           | change.md (7) |
| Tożsamość planu dnia | nowa kolumna `items.planned_at`; plan = grupa `(day_key, dump_id)` z najnowszym `planned_at`                                | przeniesione pozycje mają stare `created_at`; bez tego przegrałyby z dzisiejszym planem bez pozycji „today” | Plan          |
| Zapis „Weź na dziś”  | funkcja SQL `take_for_today` (RLS, jedna transakcja, blokada, 404/409) + `POST /api/items/take`                             | reguła 1 i własność sprawdzone w bazie, odporność na dwa kliknięcia                                         | Plan          |
| Kandydaci a terminy  | twardy termin ≤ dziś tylko w sekcji terminów, nie w karcie                                                                  | jedna pozycja w jednym miejscu                                                                              | Plan          |
| Zaznaczenie domyślne | nic nie jest zaznaczone                                                                                                     | reguła 3: wybór należy do człowieka                                                                         | Plan          |
| Smoke a zegar        | fixture `psql` przesuwa plan C o dzień (tylko CI)                                                                           | bez furtki zegara w aplikacji                                                                               | Plan          |

## Scope

**In scope:** migracje `done_at` + trigger + `planned_at` i `take_for_today`; F5 (`src/lib/item-status.ts`); pgTAP i krok CI; czysta funkcja widoku dnia i `loadDay`; karta kontynuacji, endpoint, stany na `/dev/dzisiaj-stany`; smoke z izolacją B; `AGENTS.md` i handoff.

**Out of scope:** cron i zapis przy otwarciu; zmiany w `create_plan`; widok „Później” i archiwizacja (S-06); B3; `done_at` w UI; zmiana `laterTitles` i zgody; Playwright; `/historia`.

## Architecture / Approach

Analogia ETL: faza 1 to kolumny i trigger audytowy, faza 2 to „widok” liczony przy każdym odczycie (`dayView(rows, day)` → plan, terminy, kandydaci), faza 3 to procedura składowana z regułami jakości (`take_for_today`) i cienki endpoint. Odczyt: 3 zapytania przez RLS (dzień, terminy, poprzedni plan) → jedna czysta funkcja → strona. Zapis: karta → `POST /api/items/take` → RPC → przeładowanie `/dzisiaj`.

## Phases at a Glance

| Faza                                         | Co daje                                                                   | Główne ryzyko                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1. Dane (`done_at`, `planned_at`, F5, pgTAP) | kolumny, trigger, jeden typ statusu, testy SQL w CI                       | testy SQL tylko w CI (brak Dockera w sesji)                     |
| 2. Widok dnia                                | reguła „Później” przy odczycie, F2, kandydaci; terminy z wczoraj widoczne | rozjazd TS ↔ SQL w „najnowszym planie”                          |
| 3. „Weź na dziś”                             | funkcja SQL, endpoint, karta sky, stany, smoke, dokumenty                 | fixture `psql` w CI; test na telefonie dopiero następnego ranka |

**Prerequisites:** `npm ci`; dostęp autora do SQL Editora produkcyjnego Supabase (dwie migracje przed merge'em).
**Estimated effort:** ok. 1 dzień w 3 fazach, jeden PR; ręczne sprawdzenie na produkcji rano po wdrożeniu.

## Open Risks & Assumptions

- R1 (D1): przy pustym planie karta jest nad „Z terminem na dziś”, a tekst „Na dziś nie masz jeszcze planu.” zostaje bez zmian. Ewentualna zmiana tekstu należy do autora.
- R2: po kilkudniowej przerwie kandydaci pochodzą sprzed kilku dni, a nagłówek mówi „Z wczoraj”.
- R3: `laterTitles` nie obejmuje pozycji, które wróciły z planu. Zmiana oznacza zmianę danych dla modelu i zgody, więc trafia do backlogu, nie do S-05.
- R4: smoke zależy od `psql` i `DB_URL` w CI (zapas: `docker exec`).
- R5: lustro TS ↔ SQL, chronione wspólnymi przypadkami testowymi.

## Success Criteria (Summary)

- Rano „Dzisiaj” jest puste, bez zaległości i liczników. Wczorajsze niezrobione da się wziąć z powrotem jednym dotknięciem.
- Twardy termin nigdy nie znika z widoku (reguła 7, F2), a „Dzisiaj” nigdy nie ma więcej niż 3 pozycji (reguła 1, w kodzie i w bazie).
- CI zielone z pgTAP, Vitest i smoke. Obie migracje na produkcji przed merge'em.
