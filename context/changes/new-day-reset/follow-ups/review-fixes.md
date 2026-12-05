# Follow-upy z przeglądu implementacji S-05 (2026-12-05)

Źródło: `reviews/impl-review.md`.

- **F4 — grupa planu rozdzielona w zapytaniu poprzedniego planu.** Po „Weź na dziś” części pozycji grupa `(day_key, dump_id)` ma różne `planned_at`, więc komentarz „sortowanie trzyma grupę w jednym ciągu” w `loadDay` (`src/lib/today-plan.ts`) bywa fałszywy, a przy limicie 30 możliwa utrata pozycji w rzadkiej sekwencji (take A1 → plan tylko „Później” → take A2, A3). Naprawa: po wyborze najnowszej grupy doczytać ją po `(day_key, dump_id)`; test na atrapie PostgREST z `today-plan.test.ts`.
- **Minione twarde terminy ponad 20** (reszta F1): terminy na dziś są już osobnym zapytaniem bez limitu, ale minione ponad 20 nie są widoczne. Rozwiązać w S-06 (przegląd „Później”).
