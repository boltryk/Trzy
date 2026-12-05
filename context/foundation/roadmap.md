---
project: Trzy
version: 1
status: draft
created: 2026-11-28
updated: 2026-12-05
prd_version: 1
main_goal: speed
top_blocker: time
milestone_id: first-usable-day
milestone_seq: 1
milestone_status: open
---

# Roadmap: Trzy

> Derived from `context/foundation/prd.md` (v1) + auto-researched codebase baseline.
> Edit-in-place; the next milestone continues this file. Archive only when an independent roadmap replaces it.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-1: Pierwszy używalny dzień** — Status: open

- **Intent:** Autor może każdego ranka zamienić chaos w głowie w plan dnia z najwyżej trzema rzeczami, odhaczać je w ciągu dnia i wrócić następnego dnia bez poczucia winy; wszystkie konieczne wymagania PRD działają na produkcji.
- **Source materials:** `context/foundation/prd.md` (v1)
- **Done when:** every F-NN and S-NN below is `done`.
- **Scope anchors:** FR-001–FR-015 (wszystkie konieczne), US-01, NFR prywatności, limitu zrzutu i obsługi jedną ręką. FR-016–FR-018 (zakres dodatkowy) są w `## Parked`.

## Vision recap

Pracujący dorosły, który porzucił co najmniej dwa task managery, rano nie wie, od czego zacząć, a w ciągu dnia nowe sprawy wybijają go z rytmu. Trzy przyjmuje wszystko jednym polem tekstu, proponuje najwyżej trzy rzeczy na dziś z pierwszym krokiem, a resztę odkłada do „Później” — bez liczników, zaległości i kar za przerwę. Twardy limit trzech rzeczy jest cechą produktu: przytłoczonej osobie pomaga odebranie nadmiaru wyboru.

## North star

**S-01: Użytkownik wkleja zrzut, naciska „Uporządkuj”, zatwierdza „Biorę to” i widzi swój plan w „Dzisiaj”** — to jedyna historyjka PRD (US-01) i cała reguła biznesowa w jednym przepływie; przy celu „szybkość do terminu” dowodzi naraz CRUD i logiki biznesowej.

> „Gwiazda przewodnia” (north star) oznacza tu najmniejszy wycinek end-to-end, którego działanie dowodzi głównej hipotezy produktu; stoi tak wcześnie, jak pozwalają zależności, bo reszta ma znaczenie tylko wtedy, gdy ten działa.

## At a glance

| ID   | Change ID                 | Outcome (user can …)                                                                                                                 | Prerequisites | PRD refs                                                                                          | Status   |
| ---- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------- | -------- |
| F-01 | test-harness-with-mock-ai | (foundation) testy jednostkowe działają w CI, a propozycję da się podstawić bez prawdziwego modelu                                   | —             | NFR prywatności, Business Logic                                                                   | done     |
| S-01 | first-sorted-day          | wkleić zrzut, nacisnąć „Uporządkuj”, zatwierdzić „Biorę to” i zobaczyć do 3 rzeczy w „Dzisiaj”                                       | F-01          | US-01, FR-001, FR-002, FR-003, FR-006, NFR limitu zrzutu, NFR prywatności, NFR obsługi jedną ręką | done     |
| S-02 | adjust-proposal           | przed zatwierdzeniem przenosić pozycje między listami; twardy termin trafia do „Później” tylko po potwierdzeniu                      | S-01          | US-01, FR-007, FR-008                                                                             | proposed |
| S-03 | never-lose-dump           | nie stracić wpisanego tekstu: odzyskać szkic po utracie połączenia, a przy niedostępnym AI zapisać zrzut i ręcznie dodać do 3 rzeczy | S-01, F-01    | FR-004, FR-009                                                                                    | done     |
| S-04 | today-done-and-undo       | odhaczyć zrobioną rzecz z łagodnym sygnałem i cofnąć ostatnią akcję                                                                  | S-01          | FR-010, FR-011                                                                                    | done     |
| S-05 | new-day-reset             | zacząć nowy dzień z pustym „Dzisiaj”; niezrobione wracają do „Później”, rozpoczęte są łagodnie proponowane                           | S-04          | FR-012                                                                                            | done     |
| S-06 | later-list-review         | przejrzeć zwinięte „Później” bez licznika; stare pozycje znikają po 14 dniach                                                        | S-01          | FR-013                                                                                            | proposed |
| S-07 | dump-history              | przeglądać, edytować i usuwać zapisane zrzuty                                                                                        | S-01          | FR-005                                                                                            | done     |
| S-08 | delete-all-data           | usunąć wszystkie swoje dane jednym przyciskiem z jednym potwierdzeniem                                                               | S-01          | FR-014                                                                                            | done     |
| S-09 | ai-consent                | przed pierwszym uporządkowaniem zobaczyć, jakie dane idą do zewnętrznego przetwarzania, i wyrazić zgodę                              | S-01          | FR-015                                                                                            | done     |

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme              | Chain                                      | Note                                                                                                          |
| ------ | ------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| A      | Rdzeń dnia         | `F-01` → `S-01` → `S-02` → `S-04` → `S-05` | Najkrótsza ścieżka do logiki biznesowej i CRUD przed terminem; `S-02` i `S-04` mogą iść równolegle po `S-01`. |
| B      | Nie tracę tekstu   | `S-03`                                     | Dołącza do strumienia A po `S-01`; reguła „aplikacja działa bez LLM”.                                         |
| C      | Moje dane          | `S-07`, `S-06`                             | Dołącza do strumienia A po `S-01`; oba wycinki są wzajemnie niezależne.                                       |
| D      | Prywatność i zgoda | `S-09`, `S-08`                             | Dołącza do strumienia A po `S-01`; oba konieczne przed pierwszym testerem.                                    |

