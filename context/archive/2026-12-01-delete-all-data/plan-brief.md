# Usunięcie wszystkich danych — Plan Brief

> Full plan: `context/changes/delete-all-data/plan.md`

## What & Why

S-08 (FR-014, reguła 6): użytkownik jednym przyciskiem, z jednym potwierdzeniem, usuwa wszystkie swoje dane. Warunek przed pierwszym testerem i prawo do usunięcia danych (RODO).

## Starting Point

Dane leżą w 4 tabelach (`dumps`, `items`, `ai_runs`, `ai_consents`), każda z kaskadą z `auth.users`. RLS pozwala usunąć tylko część (bez `ai_runs` i konta), a `service_role` jest zakazany. Jest gotowe `clearAllDrafts` dla szkiców i wzorzec potwierdzenia z historii.

## Desired End State

Na stronie „Co wysyłamy do AI” jest sekcja „Usuń wszystkie dane” (link do niej także z historii). Po jednym potwierdzeniu znika konto i wszystko, co z nim związane, a także szkice w tej przeglądarce. Użytkownik widzi logowanie z napisem „Twoje dane zostały usunięte.”, a ponowne logowanie zakłada puste konto.

## Key Decisions Made

| Decision       | Choice                                             | Why (1 sentence)                                                            |
| -------------- | -------------------------------------------------- | --------------------------------------------------------------------------- |
| Zakres         | konto + wszystko (kaskada z `auth.users`)          | Naprawdę wszystkie dane, także e-mail, w jednej transakcji.                 |
| Mechanizm      | funkcja `delete_my_account()`, `security definer`  | Jedyna droga bez `service_role`; id tylko z `auth.uid()`.                   |
| Miejsce        | sekcja na `/zgoda` + link z `/historia`            | Jedno miejsce prywatności, bez nowej trasy i zatłoczonego paska.            |
| Nazwa linku    | „Co wysyłamy do AI” bez zmian                      | Treść zgody v1 cytuje tę nazwę; zmiana wymusiłaby ponowną zgodę wszystkich. |
| Po usunięciu   | logowanie z komunikatem (`?deleted=1`)             | Jasne potwierdzenie bez nowej strony.                                       |
| Limit 20/dzień | reset przez usunięcie konta akceptowany            | Kosztem jest utrata wszystkich danych.                                      |
| Dowód          | lokalny PG + smoke z użytkownikiem C i strażnikami | Baza sprawdzona przed ekranem; w CI pełna ścieżka na prawdziwym Supabase.   |

## Scope

**In scope:**

- migracja z `delete_my_account()`
- adapter, serwis z testami, `DELETE /api/account`
- sekcja z potwierdzeniem, link z historii, komunikat na logowaniu, `clearAllDrafts`
- kroki smoke dla użytkownika C, linia w `AGENTS.md`

**Out of scope:**

- zmiana nazwy linku i treści zgody
- `service_role`, wieloetapowe potwierdzenie, strona pożegnania
- szkice w innych przeglądarkach

## Architecture / Approach

Przycisk → `DELETE /api/account` → `handleJson` (401/415) → serwis → RPC `delete_my_account()` → `delete from auth.users where id = auth.uid()` → kaskada na 4 tabele → `signOut()` czyści ciasteczka → przeglądarka: `clearAllDrafts` → `/auth/signin?deleted=1`.

## Phases at a Glance

| Phase            | What it delivers                                    | Key risk                                              |
| ---------------- | --------------------------------------------------- | ----------------------------------------------------- |
| 1. Baza i API    | funkcja SQL sprawdzona lokalnie, endpoint z testami | `security definer` usuwający coś poza własnym kontem  |
| 2. Ekran i smoke | sekcja z potwierdzeniem, smoke z użytkownikiem C    | test „nic nie zostało” bez strażnika                  |
| 3. Produkcja     | migracja przed merge'em, test na testowym koncie    | merge przed migracją = 500 przy usuwaniu na produkcji |

**Prerequisites:** dostęp autora do SQL Editor produkcyjnego Supabase; drugi e-mail do testu.
**Estimated effort:** 1–2 sesje, 3 fazy.

## Open Risks & Assumptions

- Zakładamy, że w produkcyjnym Supabase właściciel migracji (`postgres`) może usuwać z `auth.users` (standardowo tak); próba lokalna tego nie dowodzi, dowodzi smoke na lokalnym Supabase w CI.
- Szkic w innej otwartej karcie może zostać zapisany ponownie przy jej zamknięciu; jest kluczowany id usuniętego konta, więc nikt go już nie zobaczy.

## Success Criteria (Summary)

- Jeden przycisk i jedno potwierdzenie usuwają konto, zrzuty, plany, licznik AI, zgodę i szkice.
- Po ponownym logowaniu konto jest puste, a cudze dane nietknięte.
- Na produkcji działa na testowym koncie, bez treści w logach.
