# Do S-05 z przeglądu implementacji S-04 (2026-12-03)

- **F1 — test filtra statusu w magazynie.** Test SQL na bazie: pozycja `dismissed` (albo `archived`) → `UPDATE … WHERE status IN ('active','done')` zwraca 0 wierszy; strażnik w tym samym przebiegu: pozycja `active` → 1 wiersz (lekcja nr 7). Potrzebny, gdy S-05 zacznie zapisywać inne statusy.
- **F5 — jeden typ statusu.** `ItemStatus` jest w `src/lib/items.ts` i `src/lib/today-undo.ts`; wydzielić do modułu bez zależności (np. `src/lib/item-status.ts`), żeby wyspa nie wciągała zod, a statusy się nie rozjechały.
