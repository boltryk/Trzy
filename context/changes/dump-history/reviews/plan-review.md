<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Historia zrzutów — przeglądanie, edycja i usuwanie

- **Plan**: context/changes/dump-history/plan.md
- **Mode**: Deep (krok 3 w głównym kontekście: zakres kilku plików, twierdzenia sprawdzone odczytem kodu)
- **Date**: 2026-11-29
- **Verdict**: SOUND
- **Findings**: 0 critical, 1 warning, 2 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | PASS    |
| Plan Completeness     | WARNING |

## Grounding

Grounding: 5/5 istniejących ścieżek ✓ (`api-request.ts`, `middleware.ts`, `Topbar.astro`, `AGENTS.md`, `smoke.mjs`; nowe: migracja, `dumps.ts`, `api/dumps/[id].ts`, `historia.astro`, `DumpHistory.tsx`), symbole ✓ (`handleJson(context, messages, handler(body, db, userId))` — `id` z `context.params` przez domknięcie; RLS `dumps_update_own`/`dumps_delete_own`; kaskada `items → dumps`; `items.status` z 4 wartościami), brief↔plan ✓, Progress↔fazy ✓ (6/5/6).

## Findings

### F1 — „Pokaż starsze” nie ma mechanizmu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 2, zmiana 1 (strona i wyspa)
- **Detail**: Plan mówi „„Pokaż starsze” dociąga kolejną stronę”, ale definiuje tylko `PATCH`/`DELETE`; nie ma ani endpointu listy, ani parametru strony. Implementujący musiałby zgadywać (nowy `GET /api/dumps`, czy link z parametrem).
- **Fix**: „Pokaż starsze” to zwykły link `/historia?before=<kursor>` renderowany po stronie serwera (bez nowego API, `GET` tylko czyta — lekcja nr 1).
- **Decision**: FIXED

### F2 — Kursor po samym `created_at` może zgubić zrzut przy remisie

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 1, zmiana 2 (`listDumps`)
- **Detail**: Kursor `created_at < before` pominie zrzut z identycznym `created_at` na granicy strony. Remis jest mało prawdopodobny (`now()` każdej transakcji), ale to ten sam wzorzec co wczorajsze F4 z przeglądu fazy 4 S-01 (sortowanie bez drugiego klucza).
- **Fix**: Kursor złożony `(created_at, id)`: `order by created_at desc, id desc`, warunek `(created_at, id) < (before_ts, before_id)`.
- **Decision**: FIXED

### F3 — „N spraw” w potwierdzeniu nie mówi, które pozycje liczyć

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 2, zmiana 1 (potwierdzenie usunięcia), D4
- **Detail**: Kaskada usuwa wszystkie pozycje zrzutu (`active`, `done`, `dismissed`, `archived`), a plan nie mówi, czy N i lista tytułów obejmują wszystkie statusy. Jeśli policzymy tylko aktywne, potwierdzenie zaniży to, co zniknie.
- **Fix**: N i lista tytułów obejmują wszystkie pozycje zrzutu, niezależnie od statusu — dokładnie to, co usunie kaskada.
- **Decision**: FIXED

## Triage

| Decyzja | Ustalenia  |
| ------- | ---------- |
| Fixed   | F1, F2, F3 |

Werdykt po poprawkach: SOUND.
