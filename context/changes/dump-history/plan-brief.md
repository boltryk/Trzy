# Historia zrzutów — Plan Brief

> Full plan: `context/changes/dump-history/plan.md`

## What & Why

S-07 (FR-005): użytkownik przegląda, poprawia i usuwa swoje zrzuty. To domyka CRUD w aplikacji — punkt bezpieczny certyfikacji przed 6.12 — i pierwszy raz sprawdza izolację danych (FR-002) na edycji i usuwaniu.

## Starting Point

Zrzuty powstają przy „Biorę to” (`create_plan`), ale nie ma ekranu, na którym można je zobaczyć. Baza ma już RLS dla `update` i `delete` na `dumps` oraz kaskadę `items → dumps`; brakuje kolumny `updated_at`.

## Desired End State

Na `/historia` użytkownik widzi swoje zrzuty od najnowszego (po 20), z tytułami spraw, które z nich powstały, i etykietą „edytowano”. Może poprawić tekst i usunąć zrzut po jawnym potwierdzeniu („Usunąć zrzut i 3 sprawy z niego?”). Cudzych zrzutów nie widzi i nie zmieni (404).

## Key Decisions Made

| Decision           | Choice                                              | Why (1 sentence)                                                        |
| ------------------ | --------------------------------------------------- | ----------------------------------------------------------------------- |
| Usunięcie (D1)     | Zrzut razem z jego pozycjami (kaskada)              | Zero zmian w schemacie, spójne z „usuń wszystko” (FR-014).              |
| Edycja (D2)        | Tylko tekst, pozycje bez zmian                      | Prosto; nic nie zmienia się w planie bez „Biorę to” (reguła 3).         |
| Zakres (D3)        | Wszystkie zrzuty, od najnowszego, po 20             | Pełne FR-005; brak „niewidocznych danych”.                              |
| Pozycje (D4)       | Pod zrzutem same tytuły                             | Użytkownik widzi, co usunie razem ze zrzutem.                           |
| Potwierdzenie (D5) | Dwa kroki w karcie, z liczbą spraw                  | Jedno świadome potwierdzenie, działa jedną ręką.                        |
| Nawigacja (D6)     | `/historia` w górnym pasku                          | Spójne z obecnymi trasami.                                              |
| Ponownie (D7)      | Bez „Uporządkuj ponownie” w S-07                    | Mniejszy zakres, brak duplikatów zrzutów.                               |
| `updated_at` (D8)  | Migracja + trigger + „edytowano”                    | Przejrzystość; baza, nie klient, ustawia datę.                          |
| Izolacja (D9)      | Smoke: B nie zmieni ani nie usunie zrzutu A (404)   | Prawdziwy test RLS na prawdziwym Supabase.                              |
| API (D10)          | `PATCH`/`DELETE /api/dumps/[id]` przez `handleJson` | Wzorzec z `/api/proposal` i `/api/plan`; żaden `GET` nie zmienia stanu. |

## Scope

**In scope:**

- Migracja `updated_at` z triggerem
- Serwis zrzutów i endpointy `PATCH`/`DELETE`
- Ekran `/historia` z edycją i usuwaniem, link w pasku, ochrona trasy
- Smoke z izolacją użytkownika B

**Out of scope:**

- „Uporządkuj ponownie”, edycja pozycji, ponowna walidacja `source_text`
- Filtrowanie, wyszukiwanie, ograniczenie do 14 dni
- „Usuń wszystkie dane” (S-08)

## Architecture / Approach

`/historia` (SSR, klient z sesją) → `listDumps` (20 zrzutów + tytuły pozycji jednym zapytaniem) → wyspa `DumpHistory` → `PATCH`/`DELETE /api/dumps/[id]` → `handleJson` → `updateDump`/`deleteDump` → Supabase z RLS (0 wierszy = 404) → trigger `updated_at`, kaskada `items`.

## Phases at a Glance

| Phase                | What it delivers                                        | Key risk                                                      |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------------------- |
| 1. Dane i API        | Migracja, serwis, endpointy, testy                      | Trigger musi działać tylko przy zmianie treści                |
| 2. Ekran historii    | `/historia` z edycją i usuwaniem w dwóch krokach        | Potwierdzenie musi jasno mówić, co zniknie                    |
| 3. Smoke i produkcja | Izolacja B na prawdziwej bazie, migracja przed merge'em | Merge przed migracją = błędy 500 na produkcji (lekcja z S-01) |

**Prerequisites:** S-01 na produkcji (zrobione).
**Estimated effort:** ~1–2 sesje.

## Open Risks & Assumptions

- Usunięcie zrzutu z twardym terminem usuwa termin — chroni tylko jawne potwierdzenie z liczbą spraw.
- Usunięcie najnowszego planu dnia przywraca wcześniejszy plan tego dnia (`latestPlan`) — akceptowane.
- Po edycji cytaty `source_text` pozycji mogą nie występować w tekście — akceptowane (D2).

## Success Criteria (Summary)

- Zrzut da się zobaczyć, poprawić i usunąć z telefonu, z jasnym potwierdzeniem.
- Użytkownik B dostaje 404 przy próbie zmiany lub usunięcia zrzutu A (smoke na prawdziwej bazie).
- Wdrożenie bez okna z błędami: migracja przed merge'em.
