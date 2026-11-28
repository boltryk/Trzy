# Pierwszy uporządkowany dzień — Plan Brief

> Full plan: `context/changes/first-sorted-day/plan.md`

## What & Why

S-01, gwiazda przewodnia roadmapy M-1: zrzut → „Uporządkuj” → „Biorę to” → „Dzisiaj”. To jedyna historyjka PRD (US-01) i cała reguła biznesowa w jednym przepływie; po S-01 (i S-07) oba brakujące wymagania certyfikacji — CRUD i logika biznesowa — są domknięte.

## Starting Point

Działa logowanie magic linkiem, CI z testami jednostkowymi i auto-deploy. Z F-01 jest kontrakt `AIProvider` (odpowiedź `unknown`) i `MockProvider` z 9 scenariuszami. Baza nie ma żadnej tabeli, a `/` i `/dashboard` to angielskie placeholdery startera.

## Desired End State

Zalogowany użytkownik na `/` wkleja zrzut, dostaje do 3 rzeczy na dziś z pierwszym krokiem i zwinięte „Później”, zatwierdza „Biorę to” i widzi plan w `/dzisiaj`. Limit 3, pokrycie w tekście i twarde terminy egzekwuje kod; dane są widoczne tylko dla właściciela. Smoke w CI przechodzi cały przepływ na mocku, a autor na produkcji z prawdziwym modelem.

## Key Decisions Made

| Decision                       | Choice                                                        | Why (1 sentence)                                                                            |
| ------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Propozycja przed „Biorę to”    | w przeglądarce, serwer waliduje ponownie przy zapisie         | Dosłownie „nic nie zapisane przed zatwierdzeniem”, a dane z przeglądarki też są niezaufane. |
| Pokrycie `source_text`         | po ujednoliceniu: spacje → jedna, małe litery, ogonki zostają | Odporne na drobne poprawki modelu, nadal wymaga cytatu z tekstu użytkownika.                |
| 4 twarde terminy, limit 3      | 3 najwcześniejsze dziś, czwarta do „Później” (neutralnie)     | Najpilniejsze zostają; jawne potwierdzenie przeniesienia doda S-02.                         |
| Prywatność dostawcy            | `data_collection: deny` + `zdr: true` + `require_parameters`  | Najsilniejsza ochrona zrzutów; brak dostawcy = błąd, nie przeciek.                          |
| Dzienny limit                  | 20 uporządkowań od 4:00                                       | Zapas na próby, ochrona kosztu przed pętlą lub nadużyciem.                                  |
| Trasy                          | `/` zrzut, `/dzisiaj` plan, `/dashboard` znika                | Pole na pierwszym ekranie (FR-003).                                                         |
| Test z perspektywy użytkownika | `smoke.mjs` + `AI_PROVIDER=mock` w CI                         | Bez nowej zależności, na istniejącym jobie z lokalnym Supabase.                             |
| `ai_runs`                      | tak, minimalnie, bez treści                                   | Licznik limitu i sygnał jakości propozycji (H2), zgodnie z regułą 6.                        |
| Zapis planu                    | funkcja Postgresa `create_plan`, `security invoker`           | Zrzut i pozycje razem albo wcale; RLS dalej działa.                                         |
| Bieżący dzień w walidatorze    | parametr `today`                                              | Follow-up F1 z przeglądu F-01: testy niezależne od zegara.                                  |

## Scope

**In scope:**

- migracja `dumps`, `items`, `ai_runs` z RLS i `create_plan`
- `dayKey`, walidator, `OpenRouterProvider`, prompt, wybór dostawcy, testy jednostkowe
- `POST /api/proposal`, `POST /api/plan`
- ekrany `/` i `/dzisiaj`, ochrona tras, polski layout
- smoke e2e w CI (z testem izolacji dwóch użytkowników), aktualizacja `AGENTS.md`, migracja produkcyjna przed merge'em, sekrety OpenRoutera i test na produkcji

**Out of scope:**

- przenoszenie pozycji i potwierdzenie twardego terminu (S-02), szkic i tryb bez AI (S-03)
- odhaczanie, reset dnia, „Później”, historia, usuwanie danych, zgoda (S-04…S-09)
- Playwright, propozycja na serwerze przed „Biorę to”, logi z treścią

## Architecture / Approach

Wyspa React na `/` wysyła zrzut do `POST /api/proposal` → limit dzienny (`ai_runs`) → `getProvider()` (OpenRouter albo Mock) → `validateProposal(raw, dump, today)` → JSON do przeglądarki. „Biorę to” wysyła zrzut i pozycje do `POST /api/plan` → ponowna walidacja → `rpc("create_plan")` → `/dzisiaj` czyta `items` przez RLS.

## Phases at a Glance

| Phase                | What it delivers                                                    | Key risk                                             |
| -------------------- | ------------------------------------------------------------------- | ---------------------------------------------------- |
| 1. Dane              | 3 tabele z RLS, `create_plan`                                       | błąd w RLS widoczny dopiero przy dwóch użytkownikach |
| 2. Logika propozycji | walidator reguł, OpenRouter, testy                                  | prompt i schemat niezgodne z tym, co zwraca model    |
| 3. API               | uporządkowanie i zatwierdzenie                                      | limit dzienny i mapowanie błędów                     |
| 4. Ekrany            | `/` i `/dzisiaj` po polsku, jedną ręką, smoke po zmianie tras       | middleware na `/` przechwytujący trasy logowania     |
| 5. E2E i produkcja   | smoke z RLS A/B, migracja i sekrety przed merge'em, prawdziwy model | wybór modelu z ZDR i `json_schema`                   |

**Prerequisites:** F-01 w `main` (jest); klucz OpenRouter i potwierdzony model przed fazą 5; migracja na produkcyjnym Supabase przed merge'em PR (merge od razu wdraża kod).
**Estimated effort:** ~2–3 sesje w 5 fazach.

## Open Risks & Assumptions

- ID modelu z ZDR i `json_schema` nie jest jeszcze potwierdzone (openrouter.ai zablokowany w sesji); decyzja autora przy fazie 5.
- Zakładamy, że 404 z OpenRoutera oznacza „brak dostawcy spełniającego politykę” (wniosek z SDK) — traktowane jak `unavailable`.
- Lokalny Supabase w tym kontenerze może nie wystartować (Docker); wtedy migrację weryfikuje job `smoke` w CI.

## Success Criteria (Summary)

- Autor na produkcji zamienia własny zrzut w plan dnia z najwyżej 3 pozycjami.
- Smoke w CI przechodzi przepływ od zrzutu do `/dzisiaj`.
- W logach nie ma treści zrzutu ani propozycji.
