<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Kontrakt UI TRZY · Joyful Productivity

- **Plan**: context/changes/today-ui-contract/plan.md
- **Mode**: Deep
- **Date**: 2026-12-04
- **Verdict**: REVISE → SOUND (po triage: 5/5 FIXED)
- **Findings**: 0 critical · 2 warnings · 3 observations
- **Poprzedni przegląd** (wersja Calm Focus, F1–F6, wszystkie FIXED i przeniesione): w historii gita, commit `b41036a`.

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

18/18 paths ✓, `"signin page renders"` w `smoke.mjs:374` ✓, Progress ↔ kryteria 1:1 we wszystkich 5 fazach ✓, brief↔plan ✓. Weryfikacja kodu (jeden podagent, HEAD d8acd34): brak CSP (skrypt inline OK), `@fontsource-variable/inter@5.3.0` ma rodzinę `"Inter Variable"` i polskie znaki w `latin-ext` + `latin`, jedynym konsumentem `button.tsx` jest `SubmitButton.tsx` (jego klasy wygrywają przez `tailwind-merge`), pokrycie migracji 18 plików / 103 linie zgodne z planem, smoke nie łamie się od `<svg>` w karcie.

## Findings

### F1 — Jasna kolumna wewnątrz `html.dark` wyrenderuje się ciemno

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Blind Spots
- **Location**: Faza 1 (tokeny), kryteria 2.3, 3.5–3.6, 4.3 (zrzuty obu motywów, kitchen-sink)
- **Detail**: Tokeny jasne są tylko w `:root` (`global.css:6`), a zmienne CSS dziedziczą się w dół: `<div>` bez `.dark` wewnątrz `html.dark` dostaje ciemne wartości. Wariant `@custom-variant dark (&:is(.dark *))` (`global.css:4`) też łapie każdy element w jasnej kolumnie. Kitchen-sink „oba motywy obok siebie” i zrzut „jasny przez klasę na kontenerze” pokażą dwa razy ciemno.
- **Fix A ⭐ Recommended**: wyspa `.light` w tokenach — `:root, .light { …jasne, color-scheme: light }`, wariant `@custom-variant dark (&:where(.dark, .dark *):not(:where(.light, .light *)))`, a wyspa sama ustawia `bg-background text-foreground`.
  - Strength: jedna strona pokazuje oba motywy; to samo przyda się przy ręcznym przełączniku (backlog).
  - Tradeoff: bardziej złożony selektor wariantu (jeden poziom zagnieżdżenia).
  - Confidence: HIGH — `@theme inline` czyta `var(--x)` na elemencie, więc lokalny override działa.
  - Blind spot: `.dark` wewnątrz `.light` niewspierane (plan tego nie potrzebuje).
- **Fix B**: bez zmian w CSS — kitchen-sink z parametrem `?motyw=jasny|ciemny` ustawiającym klasę na `<html>` (dwa zrzuty zamiast kolumn).
  - Strength: zero ingerencji w tokeny.
  - Tradeoff: `Layout.astro` musi przyjąć motyw z propsa; oba motywy nie są widoczne naraz.
  - Confidence: HIGH.
  - Blind spot: przegląd ręczny wymaga przełączania adresu.
- **Decision**: FIXED (Fix A)

### F2 — Faza 2 zmienia pasek na 4 stronach, kryteria sprawdzają tylko `/dzisiaj`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Faza 2, kryterium 2.6
- **Detail**: `Topbar.astro` jest na `dzisiaj.astro:35`, `historia.astro:45`, `zgoda.astro:41`, `index.astro:30`. Nowe logo i nawigacja z pigułek pojawią się w PR A na `/`, `/historia`, `/zgoda`, a 2.6 sprawdza tylko `/dzisiaj`.
- **Fix**: dopisać do Overview fazy 2 i do kroku 2.6: pasek (logo, nawigacja, bieżąca strona) sprawdzony na `/`, `/historia`, `/zgoda` (na `/zgoda` żaden link nie jest bieżący).
- **Decision**: FIXED

### F3 — Waga fontu niedoszacowana

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Performance Considerations; kryterium 1.1
- **Detail**: Domyślny import ma 7 podzbiorów (ok. 218 KB w `dist`); przeglądarka pobiera dla polskiego tekstu `latin` + `latin-ext` ≈ 133 KB, nie „50–100 KB”. Serwowanie woff2 przez adapter Cloudflare niezweryfikowane buildem.
- **Fix**: poprawić liczby w Performance; w 1.1 dopisać sprawdzenie `inter-*.woff2` w `dist` po `npm run build`.
- **Decision**: FIXED

### F4 — Okrągłe pole wyboru: brakujące szczegóły kontraktu

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 2, „Wyspa”
- **Detail**: `peer-checked:` wymaga ikony po `input` w tej samej etykiecie (możliwe, `TodayList.tsx:54-65`); etykieta jest flexem, więc ikona potrzebuje `relative` na etykiecie i `absolute pointer-events-none`; po `appearance-none` stan `pending` musi mieć `peer-disabled:` (dziś tylko `disabled:cursor-wait`).
- **Fix**: dopisać `relative` / `absolute pointer-events-none` / `peer-disabled:` do kontraktu wyspy.
- **Decision**: FIXED

### F5 — Skrypt motywu musi stać przed arkuszami stylów

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 4, „Motyw według ustawień telefonu”
- **Detail**: Brak CSP (OK), ale klasa `.dark` ustawiona po załadowaniu arkuszy daje mrugnięcie. `Layout.astro:20` ma `<slot name="head" />`, używany przez `auth/confirm.astro:20-21`.
- **Fix**: w kontrakcie: skrypt jako pierwszy element `<head>` po `meta charset/viewport`, przed `<slot name="head" />` i arkuszami; uwaga, że przyszłe CSP wymaga nonce/hash.
- **Decision**: FIXED
