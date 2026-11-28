<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Testy jednostkowe i podstawiana propozycja AI

- **Plan**: context/changes/test-harness-with-mock-ai/plan.md
- **Scope**: Full plan (po fakcie, kod w `main` od #23)
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-11-28
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 1 observation

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Evidence

- Zakres: `git diff 8944654 1a91ca7` (13 plików). Każdy plik z „Changes Required” jest w diffie; poza planem tylko artefakty zmiany (`context/changes/...`) i status w roadmapie.
- Automatyczne na `main` @ `1a91ca7`: `npm test` 9/9, `npm run lint` czysto, `npx astro check` 0 błędów, `npm run build` OK, `vitest` 5.1.2, `npm test` w `ci.yml:23`, brak tymczasowego testu w `src/`.
- Ręczne: 1.6, 2.4, 3.4, 3.5 potwierdzone przez autora w rozmowie 2026-11-28.
- `AGENTS.md`: poza planem poprawione też zdanie „`AIProvider` jeszcze nie istnieje” (ta sama sekcja, zgłoszone autorowi przy fazie 2).

## Findings

### F1 — Stała data w danych mocka zestarzeje się jutro

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/ai/mock-provider.ts:31
- **Detail**: Pozycja `REPORT` ma `due_date: "2026-11-29"`. Reguła 1 i 7 (S-01) zależą od „twardy termin na dziś lub jutro”; jeśli walidator S-01 porówna tę datę z bieżącą datą, testy na scenariuszu `valid` zmienią wynik po 2026-11-30 bez żadnej zmiany w kodzie.
- **Fix A ⭐ Recommended**: Zapisać w planie S-01 wymaganie: walidator dostaje bieżącą datę (`now`/`dayKey`) jako parametr, a testy podają ją jawnie
  - Strength: Testy deterministyczne niezależnie od dnia uruchomienia; zgodne z granicą dnia 4:00 Europe/Warsaw z `AGENTS.md`.
  - Tradeoff: Jeden parametr więcej w API walidatora.
  - Confidence: HIGH — standardowy sposób testowania logiki zależnej od czasu.
  - Blind spot: S-01 nie jest jeszcze zaplanowany.
- **Fix B**: Wyliczać `due_date` w mocku względem bieżącej daty
  - Strength: Mock zawsze „jutro”.
  - Tradeoff: Mock przestaje być deterministyczny; test zależy od zegara i strefy czasowej.
  - Confidence: MEDIUM — działa, ale przesuwa problem do testów.
  - Blind spot: Granica dnia 4:00 i strefa czasowa runnera CI.
- **Decision**: FIXED (Fix A: wymaganie dla S-01 w follow-ups/review-fixes.md)

### F2 — Imię kota autora w danych testowych w publicznym repo

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/ai/mock-provider.ts:11, :42, :44
- **Detail**: `SAMPLE_DUMP` zawiera „Kupić karmę dla Sadika” — prywatny szczegół autora, dodany przez agenta bez pytania, w publicznym repozytorium. Duch reguły 6 (prywatność) i zasady, że agent nie upublicznia danych autora.
- **Fix**: Zamienić na neutralne „Kupić karmę dla kota” we wszystkich trzech miejscach.
- **Decision**: DISMISSED (autor akceptuje imię kota w danych testowych)

### F3 — `many-items` ma 20 pozycji z tym samym `source_text`

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/ai/mock-provider.ts:66-72
- **Detail**: Wszystkie 20 pozycji kopiuje `source_text` z `CAR`. Wystarcza do testu liczności, ale gdy S-01 doda deduplikację lub sprawdzanie pokrycia, scenariusz może dać mylący wynik.
- **Fix**: Odnotować w planie S-01; zmienić dane `many-items` dopiero, gdy walidator będzie sprawdzał duplikaty.
- **Decision**: FIXED (odnotowane dla S-01 w follow-ups/review-fixes.md)
