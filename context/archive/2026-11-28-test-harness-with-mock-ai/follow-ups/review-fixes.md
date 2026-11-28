# Działania po przeglądzie implementacji (do S-01 `first-sorted-day`)

Źródło: `reviews/impl-review.md` (2026-11-28). Do przeczytania przy `/10x-plan first-sorted-day`.

- **F1 (Fix A):** walidator propozycji przyjmuje bieżący dzień (`now` / `dayKey`, granica 4:00 Europe/Warsaw) jako parametr, a testy podają go jawnie. Powód: `REPORT` w `MockProvider` ma stały `due_date: "2026-11-29"`; reguły 1 i 7 („twardy termin na dziś lub jutro”) nie mogą zależeć od zegara przy uruchomieniu testu.
- **F3:** scenariusz `many-items` ma 20 pozycji z tym samym `source_text`. Jeśli walidator S-01 będzie sprawdzał duplikaty lub pokrycie pozycji, nadać pozycjom unikalne `source_text` (i rozszerzyć `SAMPLE_DUMP`).
