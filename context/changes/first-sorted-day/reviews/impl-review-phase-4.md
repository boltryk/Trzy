<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Pierwszy uporządkowany dzień — zrzut, „Uporządkuj”, „Biorę to”, „Dzisiaj”

- **Plan**: context/changes/first-sorted-day/plan.md
- **Scope**: Phase 4 of 5
- **Reviewed phases**: 4
- **Date**: 2026-11-28
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | WARNING |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kryteria automatyczne uruchomione przy przeglądzie: `npm run lint` PASS, `npx astro check` 0 błędów, `npm run build` PASS, `npm test` 78/78; job `smoke` zielony w PR (20/20 kroków, `ecaec10`, ostatnio `44472f2`). Ręczne: 4.6 odhaczone z dowodem (zrzuty ekranu `/`, poprawka `a39dbb6`); 4.5 nieodhaczone, przeniesione do 5.5 decyzją autora (opisane w Progress).

## Findings

### F1 — Najnowszy plan bez pozycji „today” wskrzesza starszy plan

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/today-plan.ts:21-28, :40-48
- **Detail**: `loadToday` filtruje `bucket = today` i `status = active`, a dopiero potem `latestPlan` wybiera `dump_id` najnowszego wiersza. Plan, w którym wszystko trafiło do „Później”, jest poprawny (`proposal.ts:116-118`, `plan-service.ts:149` odrzuca tylko obie puste listy). Wtedy `/dzisiaj` pokazuje 3 pozycje z wcześniejszego planu dnia, choć użytkownik właśnie zatwierdził „Na dziś nic pilnego”. Ten sam efekt pojawi się w S-04, gdy pozycje dostaną status `done`. Dodatkowo sortowanie samym `created_at` nie ma drugiego klucza (remis między planami — mało prawdopodobny, ale niedeterministyczny).
- **Fix**: Najnowszy plan dnia wyznaczać po wszystkich pozycjach `day_key` (bez filtra `bucket`/`status`, `order created_at desc, dump_id`, `limit 1`), potem pobrać `today` + `active` tylko z tego `dump_id`; test jednostkowy „najnowszy plan bez today → pusta lista”.
  - Strength: Usuwa błąd u źródła i działa także po S-04 (odhaczanie); determinizm dzięki drugiemu kluczowi.
  - Tradeoff: Drugie zapytanie do bazy na wejście w `/dzisiaj` (indeks `(user_id, day_key)` już jest).
  - Confidence: HIGH — przypadek potwierdzony w walidatorze i `runPlan`.
  - Blind spot: Smoke z mockiem nie umie wygenerować planu bez „today” (scenariusz `valid` ma 3 na dziś); pokrycie tylko testem jednostkowym.
- **Decision**: FIXED — `ffdf743` (jedno zapytanie po wszystkich pozycjach dnia, `order created_at, dump_id`; test F1 pada na starej logice)

### F2 — Twardy termin ze starszego planu dnia znika z „Dzisiaj” bez śladu

- **Severity**: ⚠️ WARNING
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Safety & Quality
- **Location**: src/lib/today-plan.ts:21-28
- **Detail**: Po drugim „Biorę to” tego samego dnia pozycja `is_hard` z pierwszego planu nie jest widoczna w „Dzisiaj” ani w „Później” (zostaje `bucket = today` w bazie). Luka jest opisana w `follow-ups/review-fixes.md` (wariant A), ale dla użytkownika to ciche zniknięcie terminu — wbrew intencji reguły 7.
- **Fix A ⭐ Recommended**: Zapisać rozstrzygnięcie jako warunek przed pierwszym testerem (obok S-09 i `token_hash`) i przypiąć do S-02 albo resetu dnia.
  - Strength: Bez dodatkowego kodu przed terminem; ryzyko dotyczy tylko drugiego planu tego samego dnia z twardym terminem.
  - Tradeoff: Do czasu rozwiązania autor (jedyny użytkownik) może zgubić termin z porannego planu.
  - Confidence: MED — zależy od tego, jak często robi się dwa plany dziennie.
  - Blind spot: Nie wiemy, czy testerzy będą robić kilka zrzutów dziennie.
- **Fix B**: Tymczasowo w `/dzisiaj` dołożyć aktywne pozycje `is_hard` ze starszych planów dnia ponad limit 3 albo osobną sekcją.
  - Strength: Termin nigdy nie znika z widoku.
  - Tradeoff: Narusza „najwyżej 3 w Dzisiaj” (reguła 1) albo wymaga nowego elementu UI spoza planu.
  - Confidence: MED — prosty kod, ale konflikt reguł 1 i 7 wymaga decyzji produktowej.
  - Blind spot: Interakcja z przyszłym S-02 (przenoszenie z potwierdzeniem).
- **Decision**: FIXED via Fix A — warunek przed pierwszym testerem zapisany w `follow-ups/review-fixes.md` (przypięty do S-02 / resetu dnia)

### F3 — Po „Wstecz” z /dzisiaj przyciski zostają zablokowane

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/dump/DumpFlow.tsx:83-91
- **Detail**: Po udanym zapisie `status` zostaje `"saving"` przed `location.assign`. Gdy przeglądarka przywróci stronę z pamięci podręcznej wstecz/dalej (bfcache), „Uporządkuj” i „Biorę to” są wyłączone do przeładowania strony.
- **Fix**: Nasłuchiwać `pageshow` z `event.persisted` i przywracać `status = "idle"`.
- **Decision**: FIXED — `e5a4c46` (`pageshow` z `persisted` → `idle`; sprawdzone w przeglądarce headless)

### F4 — Plan nie opisuje dodatków fazy 4

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: context/changes/first-sorted-day/plan.md (Phase 4)
- **Detail**: Poza listą zmian planu: polski `Topbar.astro` (bez e-maila — korzystne), kroki smoke „signin page renders” i „today renders”, krok „/dzisiaj pokazuje tytuły” wyprzedzający 5.1, `today-plan.ts` (wariant A). Wszystkie nieszkodliwe i uzgodnione z autorem w rozmowie, ale plan jako źródło prawdy o nich nie wie; faza 5 może zdublować krok smoke.
- **Fix**: Dopisać do fazy 4 krótki aneks „Zrobione dodatkowo” i w fazie 5 zaznaczyć, że krok z tytułami w `/dzisiaj` już jest (zostaje izolacja A/B).
- **Decision**: FIXED — aneks „Zrobione dodatkowo” w fazie 4 i uwaga w kroku 1 fazy 5 (`plan.md`)

### F5 — Nazwa kroku smoke obiecuje więcej, niż sprawdza

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs (krok „today shows 3 items of the latest plan”)
- **Detail**: Oba zapisy planu mają ten sam `SAMPLE_DUMP` i te same tytuły, więc krok dowodzi limitu 3 (nie 6), a nie tego, że widać _najnowszy_ plan. To drugie sprawdza tylko test jednostkowy.
- **Fix**: Zmienić nazwę kroku na „today shows 3 items, not 6 after two plans”.
- **Decision**: FIXED — krok nazwany „today shows 3 items, not 6 after two plans”

## Triage

| Decyzja         | Ustalenia                                                            |
| --------------- | -------------------------------------------------------------------- |
| Fixed           | F1 (`ffdf743`), F3 (`e5a4c46`), F4, F5                               |
| Fixed via Fix A | F2 — warunek przed pierwszym testerem w `follow-ups/review-fixes.md` |