## Baseline

What's already in place in the codebase as of `2026-11-28` (auto-researched + user-confirmed).
Foundations below assume these are present and do NOT re-scaffold them.

- **Frontend:** partial — szkielet według `tech-stack.md`, ekrany logowania (`src/pages/auth/`), pusty `src/pages/dashboard.astro`; brak ekranów Trzy.
- **Backend / API:** partial — tylko endpointy logowania (`src/pages/api/auth/`); brak API domeny.
- **Data:** absent — klient bazy w `src/lib/supabase.ts`, ale brak migracji, tabel i polityk izolacji danych.
- **Auth:** present — logowanie magic linkiem (FR-001), ochrona tras w `src/middleware.ts`, test smoke logowania w CI.
- **Deploy / infra:** present — Worker `trzy` na produkcji, automatyczne wdrożenie po merge'u do `main` (`.github/workflows/ci.yml`).
- **Observability:** partial — logi platformy włączone (`wrangler.jsonc`), log kodu błędu logowania (PR #15); brak śledzenia błędów; jednorazowy kod logowania trafia do logów adresów (ryzyko w `context/handoff.md`).
- **Poza tabelą:** brak runnera testów jednostkowych i warstwy AI (adapter z wersją testową opisany w `AGENTS.md`, jeszcze nie istnieje).

## Foundations

### F-01: Testy jednostkowe i podstawiana propozycja AI

- **Outcome:** (foundation) runner testów jednostkowych działa lokalnie i w CI, a kod propozycji może dostać przewidywalną odpowiedź z wersji testowej zamiast z prawdziwego modelu.
- **Change ID:** test-harness-with-mock-ai
- **PRD refs:** NFR prywatności, Business Logic
- **Unlocks:** S-01 (weryfikacja reguły limitu 3 i odrzucania pozycji bez pokrycia), S-03 (symulacja niedostępnego AI)
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Testy nie mogą wysyłać zrzutów do zewnętrznego przetwarzania (NFR prywatności), a reguła limitu 3 i pokrycia w tekście musi być sprawdzalna (Business Logic). Najmniejsze możliwe przygotowanie: tylko runner i wymienny dostawca propozycji z wersją testową; prawdziwy dostawca, walidator i reguły powstają w S-01, żeby nie budować warstwy AI na zapas.
- **Status:** done

## Slices

### S-01: Pierwszy uporządkowany dzień

- **Outcome:** użytkownik może wkleić zrzut w jedno pole, nacisnąć „Uporządkuj”, zobaczyć do 3 rzeczy na dziś z pierwszym krokiem oraz zwinięte „Później”, a po „Biorę to” widzi zapisany plan w „Dzisiaj”.
- **Change ID:** first-sorted-day
- **PRD refs:** US-01, FR-001, FR-002, FR-003, FR-006, NFR limitu zrzutu, NFR prywatności, NFR obsługi jedną ręką
- **Prerequisites:** F-01, zalogowany użytkownik (logowanie FR-001 już działa, Baseline: Auth present)
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Którzy dostawcy modeli są dozwoleni (bez przechowywania i trenowania na danych)? — Owner: autor. Block: no (planowanie i testy działają na wersji testowej; decyzja potrzebna przed włączeniem prawdziwego modelu na produkcji).
- **Risk:** Najwięcej nowego naraz (pierwsze tabele z izolacją danych, pierwsza integracja AI, walidacja odpowiedzi modelu), dlatego stoi zaraz po F-01: jeśli reguła limitu 3 i pokrycia w tekście nie działa, reszta roadmapy traci sens.
- **Status:** done

### S-02: Poprawianie propozycji przed zatwierdzeniem

- **Outcome:** użytkownik może przed „Biorę to” przenosić pozycje między „Dzisiaj” a „Później”, a pozycję z twardym terminem przeniesie do „Później” dopiero po jawnym potwierdzeniu.
- **Change ID:** adjust-proposal
- **PRD refs:** US-01, FR-007, FR-008
- **Prerequisites:** S-01
- **Parallel with:** S-03, S-04, S-05, S-06, S-07, S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Przeniesienie do „Dzisiaj” musi respektować limit 3 tak samo jak propozycja z AI; reguła 7 (twardy termin) łatwo ucieka, jeśli potwierdzenie jest tylko w interfejsie.
- **Status:** proposed

### S-03: Nie tracę wpisanego tekstu

- **Outcome:** użytkownik może odzyskać niewysłany szkic po utracie połączenia, a gdy uporządkowanie automatyczne jest niedostępne, zapisać zrzut do ponowienia i ręcznie dodać do 3 rzeczy na dziś.
- **Change ID:** never-lose-dump
- **PRD refs:** FR-004, FR-009
- **Prerequisites:** S-01, F-01
- **Parallel with:** S-02, S-04, S-05, S-06, S-07, S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Ścieżka awaryjna rośnie łatwo w „drugi produkt”; PRD zawęża ją do zapisu z ponowieniem i ręcznego dodania do 3 rzeczy (reguła 5). Dwa przypadki z produkcji (29–30.11): przejście z `/` pod inny adres (linki w pasku, wcześniej też „Co wysyłamy do AI”) kasuje tekst i gotową propozycję, a po 409 zgody odświeżenie czyści pole (backlog) — szkic ma przetrwać przejście i przeładowanie.
- **Status:** done

### S-04: Odhaczanie i cofanie w „Dzisiaj”

- **Outcome:** użytkownik może odhaczyć zrobioną rzecz w „Dzisiaj”, zobaczyć łagodny sygnał ukończenia (bez liczników) i cofnąć ostatnią akcję.
- **Change ID:** today-done-and-undo
- **PRD refs:** FR-010, FR-011
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-06, S-07, S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Sygnał ukończenia łatwo przechodzi w grywalizację; reguła 2 (brak winy, brak liczników) jest kryterium odbioru.
- **Status:** done

### S-05: Nowy dzień bez zaległości

- **Outcome:** użytkownik może zacząć nowy dzień (granica 4:00 czasu lokalnego) z pustym „Dzisiaj”; niezrobione rzeczy wracają do „Później” bez oznaczeń, a rozpoczęte wczoraj są łagodnie proponowane do kontynuacji.
- **Change ID:** new-day-reset
- **PRD refs:** FR-012
- **Prerequisites:** S-04
- **Parallel with:** S-02, S-03, S-06, S-07, S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Granica dnia i strefa czasowa są łatwe do pomylenia; pozycja z twardym terminem nie może po cichu wypaść do „Później” (reguła 7).
- **Status:** done

### S-06: Przegląd „Później”

- **Outcome:** użytkownik może przejrzeć „Później”, domyślnie zwinięte i bez licznika; pozycje starsze niż 14 dni są archiwizowane.
- **Change ID:** later-list-review
- **PRD refs:** FR-013
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-04, S-05, S-07, S-08, S-09
- **Blockers:** —
- **Unknowns:**
  - Czy archiwizacja „Później” po 14 dniach to właściwy próg? — Owner: autor. Block: no (MVP zostaje przy 14 dniach, weryfikacja na testerach).
- **Risk:** Archiwizacja bez zadań w tle (według `tech-stack.md` przy pierwszym otwarciu) musi być przewidywalna i nie może wyglądać jak kara.
- **Status:** proposed

### S-07: Historia zrzutów

- **Outcome:** użytkownik może przeglądać, edytować i usuwać swoje zapisane zrzuty.
- **Change ID:** dump-history
- **PRD refs:** FR-005
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-04, S-05, S-06, S-08, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Usunięcie zrzutu musi mieć jasno określony wpływ na pozycje, które z niego powstały; to pierwsze miejsce, gdzie izolacja danych (FR-002) jest testowana na edycji i usuwaniu.
- **Status:** done

### S-08: Usunięcie wszystkich danych

- **Outcome:** użytkownik może jednym przyciskiem, z jednym potwierdzeniem, usunąć wszystkie swoje dane.
- **Change ID:** delete-all-data
- **PRD refs:** FR-014
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-04, S-05, S-06, S-07, S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Musi objąć każdą tabelę dodaną przez wcześniejsze wycinki; im później, tym więcej do usunięcia, ale też pełniejsza lista. Usunięcie danych obejmuje też wiersz zgody `ai_consents` z S-09 (inaczej zgoda przetrwa „usuń wszystko”). „Usuń wszystkie dane” musi też wyczyścić szkice zrzutu w przeglądarce z S-03 (`clearAllDrafts` z `src/lib/draft.ts`).
- **Status:** done

### S-09: Zgoda na przetwarzanie przez AI

- **Outcome:** użytkownik może przed pierwszym uporządkowaniem zobaczyć, jakie dane trafiają do zewnętrznego przetwarzania propozycji, i wyrazić zgodę.
- **Change ID:** ai-consent
- **PRD refs:** FR-015
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-04, S-05, S-06, S-07, S-08
- **Blockers:** —
- **Unknowns:**
  - Którzy dostawcy modeli są dozwoleni — od tego zależy treść informacji przed zgodą. — Owner: autor. Block: no (planowanie może ruszyć; treść ekranu zgody uzupełnia się po decyzji).
- **Risk:** Wymagane przed pierwszym testerem, nie przed autorem; dlatego po gwieździe przewodniej, a nie przed nią.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID                 | Suggested issue title                                 | Ready for `/10x-plan` | Notes                                     |
| ---------- | ------------------------- | ----------------------------------------------------- | --------------------- | ----------------------------------------- |
| F-01       | test-harness-with-mock-ai | Testy jednostkowe i podstawiana propozycja AI         | yes                   | Run `/10x-plan test-harness-with-mock-ai` |
| S-01       | first-sorted-day          | Zrzut → „Uporządkuj” → „Biorę to” → „Dzisiaj”         | no                    | Czeka na F-01                             |
| S-02       | adjust-proposal           | Przenoszenie pozycji i potwierdzenie twardego terminu | no                    | Czeka na S-01                             |
| S-03       | never-lose-dump           | Szkic zrzutu i tryb bez AI                            | no                    | Czeka na S-01                             |
| S-04       | today-done-and-undo       | Odhaczanie i cofanie w „Dzisiaj”                      | no                    | Czeka na S-01                             |
| S-05       | new-day-reset             | Reset dnia o 4:00 bez zaległości                      | no                    | Czeka na S-04                             |
| S-06       | later-list-review         | Przegląd „Później” i archiwizacja po 14 dniach        | no                    | Czeka na S-01                             |
| S-07       | dump-history              | Przeglądanie, edycja i usuwanie zrzutów               | no                    | Czeka na S-01                             |
| S-08       | delete-all-data           | Usunięcie wszystkich danych jednym przyciskiem        | no                    | Czeka na S-01                             |
| S-09       | ai-consent                | Ekran zgody na przetwarzanie przez AI                 | no                    | Czeka na S-01                             |

## Open Roadmap Questions

1. **Czy archiwizacja „Później” po 14 dniach to właściwy próg?** — Owner: autor. Block: S-06 (bez blokady planowania; weryfikacja na testerach).
2. **Brak bodźca do powrotu (H4):** czy w MVP potrzebny jest jeden łagodny bodziec wybierany przez użytkownika (np. poranny mail), skoro push jest poza zakresem? — Owner: autor. Block: roadmap-wide (decyzja po 2. tygodniu użycia; ewentualnie następny kamień milowy).
3. **Którzy dostawcy modeli są dozwoleni (bez przechowywania i trenowania na danych)?** — Owner: autor. Block: S-01 (włączenie prawdziwego modelu na produkcji), S-09 (treść zgody).
4. **Czy jednorazowy kod logowania w logach adresów platformy jest akceptowalny?** — Owner: autor. Block: roadmap-wide (decyzja przed pierwszym testerem; opcje w `context/handoff.md`).

## Parked

- **FR-016 „Nie ogarniam” (jedna rzecz z jednym krokiem)** — Why parked: PRD oznacza jako zakres dodatkowy (nice-to-have); cel „szybkość do terminu”.
- **FR-017 instalacja aplikacji na telefonie** — Why parked: zakres dodatkowy w PRD.
- **FR-018 sekcja „Do odpisania” ze szkicem odpowiedzi** — Why parked: zakres dodatkowy w PRD.
- **Powiadomienia push i natrętne przypomnienia** — Why parked: PRD §Non-Goals.
- **Streaki, punkty i grywalizacja** — Why parked: PRD §Non-Goals, sprzeczne z zasadą braku winy.
- **Integracje z kalendarzem, komunikatorami i pocztą** — Why parked: PRD §Non-Goals.
- **Tryb offline-first (poza szkicem wpisu)** — Why parked: PRD §Non-Goals.
- **Współdzielone listy i praca zespołowa** — Why parked: PRD §Non-Goals.

## Milestone History

## Done

- **F-01: (foundation) runner testów jednostkowych działa lokalnie i w CI, a kod propozycji może dostać przewidywalną odpowiedź z wersji testowej zamiast z prawdziwego modelu.** — Archived 2026-11-28 → `context/archive/2026-11-28-test-harness-with-mock-ai/`. Lesson: —.
- **S-01: użytkownik może wkleić zrzut w jedno pole, nacisnąć „Uporządkuj”, zobaczyć do 3 rzeczy na dziś z pierwszym krokiem oraz zwinięte „Później”, a po „Biorę to” widzi zapisany plan w „Dzisiaj”.** — Archived 2026-11-28 → `context/archive/2026-11-28-first-sorted-day/`. Lesson: Przegląd w porcjach przed merge'em PR-a wdrażającego kod.
- **S-07: użytkownik może przeglądać, edytować i usuwać swoje zapisane zrzuty.** — Archived 2026-11-29 → `context/archive/2026-11-29-dump-history/`. Lesson: Test negatywny potrzebuje pozytywnego strażnika.
- **S-09: użytkownik może przed pierwszym uporządkowaniem zobaczyć, jakie dane trafiają do zewnętrznego przetwarzania propozycji, i wyrazić zgodę.** — Archived 2026-11-30 → `context/archive/2026-11-29-ai-consent/`. Lesson: —.
- **S-03: użytkownik może odzyskać niewysłany szkic po utracie połączenia, a gdy uporządkowanie automatyczne jest niedostępne, zapisać zrzut do ponowienia i ręcznie dodać do 3 rzeczy na dziś.** — Archived 2026-12-01 → `context/archive/2026-12-01-never-lose-dump/`. Lesson: —.
- **S-08: użytkownik może jednym przyciskiem, z jednym potwierdzeniem, usunąć wszystkie swoje dane.** — Archived 2026-12-02 → `context/archive/2026-12-01-delete-all-data/`. Lesson: Zastosuj migrację na produkcji przed merge'em zależnego kodu.
- **S-04: użytkownik może odhaczyć zrobioną rzecz w „Dzisiaj”, zobaczyć łagodny sygnał ukończenia (bez liczników) i cofnąć ostatnią akcję.** — Archived 2026-12-03 → `context/archive/2026-12-02-today-done-and-undo/`. Lesson: —.
- **S-05: użytkownik może zacząć nowy dzień (granica 4:00 czasu lokalnego) z pustym „Dzisiaj”; niezrobione rzeczy wracają do „Później” bez oznaczeń, a rozpoczęte wczoraj są łagodnie proponowane do kontynuacji.** — Archived 2026-12-05 → `context/archive/2026-12-03-new-day-reset/`. Lesson: Celowy błąd w dowodzie blokady musi przejść wszystkie kroki przed sprawdzaną kontrolą.
