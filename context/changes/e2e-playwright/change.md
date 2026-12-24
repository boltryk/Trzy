---
change_id: e2e-playwright
title: Testy klikania w przeglądarce (F-02)
status: implemented
created: 2026-12-24
updated: 2026-12-24
---

## Plan (zaakceptowany przez autora 24.12.2026)

1. `@playwright/test`, tylko Chromium, ekran wielkości telefonu.
2. Trzy testy: od zrzutu do „Dzisiaj”, odhaczenie i „Cofnij” po odświeżeniu, rozwinięcie „Później”.
3. W CI w zadaniu `smoke`, na tej samej testowej bazie i z udawanym AI. Czerwony test blokuje wdrożenie (`deploy` ma `needs: [ci, smoke]`).
4. Bez Safari, testów wyglądu i zmian w kodzie aplikacji.

## Decyzje w trakcie

- **Wersja 1.66.0**, przypięta dokładnie. Wydanie 1.66.1 miało w dniu zmiany niecały tydzień.
- **Bez powtórek (`retries: 0`)**: test, który przechodzi za drugim razem, ma być widoczny.
- **Bez `trace`, nagrań i zrzutów**: repo jest publiczne, a zapis sesji zawiera ciasteczko logowania.
- **Testy czekają na uruchomienie wysp** (`islandsReady`): przed hydratacją kliknięcie trafia w sam HTML.

## Sprawdzone przed CI

Na buildzie produkcyjnym z atrapą Supabase i skrzynki (brak Dockera na maszynie; atrapa poza repo): 3/3, 45/45 przy 15 powtórkach. Sześć celowych uszkodzeń aplikacji, każde złapane: wyspa bez JavaScriptu, „Cofnij” ze złym statusem, „Później” rozwinięte od razu, odhaczenie bez zapisu, szkic nieczyszczony po „Biorę to”, martwy przycisk „Uporządkuj”.

Prawdziwy Supabase i RLS: tylko w CI.
