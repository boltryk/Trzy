# Follow-upy z przeglądu implementacji S-05 (2026-12-05)

Źródło: `reviews/impl-review.md`.

- **F4 — grupa planu rozdzielona w zapytaniu poprzedniego planu.** Po „Weź na dziś” części pozycji grupa `(day_key, dump_id)` ma różne `planned_at`, więc komentarz „sortowanie trzyma grupę w jednym ciągu” w `loadDay` (`src/lib/today-plan.ts`) bywa fałszywy, a przy limicie 30 możliwa utrata pozycji w rzadkiej sekwencji (take A1 → plan tylko „Później” → take A2, A3). Naprawa: po wyborze najnowszej grupy doczytać ją po `(day_key, dump_id)`; test na atrapie PostgREST z `today-plan.test.ts`.
- **Minione twarde terminy ponad 20** (reszta F1): terminy na dziś są już osobnym zapytaniem bez limitu, ale minione ponad 20 nie są widoczne. Rozwiązać w S-06 (przegląd „Później”).
- **F2 — deduplikacja tytuł+termin (decyzja autora 5.12: zostaje).** `dueFromLater` ukrywa pozycję o tym samym tytule i terminie co pozycja w planie albo wcześniejsza w sekcji, także gdy pozycja w planie jest zrobiona. Cel: nie pokazywać dwa razy tego samego terminu zaproponowanego ponownie przez model. Koszt: dwie różne sprawy o identycznym tytule i dacie — widać jedną. Wrócić przy S-06 (widok wszystkich pozycji „Później”).
