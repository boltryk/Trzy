# Odhaczanie i cofanie w „Dzisiaj” — Plan Brief

> Full plan: `context/changes/today-done-and-undo/plan.md`

## What & Why

S-04 (FR-010, FR-011): użytkownik odhacza zrobioną rzecz na `/dzisiaj` i widzi łagodny sygnał bez liczników. Może też cofnąć ostatnią akcję, bo powodem FR-011 jest pomyłkowe dotknięcie jedną ręką.

## Starting Point

`items.status` (`active`/`done`/…) i polityka RLS `items_update_own` już istnieją, ale nic ich nie zapisuje. `/dzisiaj` to czyste Astro, a `latestPlan` pokazuje tylko `active`, więc odhaczona rzecz by znikała.

## Desired End State

Każda pozycja na `/dzisiaj` ma pole wyboru. Odhaczona zostaje na miejscu, przekreślona, z delikatną animacją, a pasek „Zrobione · Cofnij” cofa ostatnią zmianę. Każdą pozycję można też odznaczyć polem. Po przeładowaniu zrobione z planu dalej są widoczne, a zrobione terminy z „Później” znikają.

## Key Decisions Made

| Decision              | Choice                                                                            | Why (1 sentence)                                                |
| --------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Zapis stanu           | `status` `active` ↔ `done`, bez `done_at`                                         | Jedno źródło prawdy, brak migracji; `done_at` rozstrzygnie S-05 |
| Widoczność zrobionych | Zostają, wyciszone                                                                | Po 3 odhaczeniach ekran nie wygląda jak „brak planu”            |
| Cofanie               | Pasek dla ostatniej akcji + odznaczanie polem                                     | Pasek ratuje pomyłkę, pole działa też później                   |
| Limit 3               | Odhaczenie nie zwalnia miejsca                                                    | Reguła 1 bez zmian; dodawanie to S-02                           |
| Sygnał                | Wyciszenie + delikatna animacja, wyłączona przy `prefers-reduced-motion`          | Odrobina przyjemności bez grywalizacji                          |
| Sekcja terminów       | Odhaczanie tak samo, zrobione widoczne do przeładowania                           | Bez `done_at` nie wiemy, kiedy odhaczono                        |
| Wszystko zrobione     | Brak osobnego komunikatu                                                          | „Brawo!” to ton grywalizacji (reguła 2)                         |
| Błąd zapisu           | Optymistycznie + powrót z łagodnym komunikatem                                    | Szybko na telefonie, uczciwy stan                               |
| API                   | `PATCH /api/items/[id]`, tylko `active`/`done`, 404 dla cudzych i innych statusów | Bliźniak PATCH zrzutu; brak „wskrzeszania” `dismissed`          |
| Testy                 | Vitest + smoke ze strażnikiem, bez Playwright                                     | Mieści się w terminie; luka e2e jak w S-03                      |

## Scope

**In scope:** endpoint i logika ze statusem, odczyt planu ze zrobionymi, wyspa `TodayList.tsx`, kroki smoke, dokumenty.

**Out of scope:** `done_at` i migracja, zwalnianie miejsca w limicie, serwerowa historia akcji, komunikat „wszystko zrobione”, Playwright, `/historia`.

## Architecture / Approach

`TodayList.tsx` (wyspa) → `PATCH /api/items/[id]` → `handleJson` → `setItemStatus` (zod) → `supabaseItemStore` (`UPDATE … WHERE id, user_id, status IN (active, done)`, RLS). Odczyt: `loadToday` → `latestPlan` (`active` + `done`).

## Phases at a Glance

| Phase                | What it delivers                            | Key risk                                                  |
| -------------------- | ------------------------------------------- | --------------------------------------------------------- |
| 1. Dane i API        | Endpoint + odczyt ze zrobionymi, testy unit | Wskrzeszenie innych statusów; pilnuje go filtr w `UPDATE` |
| 2. Wyspa na /dzisiaj | Pole, pasek Cofnij, animacja, błąd          | Kolejność stanu przy cofaniu odznaczenia                  |
| 3. Smoke i dokumenty | Przepływ i izolacja B w CI                  | Fałszywy sukces 404; pilnuje go strażnik (lekcja 7)       |

**Prerequisites:** brak; migracja niepotrzebna.
**Estimated effort:** jedna sesja, 3 fazy.

## Open Risks & Assumptions

- Kliknięcia w UI są bez testu automatycznego (brak Playwright) i sprawdzane ręcznie na telefonie.
- Jeśli S-05 będzie potrzebować czasu odhaczenia, `done_at` przyjdzie tam, z migracją przed merge'em.

## Success Criteria (Summary)

- Odhaczam, widzę spokojny sygnał i mogę cofnąć pomyłkę jednym dotknięciem.
- Po przeładowaniu zrobione z planu są dalej widoczne, bez liczników.
- Drugi użytkownik nie zmieni mojej pozycji (404 w smoke, ze strażnikiem).
