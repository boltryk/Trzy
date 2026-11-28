<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Pierwszy uporządkowany dzień

- **Plan**: context/changes/first-sorted-day/plan.md
- **Scope**: Phase 2 of 5
- **Reviewed phases**: 2
- **Date**: 2026-11-28
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 3 observations

Przegląd bez subagentów (diff `8fa6f37..6c95580`, 12 plików). Dowody: bramki ponowione lokalnie, CI w #25 zielone, dwie sondy (tymczasowy test, usunięty).

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Grounding

- 6/6 punktów „Changes Required” zrealizowanych; pliki planu = pliki diffu.
- Odstępstwa opisane w commicie `6c95580`: `isDueByTomorrow` (decyzja autora: miniony twardy termin ma pierwszeństwo), brak domyślnego modelu, uproszczony schemat JSON dla modelu.
- Wzorce: zod z `astro/zod` ✓, testy obok kodu ✓, etykieta logu `ai.openrouter.failed` jak `auth.signin.failed` (#15) ✓, `eslint-disable-next-line no-console` z uzasadnieniem jak w `src/pages/api/auth/*` ✓.
- Bramki: `npm test` 47/47, `npm run lint`, `npx astro check` (0 błędów), `npm run build` — PASS; break-check 4/4 przy implementacji. 2.5 potwierdzone przez autora.

## Findings

### F1 — Jedna wadliwa pozycja odrzuca całą propozycję

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/proposal.ts:38-43, 68-79
- **Detail**: Schemat sprawdza tablicę jako całość, więc pozycja z `due_date: "jutro"` albo pustym `next_action` daje `InvalidProposalError` dla wszystkich pozycji (sonda: 1 poprawna + 1 z `"jutro"` → `InvalidProposalError`). Schemat wysyłany modelowi nie ma `pattern`, więc taka data jest realna. Dla użytkownika to „coś poszło nie tak” zamiast 2 z 3 dobrych pozycji. Plan opisuje to zachowanie („błąd schematu → wyjątek”), więc to luka planu.
- **Fix A ⭐ Recommended**: Ścisła koperta (`{ items: [...] }`, ≤ 30) zostaje, ale każdą pozycję walidować osobno; wadliwe wliczać do `rejected`, jak pozycje bez pokrycia.
  - Strength: Reguła 4 dalej spełniona (każda pozycja przechodzi schemat), a użytkownik dostaje to, co da się uratować.
  - Tradeoff: `rejected` miesza dwa powody odrzucenia (schemat i pokrycie); w `ai_runs` bez rozróżnienia.
  - Confidence: HIGH — zmiana lokalna w `parse`, testy schematu do przepisania z „wyjątek” na „rejected”.
  - Blind spot: Nie znamy jeszcze częstości takich błędów u prawdziwego modelu (faza 5).
- **Fix B**: Zostawić ściśle według planu.
  - Strength: Prostsze; zła odpowiedź jest od razu widoczna jako błąd.
  - Tradeoff: Jedna literówka modelu kosztuje użytkownika całe uporządkowanie i jedno z 20 dziennych podejść.
  - Confidence: MED — zależy od jakości modelu.
  - Blind spot: j.w.
- **Decision**: FIXED (Fix A) — koperta ściśle, pozycje osobno; wadliwe do `rejected`; test „wadliwa pozycja … poprawna zostaje” (5 przypadków), break-check czerwony

### F2 — Bardzo krótki `source_text` przechodzi pokrycie

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/proposal.ts:85
- **Detail**: `source_text: "."` (albo „do”) występuje w prawie każdym zrzucie, więc wymyślona pozycja przechodzi regułę 4 (sonda: `today: 1, rejected: 0`). Reguła jest spełniona literalnie, nie co do intencji.
- **Fix**: Wymagać, żeby `normalize(source_text)` miał co najmniej 3 znaki niebędące interpunkcją; krótsze → `rejected`.
- **Decision**: FIXED — `MIN_SOURCE_CHARS = 3` liter lub cyfr; „.”, „do”, „ ? ! ” odrzucone, „ZUS” przechodzi; break-check czerwony

### F3 — Mock `valid` działa tylko na `SAMPLE_DUMP`

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/lib/ai/index.ts:15
- **Detail**: `getProvider()` z `AI_PROVIDER=mock` zwraca stałe pozycje cytujące `SAMPLE_DUMP`. Smoke (faza 5) i ręczny test na telefonie (4.5) muszą wkleić `SAMPLE_DUMP`; inny tekst da puste listy (wszystko `rejected`), co wygląda jak błąd.
- **Fix**: Zapisać w `follow-ups/review-fixes.md`: smoke i krok 4.5 wklejają `SAMPLE_DUMP`; w smoke sprawdzać `rejected: 0`.
- **Decision**: FIXED — warunek dla kroku 4.5 i smoke w `follow-ups/review-fixes.md`

### F4 — Niepoprawny JSON w odpowiedzi 200 logowany jako „network”

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/ai/openrouter-provider.ts:76-92
- **Detail**: Gdy `response.json()` rzuci przy statusie 200, `catch` loguje `{ code: "network" }` i ponawia. Kod w logu wprowadza w błąd przy diagnozie w `wrangler tail`.
- **Fix**: Parsować treść w osobnym `try` i logować `{ status: 200, code: "bad_response" }`.
- **Decision**: FIXED — osobny `try` na `response.json()`, log `{ status, code: "bad_response" }`; test i break-check czerwony
