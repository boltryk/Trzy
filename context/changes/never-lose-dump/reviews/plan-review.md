<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Nie tracę wpisanego tekstu — szkic zrzutu i tryb bez AI

- **Plan**: context/changes/never-lose-dump/plan.md
- **Mode**: Deep (krok 3 w głównym kontekście: kilka plików, twierdzenia sprawdzone odczytem `proposal.ts`, `runPlan`, `day.ts`, `smoke.mjs`)
- **Date**: 2026-11-30
- **Verdict**: SOUND
- **Findings**: 0 critical, 1 warning, 2 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | WARNING |
| Blind Spots           | PASS    |
| Plan Completeness     | PASS    |

## Grounding

Grounding: 6/6 ścieżek ✓ (`DumpFlow.tsx`, `index.astro`, `Topbar.astro`, `plan-service.test.ts`, `AGENTS.md`, `backlog.md`; nowe: `draft.ts`, `fragments.ts`, `ManualPick.tsx`), symbole ✓ (`runPlan` bez zgody i limitu, 422 przy zerze pozycji; `normalize` = małe litery + białe znaki, więc fragment bez końcowej kropki nadal jest podciągiem zrzutu; `hasContent` = ≥ 3 znaki `\p{L}\p{N}`; `dayKey` tylko na `Intl`), brief↔plan ✓, Progress↔fazy ✓ (6/5/6). Kroki B w smoke: ręczny plan po „user B history shows nothing of user A”, więc istniejące „0 kart” B nie pęka.

## Findings

### F1 — Zod w szkicu wróci do paczki przeglądarki

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architectural Fitness
- **Location**: Faza 1, zmiany 1 i 3; Faza 2, zmiana 1
- **Detail**: Plan kazał parsować szkic schematem zod, a `draft.ts` importują wyspa `DumpFlow` i skrypt `Topbar.astro` — `astro/zod` wróciłby do paczki klienta (~25 KB po kompresji), co usunęliśmy w S-09. To samo grozi `fragments.ts` przy wartościowym imporcie z `proposal.ts`.
- **Fix**: Ręczny strażnik kształtu bez zod, tylko `import type`; kryterium 1.4 sprawdza brak zod w `dist/client/_astro`.
- **Decision**: FIXED

### F2 — DumpFlow rośnie o dwa nowe tryby w jednym pliku

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Lean Execution
- **Location**: Faza 2, zmiana 2
- **Detail**: `DumpFlow` ma ~265 linii i kilka stanów; szkic i wybór fragmentów w tym samym pliku utrudnią przegląd w porcjach.
- **Fix**: Wybór fragmentów jako `src/components/dump/ManualPick.tsx`; `DumpFlow` decyduje tylko, kiedy go pokazać.
- **Decision**: FIXED

### F3 — Ręczny plan przesłania wcześniejszy plan AI z tego dnia

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Faza 2 (zapis przez `/api/plan`)
- **Detail**: `/dzisiaj` pokazuje najnowszy zrzut dnia (`today-plan.ts:30-38`); ręczny plan wieczorem ukrywa poranny plan AI (zostaje w historii). Zachowanie jak przy drugim „Biorę to” (S-01), ale plan go nie wymieniał.
- **Fix**: Dopisane do Critical Implementation Details planu i Open Risks briefu jako akceptowane.
- **Decision**: FIXED

## Triage

| Decyzja | Ustalenia  |
| ------- | ---------- |
| Fixed   | F1, F2, F3 |

Werdykt po poprawkach: SOUND. Kandydat na lekcję: F1 powtarza wzorzec z S-09 (kod importowany przez wyspę bez zod).
