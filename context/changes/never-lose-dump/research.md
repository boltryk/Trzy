---
date: 2026-11-30T20:42:06+00:00
researcher: Claude (agent sesji autora)
git_commit: 37d05449a6c4334732e822240c6c88d0374626d9
branch: claude/upbeat-knuth-aozkzg
repository: boltryk/Trzy
topic: "Którymi drogami giną tekst zrzutu i propozycja, co istnieje dla zapisu bez AI, jakie decyzje dotyczą szkicu i prywatności, gdzie trzymać szkic w przeglądarce"
tags: [research, never-lose-dump, S-03, FR-004, FR-009, DumpFlow, create_plan, prywatność]
status: complete
last_updated: 2026-11-30
last_updated_by: Claude (agent sesji autora)
---

# Research: Nie tracę wpisanego tekstu (S-03)

**Date**: 2026-11-30T20:42:06+00:00
**Researcher**: Claude (agent sesji autora)
**Git Commit**: 37d0544
**Branch**: claude/upbeat-knuth-aozkzg
**Repository**: boltryk/Trzy

## Research Question

Którymi drogami tekst zrzutu i gotowa propozycja giną dziś na `/`; co w kodzie i schemacie już istnieje dla zapisu zrzutu bez AI i ręcznego dodania do 3 pozycji (FR-009); jakie wcześniejsze decyzje dotyczą szkicu, ponowienia i prywatności; gdzie bezpiecznie trzymać szkic w przeglądarce telefonu (FR-004).

## Summary

- **Stan pamięci:** tekst i propozycja żyją wyłącznie w stanie Reacta `DumpFlow` (`src/components/dump/DumpFlow.tsx:61` i `:64`). Grep po `src/` za `localStorage|sessionStorage|indexedDB|beforeunload|pagehide|visibilitychange` nie zwrócił żadnego trafienia (sprawdzone 30.11 na `37d0544`). Gwarancja „Twój tekst zostaje w polu” obowiązuje tylko, dopóki żyje ta sama instancja strony.
- **Drogi utraty:** zmapowano 21 ścieżek (tabela niżej). Tekst ginie przy każdym pełnym przeładowaniu lub przejściu z `/`: linki w pasku (`Topbar.astro:8,11,14`), „Wyloguj”, odświeżenie (także na prośbę komunikatu 409/400 zgody, `consent.ts:23-24`), wygaśnięcie sesji z przekierowaniem na logowanie, zamknięcie karty przez system telefonu. Propozycja ginie dodatkowo przy każdym naciśnięciu klawisza (`onChange` → `setProposal(null)`, `DumpFlow.tsx:205-209`) i przy ponownym „Uporządkuj”.
- **Zapis bez AI (FR-009):** w kodzie nie istnieje żadna ścieżka zapisu zrzutu bez pozycji ani stan „do ponowienia”. `create_plan` odrzuca pustą tablicę pozycji (`20261128181000_first_sorted_day.sql:102-104`), `runPlan` zwraca 422 przy zerze poprawnych pozycji (`plan-service.ts:165`), a każda pozycja przechodzi pełny walidator z wymogiem `source_text` występującego w zrzucie (`proposal.ts:101-102`). Istnieje za to `AIProviderError.kind` z komentarzem wprost pod FR-009 (`ai/provider.ts:19-23`), który `runProposal` dziś gubi, mapując każdy błąd dostawcy na 503 (`plan-service.ts:131-133`).
- **Decyzje:** jedyne źródło mówiące, gdzie żyje szkic, to US-002 w backlogu: „Szkic wpisu jest zachowywany lokalnie, jeśli zniknie połączenie” (`context/research/backlog.md:71`). PRD wyklucza offline-first „poza zachowaniem szkicu wpisu” (`prd.md:132`). Żaden dokument nie wybiera mechanizmu (local/sessionStorage, IndexedDB) ani nie mówi o czyszczeniu szkicu przy wylogowaniu lub „usuń wszystko”.
- **Przeglądarka (źródła zewnętrzne):** `sessionStorage` przeżywa przeładowanie i przywrócenie karty, a znika po jej zamknięciu (MDN); `localStorage` trwa między kartami i restartami. Na współdzielonym urządzeniu oba są czytelne dla każdego, kto otworzy tę samą przeglądarkę; źródła radzą czyścić szkic po wysłaniu i dać sposób jego odrzucenia. Zachowania `sessionStorage` po wyrzuceniu karty z pamięci na iOS Safari nie potwierdzono w źródłach — wymaga testu na urządzeniu.

