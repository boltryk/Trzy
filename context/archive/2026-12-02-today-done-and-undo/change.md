---
change_id: today-done-and-undo
title: Odhaczanie zrobionych pozycji w Dzisiaj i cofanie ostatniej akcji
status: archived
created: 2026-12-02
updated: 2026-12-03
archived_at: 2026-12-03T20:04:44Z
---

## Notes

S-04 z roadmapy (FR-010, FR-011). Wejście od autora: odhaczanie przez istniejący items.status ('active' ↔ 'done') zamiast nowej kolumny done_at (dwa źródła prawdy); done_at ewentualnie do rozważenia pod S-05 z constraintem spójności. „Cofnij” = jeden krok wstecz w UI (pasek „Zrobione · Cofnij”), wysyła poprzedni stan; nie pełny event log. Łagodny sygnał bez liczników/streaków (reguła 2). Sprawdzić, czy potrzebna migracja (np. RLS update na items, funkcja RPC) — jeśli tak, lekcja nr 8.

Weryfikacja na produkcji (3.12, telefon autora + `wrangler tail`): 2.3, 2.5, 2.6, 2.7, 3.3 ✅. 2.4 częściowo: plan dnia miał jedną pozycję na dziś, więc „A, B, Cofnij → tylko B” pokrywa test jednostkowy `today-undo.test.ts`, nie test ręczny. 2.2, 3.1, 3.2: wniosek z udanego deployu (`deploy` ma `needs: [ci, smoke]`). Uwagi z logu przed pierwszym testerem: `token_hash` w adresie `/auth/confirm`, limit maili Supabase (`over_email_send_rate_limit`, 429). Do S-05: test SQL, że filtr `status IN (active, done)` nie wskrzesza `dismissed`/`archived` (z pozytywnym strażnikiem).
