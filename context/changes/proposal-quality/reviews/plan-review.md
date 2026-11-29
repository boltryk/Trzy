<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Jakość propozycji — pora dnia, naturalna kolejność i jeden pierwszy krok

- **Plan**: context/changes/proposal-quality/plan.md
- **Mode**: Deep (krok 3 wykonany w głównym kontekście, bez podagenta: zakres 9 plików, twierdzenia sprawdzone `grep`-em i odczytem kodu)
- **Date**: 2026-11-29
- **Verdict**: REVISE
- **Findings**: 0 critical, 2 warnings, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | WARNING |
| Blind Spots           | WARNING |
| Plan Completeness     | PASS    |

## Grounding

Grounding: 9/9 ścieżek do zmiany istnieje (+ `src/lib/ai/prompt.test.ts` jako nowy), 4/4 symbole ✓ (`buildMessages` wołany tylko w `openrouter-provider.ts:49` — plan podaje :48, różnica jednej linii; `validateProposal`; `MAX_TODAY`; „Pierwszy krok:” tylko w `DumpFlow.tsx:47` i `dzisiaj.astro:51`), `/dzisiaj` sortuje po `position` (`today-plan.ts:35`) ✓, `next_action` max 300 znaków mieści pełne zdanie ✓, brief↔plan ✓, Progress↔fazy ✓ (5/5/7).

## Findings

### F1 — Walidator może rozdzielić parę zależnych spraw, którą model trzymał razem

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Blind Spots
- **Location**: Faza 2 (reguła D2) i Faza 1 (walidator)
- **Detail**: D2 („obie albo żadna”) egzekwuje tylko prompt. Walidator dokłada do „Dzisiaj” pilne twarde terminy z dowolnej listy, także z `bucket: "later"` (`proposal.ts:108–118`), i obcina do 3. Jeśli model da na dziś 3 pozycje, w tym parę „wstać → obiad”, a twardy termin do jutra wrzuci do „later”, walidator wypchnie ostatnią z trzech — np. „obiad” — i para zostanie rozdzielona przez kod, nie przez model. Prompt dziś mówi tylko „today najwyżej 3”, bez reguły, że twarde terminy do jutra mają być w tych 3.
- **Fix**: Dodać do promptu regułę: „Sprawę z twardym terminem na dziś lub jutro zawsze dawaj do today i licz ją w limicie 3; wtedy wybierz pozostałe tak, żeby pary zależnych spraw zostały razem”. Kod bez zmian (reguły 1 i 7 nadal są siatką bezpieczeństwa).
  - Strength: Model, który zna termin od początku, sam ułoży 3 pozycje spójnie; walidator przestaje „wypychać”.
  - Tradeoff: Jeśli model zignoruje regułę, rozdzielenie nadal może się zdarzyć — tylko rzadziej.
  - Confidence: MED — zależy od posłuszeństwa modelu; zrzut 3 z Fazy 3 to sprawdzi.
  - Blind spot: Nie sprawdzaliśmy, jak często Haiku wrzuca twarde terminy do „later”.
- **Decision**: FIXED — reguła o twardych terminach w „today” dopisana do kontraktu promptu i testu (Faza 2)

### F2 — Reguła 1 w AGENTS.md myli wybór z kolejnością po zmianie D3

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architectural Fitness
- **Location**: Faza 2 (zmiany w `AGENTS.md`)
- **Detail**: Reguła 1 mówi: „Walidator obcina propozycję do 3 pozycji, zostawiając najpierw pozycje z `is_hard`”. Po D3 „najpierw” dotyczy wyboru, a kolejność na ekranie jest kolejnością modelu. Przyszły agent może uznać nową kolejność za błąd i „naprawić” ją z powrotem. Plan zmienia w `AGENTS.md` tylko regułę 6.
- **Fix**: W Fazie 2 doprecyzować regułę 1: „…wybierając najpierw pozycje z `is_hard` na dziś lub jutro; wybrane pozycje są wyświetlane w kolejności zaproponowanej przez model”.
- **Decision**: FIXED — doprecyzowanie reguły 1 w Fazie 2 (zmiana „Reguły 1 i 6”)

### F3 — Stare plany i mock mają krótkie kroki, które bez etykiety tracą kontekst

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Faza 2 (karta bez etykiety), Migration Notes
- **Detail**: Po usunięciu „Pierwszy krok:” plany zapisane przed zmianą (produkcja od 28.11) i dane mocka (`mock-provider.ts`: „Otworzyć arkusz z danymi kwartału”) pokażą pod tytułem samą frazę w bezokoliczniku. Działa, ale wygląda jak drugi tytuł. Plan o tym nie wspomina.
- **Fix**: Dopisać do Migration Notes, że stare plany pokażą krótką frazę bez etykiety (akceptowane, znikną po resecie dnia), i zaktualizować `next_action` w mocku do nowej formy pełnego zdania.
- **Decision**: FIXED — Migration Notes i nowa zmiana „Mock w nowej formie” w Fazie 2

## Triage

| Decyzja | Ustalenia  |
| ------- | ---------- |
| Fixed   | F1, F2, F3 |

Werdykt po poprawkach: REVISE → SOUND.