## Detailed Findings

### 1. Drogi utraty tekstu i propozycji (stan na `37d0544`)

| #     | Wyzwalacz                                                                          | Co ginie                                                                                 | Ochrona dziś                                                              | Kotwice                                                       |
| ----- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1–3   | Linki w pasku: „Nowy zrzut”, „Dzisiaj”, „Historia” (zwykłe `<a>`, pełna nawigacja) | tekst + propozycja                                                                       | brak; „Wstecz” może przywrócić stronę z bfcache, zależnie od przeglądarki | `src/components/Topbar.astro:8,11,14`                         |
| 4     | „Wyloguj” (POST `/api/auth/signout`)                                               | tekst + propozycja                                                                       | brak                                                                      | `Topbar.astro:18-22`, `src/pages/api/auth/signout.ts:4-9`     |
| 5     | „Co wysyłamy do AI”                                                                | nic w karcie `/` (nowa karta, PR #32)                                                    | tylko ten link                                                            | `DumpFlow.tsx:220-229`                                        |
| 6     | Odświeżenie / pull-to-refresh                                                      | tekst + propozycja                                                                       | brak: kontrolowane `textarea` startuje z `""`                             | `DumpFlow.tsx:61,64`, `src/pages/index.astro:34`              |
| 7–8   | 409 / 400 z `/api/consent` z prośbą „Odśwież stronę…”                              | po odświeżeniu: jak #6                                                                   | brak                                                                      | `src/lib/consent.ts:23-24`, `DumpFlow.tsx:129-133`            |
| 9     | Wygasła sesja + pełne ładowanie dowolnej chronionej strony                         | tekst + propozycja; po magic linku powrót na stałe `/`                                   | brak                                                                      | `src/middleware.ts:23-24`, `src/pages/api/auth/confirm.ts:42` |
| 10    | Wygasła sesja + klik „Uporządkuj”/„Biorę to” → 401                                 | nic od razu; jedyna droga do zalogowania to opuszczenie strony (#9)                      | tylko dopóki strona żyje                                                  | `src/lib/api-request.ts:26-27`                                |
| 11    | System telefonu zamyka kartę w tle / przeglądarka ginie                            | tekst + propozycja (jak #6)                                                              | brak                                                                      | `DumpFlow.tsx:61,64`                                          |
| 12    | Błąd sieci przy POST                                                               | propozycja: poprzednia już wyczyszczona przez `sort()`; plan: tekst i propozycja zostają | tylko w pamięci                                                           | `DumpFlow.tsx:26-38,94,104-106`                               |
| 13–14 | Błędy `/api/proposal` i `/api/plan`                                                | tekst zostaje; wcześniejsza propozycja wyczyszczona przed żądaniem                       | tylko w pamięci                                                           | `plan-service.ts:59-68`, `DumpFlow.tsx:146-161`               |
| 15    | Udane „Biorę to” → `/dzisiaj`                                                      | z założenia (zapisane na serwerze); „Wstecz” z bfcache pozwala na drugi zapis            | serwer                                                                    | `DumpFlow.tsx:75-85,154-157`                                  |
| 16    | Każde naciśnięcie klawisza                                                         | propozycja (także w trakcie zapisu)                                                      | brak                                                                      | `DumpFlow.tsx:205-209`                                        |
| 17    | Pisanie w trakcie „Porządkuję…”                                                    | rozjazd: propozycja ze starego tekstu obok nowego tekstu                                 | brak zabezpieczenia                                                       | `DumpFlow.tsx:106,123,150-153`                                |
| 18    | Ponowne „Uporządkuj”                                                               | poprzednia propozycja                                                                    | brak                                                                      | `DumpFlow.tsx:92-105`                                         |
| 21    | Zamknięcie karty/przeglądarki                                                      | tekst + propozycja                                                                       | brak `beforeunload`                                                       | grep jw.                                                      |

| 22 | „Wróć do zrzutu” na `/zgoda` otwartej w nowej karcie (po PR #32) | nic, ale otwiera świeże `/` w drugiej karcie: zostają dwie karty, wypełniona i pusta (test autora 30.11) | — | `src/pages/zgoda.astro` (link `href="/"`) |

Wiersze 19 („Nie teraz” — nic nie ginie) i 20 (podwójny klik — przyciski blokowane przez `busy`, `DumpFlow.tsx:103,127,148`) nie są drogami utraty.

### 2. Co istnieje dla zapisu bez AI (FR-009)

Do ponownego użycia:

- `create_plan(p_content, p_day_key, p_items)` zapisuje zrzut i pozycje w jednej transakcji, `user_id` z `auth.uid()` (`20261128181000_first_sorted_day.sql:88-129`).
- `AIProviderError` z `kind: "unavailable" | "timeout"` (`src/lib/ai/provider.ts:19-30`), scenariusze `timeout` i `unavailable` w `MockProvider` (`src/lib/ai/mock-provider.ts:92-93`) — ścieżka bez AI jest testowalna bez prawdziwego modelu.
- `runPlan` nie woła modelu, nie sprawdza zgody, nie liczy limitu i nie pisze `ai_runs` (`plan-service.ts:159-178`).
- Limit 3 na dziś jest egzekwowany w dwóch miejscach: walidator (`proposal.ts:124-128`) i `create_plan` (`…first_sorted_day.sql:107-109`).
- Historia pokazuje zrzut bez pozycji (`itemTitles` domyślnie `[]`, `src/lib/dumps.ts:119`; lista tytułów renderowana tylko gdy niepusta, `DumpHistory.tsx:131`).

Ograniczenia blokujące:

1. `create_plan` odrzuca pustą tablicę pozycji (kod `22023`, `…first_sorted_day.sql:102-104`).
2. `runPlan` zwraca 422 `nothingToSave`, gdy po walidacji zostaje 0 pozycji (`plan-service.ts:165`).
3. Pozycja ręczna przejdzie walidator tylko z niepustym `next_action`, kluczami `is_hard` i `due_date` oraz `source_text` o co najmniej 3 znakach alfanumerycznych, występującym w znormalizowanym zrzucie (`proposal.ts:17-24,34-39,44,87,101-102`); niepasujące pozycje są po cichu odrzucane (`proposal.ts:80-85`).
4. Brak stanu „do ponowienia”: `dumps` nie ma kolumny statusu (`…first_sorted_day.sql:6-13`; migracja `updated_at` dodaje tylko znacznik czasu), `items.status` nie ma wartości „pending” (`:22`), brak endpointu ponowienia (`src/pages/api/` zawiera `proposal.ts`, `plan.ts`, `consent.ts`, `dumps/[id].ts`, `auth/`).
5. `runProposal` zwraca 503 dla obu rodzajów `AIProviderError` bez `kind` (`plan-service.ts:131-133`); maszynowy `code` ma dziś wyłącznie odpowiedź 403 zgody.
6. `/dzisiaj` pokazuje pozycje najnowszego zrzutu dnia (`src/lib/today-plan.ts:30-38`): późniejszy plan AI z tego samego dnia przesłoni pozycje ręczne z wcześniejszego zrzutu i odwrotnie.

Statusy `runProposal` istotne dla „AI niedostępne” (`plan-service.ts`): 503 błąd dostawcy (`:132`, pisze `ai_runs` z `outcome: "error"`), 502 zła odpowiedź modelu (`:129`, `outcome: "rejected"`), 500 inny błąd (`:138`), 429 limit dzienny (`:109`, bez `ai_runs`), 403 brak zgody (`:96`, bez `ai_runs`), 503 przy błędzie odczytu zgody lub licznika (`:94`, `:107`).

### 3. Wcześniejsze decyzje i wymagania

- FR-004: „Użytkownik może odzyskać niewysłany szkic zrzutu po utracie połączenia.” (`context/foundation/prd.md:70`).
- FR-009 z zawężeniem Sokratesa: „zapisu zrzutu z ponowieniem później i ręcznego dodania do 3 pozycji na dziś” (`prd.md:82-83`); reguła 5: „Pełnego ręcznego układania list nie budujemy” (`AGENTS.md:13`).
- Non-Goal: „Brak trybu offline-first (poza zachowaniem szkicu wpisu)” (`prd.md:132`); PWA-lite bez service workera (`context/research/audit-summary.md:10`, D15 `decisions.md:21`).
- US-002: „Szkic wpisu jest zachowywany lokalnie, jeśli zniknie połączenie.” (`context/research/backlog.md:71`) — jedyne źródło o miejscu szkicu.
- Wczesny szkic: „Timeout LLM (np. 20 s), jedna ponowna próba, potem tryb ręczny. Użytkownik nigdy nie traci wpisanego tekstu.” (`context/research/idea-brief.md:37`); obecny `OpenRouterProvider` ma 20 s i jedną ponowną próbę dla `unavailable` (`openrouter-provider.ts:32,36-41`).
- Prywatność: treść zrzutów nie trafia do logów (reguła 6, `AGENTS.md:14`); „poza przetwarzaniem propozycji nie opuszcza ona przechowywania w regionie UE” (`prd.md:111`); FR-014 „usunąć wszystkie swoje dane jednym przyciskiem” (`prd.md:96`) — żadne źródło nie mówi, czy obejmuje dane w przeglądarce.
- S-09: brak zgody to „spokojna odmowa, tekst w polu”, a „tryb ręczny przyjdzie z S-03 bez przeróbek” (`context/archive/2026-11-29-ai-consent/plan-brief.md:24`).
- 409 zgody: zaakceptowane ryzyko „do zrobienia najpóźniej przy pierwszym podbiciu `CONSENT_VERSION`” (`context/research/backlog.md:320`).

### 4. Przechowywanie szkicu w przeglądarce (źródła zewnętrzne)

- `sessionStorage`: „page session lasts as long as the tab or the browser is open, and survives over page reloads and restores” (MDN). Zwykła nawigacja w tej samej karcie (linki w pasku) i odświeżenie zachowują dane; zamknięcie karty je usuwa.
- Chrome pozwala po powrocie do karty wyrzuconej z pamięci wykryć to przez `document.wasDiscarded`; samego wyrzucenia nie da się przewidzieć (Chrome for Developers). Czy `sessionStorage` przeżywa wyrzucenie karty na iOS Safari — w znalezionych źródłach brak; do sprawdzenia na urządzeniu.
- `localStorage` trwa między kartami i restartami; w trybie prywatnym działa jak `sessionStorage` (MDN). Na współdzielonym urządzeniu szkic jest widoczny dla każdego w tej samej przeglądarce; magazyn nie jest szyfrowany i jest czytelny dla każdego skryptu strony. Źródła zalecają: usuwać szkic po udanym wysłaniu, pozwolić go odrzucić, a gdy szkic ma przetrwać restart — rozważyć szkic po stronie serwera.

## Code References

- `src/components/dump/DumpFlow.tsx:61,64` — stan `text` i `proposal` (jedyne miejsce życia szkicu)
- `src/components/dump/DumpFlow.tsx:77-85` — jedyny handler cyklu życia (`pageshow`, reset statusu)
- `src/components/dump/DumpFlow.tsx:205-209` — `onChange` czyści propozycję
- `src/components/Topbar.astro:8-22` — linki i wylogowanie
- `src/lib/consent.ts:23-24` — komunikaty 400/409 z prośbą o odświeżenie
- `src/lib/plan-service.ts:59-68,85-140,159-178` — komunikaty, statusy `runProposal`, `runPlan`
- `src/lib/ai/provider.ts:19-30` — `AIProviderError.kind` (komentarz o FR-009)
- `src/lib/proposal.ts:17-44,80-128` — schemat pozycji, ugruntowanie `source_text`, limit 3
- `supabase/migrations/20261128181000_first_sorted_day.sql:6-13,16-34,88-129` — `dumps`, `items`, `create_plan`
- `src/lib/today-plan.ts:30-38` — wybór najnowszego planu dnia
- `src/lib/dumps.ts:119`, `src/components/history/DumpHistory.tsx:131` — zrzut bez pozycji w historii

## Architecture Insights

- Dwa różne problemy pod jednym wycinkiem: **szkic po stronie klienta** (FR-004: tekst przeżywa nawigację, przeładowanie, utratę sieci) i **zapis po stronie serwera** (FR-009: zrzut do ponowienia + ręczne do 3 pozycji). Żaden dokument nie łączy ich w jeden mechanizm.
- Wzorzec „przeglądarka trzyma, serwer waliduje” już istnieje dla propozycji (`context/archive/2026-11-28-first-sorted-day/plan-brief.md:21`) — szkic w przeglądarce byłby kolejnym takim stanem, niezaufanym dla serwera.
- Ręczne pozycje kolidują z regułą 4 (`source_text` musi występować w zrzucie): obecny `runPlan` odrzuci pozycję, której cytat nie pochodzi ze zrzutu.

## Historical Context (from prior changes)

- `context/archive/2026-11-28-first-sorted-day/plan.md:34` — szkic i ręczne dodanie odłożone do S-03; w S-01 błąd AI daje komunikat, tekst zostaje w polu (potwierdzone w kodzie dla żywej strony).
- `context/archive/2026-11-28-first-sorted-day/reviews/impl-review-phase-4.md:66` — status „saving” po bfcache; poprawione handlerem `pageshow` (`DumpFlow.tsx:77-85`).
- `context/archive/2026-11-29-ai-consent/plan-brief.md:21,24` — zgoda w bazie, „żeby działała na każdym urządzeniu”; brak zgody = spokojna odmowa do czasu S-03.
- PR #32 (30.11) — łatka: „Co wysyłamy do AI” w nowej karcie.

## Related Research

Nie dotyczy — w `context/changes/**` i `context/archive/**` nie ma wcześniejszych plików `research.md` (pierwsze użycie `/10x-research` w projekcie).

## Open Questions

Decyzje produktowe dla `/10x-plan` (nie rozstrzygnięte w żadnym źródle):

1. Miejsce szkicu: `sessionStorage` (karta), `localStorage` (urządzenie) czy serwer? Wpływ na prywatność na współdzielonym telefonie i na FR-014.
2. Czy szkic czyścić przy wylogowaniu, po „Biorę to” i w „Usuń wszystkie dane” (S-08)?
3. Czy szkic obejmuje także gotową propozycję, czy tylko tekst? (Propozycja kosztuje 1 z 20 wywołań dziennie.)
4. FR-009 „zapis do ponowienia”: zrzut bez pozycji w bazie (wymaga zmiany `create_plan` lub nowej ścieżki i ewentualnie stanu „do ponowienia”) czy tylko szkic lokalny z przyciskiem „Spróbuj ponownie”?
5. Ręczne pozycje a reguła 4: jaki `source_text` dostaje pozycja wpisana ręcznie (cały zrzut? fragment wskazany przez użytkownika? osobna ścieżka walidacji)?
6. Czy rozróżniać w UI `timeout` i `unavailable` (`kind` dziś gubione) oraz które statusy (503, 502, 500, 429, 403) otwierają ścieżkę ręczną?
7. Zakres FR-004 w PRD mówi tylko o „utracie połączenia”; roadmapa rozszerza go o nawigację i przeładowanie — czy aktualizować PRD?
8. „Wróć do zrzutu” w karcie otwartej z linku: zamykać kartę (`window.close()` jest dozwolone dla karty z jednym wpisem w historii) czy prowadzić do `/` z odzyskanym szkicem?
9. Do sprawdzenia na urządzeniu: czy `sessionStorage` przeżywa wyrzucenie karty z pamięci na iOS Safari i Chrome Android.

Źródła zewnętrzne:

- [MDN: Window.sessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/SessionStorage)
- [MDN: Web Storage API](https://developer.mozilla.org/DOM/Storage)
- [Chrome for Developers: Memory and Energy Saver modes](https://developer.chrome.com/blog/memory-and-energy-saver-mode?hl=en)
- [OpenReplay: Persist form state in the browser](https://blog.openreplay.com/persist-form-state-browser/)
- [DEV: Smart autosave — leveraging localStorage responsibly in a multi-user world](https://dev.to/bharat_solanke_8e45411fa6/smart-autosave-leveraging-localstorage-responsibly-in-a-multi-user-world-1634)
- [SuperTokens: localStorage vs sessionStorage](https://supertokens.com/blog/localstorage-vs-session-storage)
