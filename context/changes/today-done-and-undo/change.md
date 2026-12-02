---
change_id: today-done-and-undo
title: Odhaczanie zrobionych pozycji w Dzisiaj i cofanie ostatniej akcji
status: plan_reviewed
created: 2026-12-02
updated: 2026-12-02
archived_at: null
---

## Notes

S-04 z roadmapy (FR-010, FR-011). Wejście od autora: odhaczanie przez istniejący items.status ('active' ↔ 'done') zamiast nowej kolumny done_at (dwa źródła prawdy); done_at ewentualnie do rozważenia pod S-05 z constraintem spójności. „Cofnij” = jeden krok wstecz w UI (pasek „Zrobione · Cofnij”), wysyła poprzedni stan; nie pełny event log. Łagodny sygnał bez liczników/streaków (reguła 2). Sprawdzić, czy potrzebna migracja (np. RLS update na items, funkcja RPC) — jeśli tak, lekcja nr 8.
