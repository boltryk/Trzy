<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Nowy dzień o 4:00 bez zaległości (S-05)

- **Plan**: context/changes/new-day-reset/plan.md
- **Mode**: Deep
- **Date**: 2026-12-04
- **Verdict**: SOUND (po triage: F1 Fix B, F2 FIXED)
- **Findings**: 0 critical · 1 warning · 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | WARNING |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | PASS    |

## Grounding

9/9 ścieżek ✓; `loadToday`/`loadDueFromLater` używa tylko `dzisiaj.astro` ✓; `ItemStatus` w `items.ts`, `today-undo.ts`, `items-store.ts` (zgodnie z F5) ✓; Progress ↔ kryteria 1:1 (6/5/8) ✓; brief↔plan ✓. Weryfikacja w głównym wątku (bez podagenta, mało miejsc): kryterium 2.3 utrzyma się — terminy mają `data-testid="due-item"`, a raport z pierwszego planu A odpada w deduplikacji tytuł+termin; remisy rozstrzygnięte (`planned_at desc, created_at desc, dump_id asc`); przejście przez 4:00 w trakcie smoke nie psuje fixture (kandydaci = najnowsza grupa sprzed dnia).

## Findings

### F1 — Jeden PR: dwie migracje produkcyjne i nowa infrastruktura przed uploadem

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Lean Execution
- **Location**: Implementation Approach / Phase 3
- **Detail**: Fazy są osobno commitowalne, ale idą w jednym PR przed uploadem 5.12. Faza 3 jest najbardziej ryzykowna (funkcja SQL z blokadą, endpoint, wyspa, smoke z psql, druga migracja), a fazy 1–2 same naprawiają błąd reguły 7 i F2.
- **Fix A ⭐ Recommended**: dwa PR — fazy 1–2, potem faza 3
  - Strength: naprawa reguły 7 szybciej na produkcji, jedna migracja; produkcja spójna, jeśli faza 3 nie zdąży.
  - Tradeoff: dwa przeglądy i dwa merge'e.
  - Confidence: HIGH — fazy 1–2 nie zależą od fazy 3.
  - Blind spot: None significant.
- **Fix B**: jeden PR jak w planie
  - Strength: jeden przegląd, S-05 w całości.
  - Tradeoff: wszystko albo nic przed uploadem.
  - Confidence: MEDIUM — zależy od tempa.
  - Blind spot: czas CI z pgTAP i smoke.
- **Decision**: FIXED via Fix B (decyzja autora: jeden PR, całość naraz; plan bez zmian)

### F2 — „Później” nie ma jeszcze ekranu

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Desired End State / What We're NOT Doing
- **Detail**: Widok „Później” istnieje tylko w logice (S-06 proposed). Po nowym „Biorę to” wczorajsze niezrobione pozycje bez twardego terminu nie są widoczne w UI aż do S-06.
- **Fix**: dopisać w „What We're NOT Doing” i handoffie; S-06 zaraz po B3 (backlog).
- **Decision**: FIXED
