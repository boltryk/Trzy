# Handoff: stan projektu Trzy (2027-01-02, projekt zaliczony)

Punkt startowy dla nowej sesji agenta. Czytaj razem z `CLAUDE.md` (tryb nauki), `AGENTS.md`, `context/foundation/` i `context/deployment/deploy-plan.md`. Aktualizuj przy każdej zmianie sesji; starsze wersje są w historii gita. Na starcie sesji: lekcja „Sprawdź gałąź i HEAD” z `lessons.md`.

## Ustalenia z 24.12.2026

- **Plan całości:** M-1 do M-5 w `context/foundation/roadmap.md`, sekcja „Next milestones” (decyzja D17). Po M-3 dwa tygodnie używania, dopiero potem M-4 i M-5.
- **Sposób pracy:** maszyna autora, T3 Code. Całość prowadzi wątek porządkowy (decyzja autora). Małe fale: najwyżej dwie gałęzie z kodem aplikacji i jedna lekka (D18).
- **Kolejność (decyzja autora, zastępuje tę z 5.12):** porządki → S-06 → teksty po uwagach Karoliny → S-02 → B3 (godzina początku dnia), dalej według fal w roadmapie.
- **Przed kolejnymi testerami:** polityka prywatności. Kod logowania jest ukryty w logach od PR #58 (`redact_query_string`); zostaje sprawdzenie w panelu Cloudflare, że `GET /auth/confirm` nie ma nic po `?`.
- **S-06 `later-list-review` — zrobione i zarchiwizowane** (PR #60; archiwum: `context/archive/2026-12-24-later-list-review/`). Zwinięte „Później” na `/dzisiaj`, bez migracji, test na iPhonie ✅. Kopie tej samej sprawy z różnych zrzutów: widać nowszą; dwie sprawy o tym samym tytule w jednym zrzucie widać obie (decyzja autora). Do zrobienia po fakcie: porcje 2 i 3 przeglądu #60 oraz przegląd #57.
- **F-02 Playwright (PR #61), S-10 teksty (PR #62), S-02 poprawianie propozycji (PR #63):** na produkcji. Karty w `context/changes/` (`e2e-playwright`, `tester-copy-fixes`, `adjust-proposal`) czekają na archiwum: S-10 i S-02 po teście autora na iPhonie. Przegląd #61, #62 i #63 do zrobienia po fakcie.
- **Stan FR (25.12):** 15/15 koniecznych FR na produkcji (doszły FR-007, FR-008, FR-013).
- **G-2 polityka prywatności (PR #65):** na produkcji 25.12, zgoda w wersji 2. Zostaje panel Supabase (Audit Logs, limit maili, region) i przegląd po fakcie.
- **B3 / S-11 godzina początku dnia (PR #66):** na produkcji 25.12, migracja `user_settings` przed merge'em. Zostaje test autora na iPhonie i jedna propozycja nocą na prawdziwym modelu (karta `context/changes/day-start-setting/`).
- **F-03 wspólny szkielet stron (PR #67):** na produkcji 25.12, bez zmian w wyglądzie. Zostaje rzut oka na iPhonie (karta `context/changes/page-shell/`).
- **S-16 układ na komputer, układ F (PR #70):** na produkcji 25.12 (karta `context/changes/desktop-layout/`). Zostaje test autora na komputerze (pełny dzień, oba motywy) i przegląd po fakcie.
- **Raport Karoliny z telefonu (26.12):** 5 uwag w `context/research/backlog.md`, dwa nowe wymagania w PRD: FR-021 (dokładanie do planu, S-12) i FR-022 (nic nie znika bez słowa, S-25). Priorytet potwierdzony przez autora 26.12: na produkcji jest 15 z 17 koniecznych FR.
- **S-24 czytelna propozycja (PR #72, #73):** na produkcji 26.12 (karta `context/changes/clear-proposal/`). Zostaje test autora na iPhonie i przegląd #72 po fakcie.
- **S-12 zmienianie planu w ciągu dnia (PR #74 z migracją, #75):** na produkcji 26.12, FR-021 domknięte: 16 z 17 koniecznych FR. Karta: `context/changes/take-from-later/`. Zostaje test autora na iPhonie i porcja 2 przeglądu #75 po fakcie.
- **S-14 wybór bez AI z części po przecinkach (PR #76):** na produkcji 27.12 (karta `context/changes/manual-split-by-comma/`). Zostaje test autora na iPhonie.
- **S-25 nic nie znika bez słowa (FR-022):** PR #77 zielony, decyzją autora czeka na S-26 (karta `context/changes/nothing-lost/`); po wdrożeniu 17 z 17 koniecznych FR.
- **S-26 nastrój to nie zguba:** gałąź `feat/nastroj-to-nie-zguba` na bazie #77; drugi model (Jev firmy TypeSafe), zgoda w wersji 3, bez migracji (karta `context/changes/mood-not-lost/`). Kolejność merge’u: #77, potem S-26.
- **Następne:** według fal w roadmapie (S-20, S-13, S-21, S-22), każde z planem do akceptacji. Osobna mała migracja po S-12: usunąć `create_plan`.
- **Runda 2 testów Karoliny:** instrukcja gotowa 27.12 (7 zadań, zakres S-24, S-12, S-14).
- **Smoke:** do 24.12 kroki sprawdzające treść strony przechodziły zawsze; od PR #60 niepusta diagnostyka oblewa krok.
- **Otwarte ręcznie:** test 3.8 S-05 na telefonie rano po 4:00 (karta „Z wczoraj możesz kontynuować”, `wrangler tail` przez hotspot).
- **Biblioteki:** `npm audit fix` z wersjami sprzed co najmniej 7 dni. Zostaje 6 zgłoszeń z jednego źródła: `svgo` (zależność Astro) nie dopuszcza jeszcze poprawionych wersji głównych `css-what` i `domutils`. Paczek nie ma w `dist`; wrócić po nowym wydaniu `svgo`.
- **Maszyna:** Node 22 (`.nvmrc`: 26), bez Dockera: smoke przechodzi tylko w CI, testy SQL także na PGlite z rozszerzeniem `@electric-sql/pglite-pgtap` (poza repo).

## Termin

**✅ Projekt zaliczony (feedback 18.12.2026, mentor Dawid, 10xDevs 4.0).** Certyfikat 10xBuilder przyjdzie mailem po zakończeniu okresu certyfikacji. Z feedbacku: docenione rozdzielenie ról (model nie ma pełnej kontroli), działanie bez LLM i trzymanie zakresu („Największym wyzwaniem był zakres, nie kod”). Kolejne edycje 10xDevs: wiosna 2027 (lista oczekujących).

**Zgłoszenie 10xBuilder wysłane 6.12.2026 (drugi termin, bez wyróżnienia).** W formularzu: zrzuty testów (Vitest 289/289 na `main` `6a3fc20`; CI: pgTAP 30/30, smoke 82/0) i komentarz autora (≤ 1000 znaków). Przed wysłaniem: README jako przewodnik oceniającego (PR #52, #54), skan sekretów w historii gita (czysto, wzorcami), schemat produkcyjnej bazy zgodny z `main` (zapytanie autora 20/20), testy na telefonie autora i Karoliny (uwagi w backlogu, PR #53). Obowiązywał feature freeze i design freeze. Wymagania obowiązkowe:

| Wymaganie                      | Stan                                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kontrola dostępu               | ✅ magic link (FR-001), PR #8, #9; RLS na danych, izolacja drugiego użytkownika w smoke                                                                                 |
| Dokumenty kontekstowe          | ✅ `prd.md`, `tech-stack.md`, `infrastructure.md`, `roadmap.md`, `lessons.md` (7 lekcji), `AGENTS.md`                                                                   |
| Test z perspektywy użytkownika | ✅ `scripts/smoke.mjs` (45 kroków: logowanie, zgoda na AI, zrzut → propozycja → plan → `/dzisiaj`, historia z edycją i usuwaniem, użytkownik B) i `npm test` (169) w CI |
| Publiczny URL                  | ✅ https://trzy.lukasz-boltryk.workers.dev, auto-deploy po merge'u do `main`                                                                                            |
| **CRUD sensowny dla domeny**   | ✅ Create/Read (S-01) i Update/Delete zrzutów na `/historia` (S-07) na produkcji; B dostaje 404 na cudzy zrzut (smoke)                                                  |
| **Logika biznesowa**           | ✅ walidator (limit 3, `source_text`, twarde terminy), dzień od 4:00, limit 20/dzień — na produkcji z prawdziwym modelem                                                |

## Cel na 6.12 (decyzja autora, 2026-11-28)

Cały kamień milowy M-1 z `context/foundation/roadmap.md` (F-01 + S-01…S-09, wszystkie konieczne FR). Punkt bezpieczny osiągnięty: F-01 ✅ → S-01 ✅ → S-07 ✅ (pełny CRUD). S-09 (zgoda), decyzja o `token_hash` w logach i F2 (niżej) muszą być gotowe przed pierwszym testerem.

**S-01 `first-sorted-day` — zrobione i zarchiwizowane** (PR #25, merge `4ea2b2c`; zamknięcie i archiwum w PR z gałęzi `claude/upbeat-knuth-aozkzg`). Archiwum: `context/archive/2026-11-28-first-sorted-day/` (plan z Progress 100%, przeglądy faz 1–4, `follow-ups/review-fixes.md`). Na produkcji: migracja zastosowana, model Claude Haiku 5.5 przez OpenRouter (ZDR), test autora 28.11 przeszedł (2 pozycje na dziś → `/dzisiaj`, log bez treści). Przegląd PR #25 w porcjach **nie odbył się przed merge'em** — do zrobienia po fakcie, jeśli autor zechce.

**`proposal-quality` — zrobione i zarchiwizowane** (PR #27, #28; archiwum: `context/archive/2026-11-29-proposal-quality/`). Prompt v2 autora z godziną w Warszawie, zależnościami, kolejnością modelu, partnerskim „my” raz; walidator wymusza „Dzisiaj” tylko dla twardych terminów na dziś i minionych; `/dzisiaj` z sekcją „Z terminem na dziś”. Wszystkie testy na produkcji ✅, w tym zrzut nocny 29.11 o 23:43 (na dziś tylko spanie).

**S-09 `ai-consent` — zrobione i zarchiwizowane** (PR #31, merge `85d57d6`; archiwum: `context/archive/2026-11-29-ai-consent/`). Tabela `ai_consents` z RLS (jeden wiersz na osobę, `CONSENT_VERSION = 1`), bramka 403 `consent_required` w `runProposal` przed limitem dziennym (fail closed), karta zgody nad polem przy pierwszym „Uporządkuj”, strona `/zgoda` z wycofaniem, treść v1 zaakceptowana przez autora. Migracja na produkcji przed merge'em, przegląd w 3 porcjach, test na telefonie (zgoda, wycofanie, karta wraca) i `wrangler tail` ✅. Łatka 30.11 (`afafb4c`): „Co wysyłamy do AI” otwiera się w nowej karcie, bo przejście kasowało tekst i propozycję (zgłoszenie autora); pełne rozwiązanie w S-03.

**S-07 `dump-history` — zrobione i zarchiwizowane** (PR #29, merge `06e0a81`; archiwum: `context/archive/2026-11-29-dump-history/`). `/historia`: 20 zrzutów na stronę, „Pokaż starsze” jako link z kursorem `(created_at, id)`, „Popraw tekst” (trigger `updated_at`, „edytowano”), usuwanie z kaskadą po potwierdzeniu „Usunąć zrzut i N spraw z niego?”. Migracja `updated_at` na produkcji zastosowana przed merge'em, przegląd w 3 porcjach przed merge'em (jedna poprawka), test autora na telefonie i `wrangler tail` ✅. Bez formalnego `/10x-impl-review` (zgoda autora przy archiwizacji). Lekcja nr 7: „Test negatywny potrzebuje pozytywnego strażnika”.

**S-03 `never-lose-dump` — zrobione i zarchiwizowane** (PR #33, #34, #35; archiwum: `context/archive/2026-12-01-never-lose-dump/`). Szkic w `localStorage` (`trzy:draft:v1:<user_id>`, `src/lib/draft.ts`), tryb bez AI („Spróbuj ponownie”, „Wybierz sam do 3 rzeczy”, `src/lib/fragments.ts`). Testy autora na telefonie 3.4–3.6 ✅ (1.12, `wrangler tail` ze strażnikiem). Uwagi Karoliny w PR #35: jedna główna akcja naraz (`src/lib/dump-view.ts`: przy wyniku pole zwinięte z „Popraw tekst”, „Biorę to” fioletowe, przy zgodzie bez drugiego „Uporządkuj”, fokus na nagłówku wyniku), przegląd w 3 porcjach, test na telefonie ✅. Luka: podpięcie `dumpView` w `DumpFlow` bez testu e2e (Playwright jeszcze niezainstalowany). Backlog: dzielenie zrzutu bez AI (A/B/C), podwójny przycisk w trybie bez AI.

**Ciasteczko sesji `session-cookie-httponly` — zrobione i zarchiwizowane** (PR #37; archiwum: `context/archive/2026-12-01-session-cookie-httponly/`). Pierwsza zmiana przez `/10x-new-plan` → `/10x-implement` → `/10x-archive` ze skillami m2l4 w sesji. `httpOnly: true`, `secure` w buildzie prod, `sameSite: lax`; krok smoke ze strażnikiem; test autora na telefonie i w DevTools ✅.

**S-08 `delete-all-data` — zrobione i zarchiwizowane** (PR #39; archiwum: `context/archive/2026-12-01-delete-all-data/`). Funkcja `delete_my_account()` (security definer, tylko `auth.uid()`, kaskada z `auth.users` na 4 tabele), `DELETE /api/account`, sekcja na `/zgoda` z linkiem z `/historia`, `clearAllDrafts`, smoke z użytkownikiem C. Przegląd planu (F1, F2), test na produkcji 2.12 ✅. **Merge był przed migracją i przed przeglądem** (migracja i przegląd po fakcie, bez szkód) → lekcja nr 8 „Zastosuj migrację na produkcji przed merge’em zależnego kodu”.

**S-04 `today-done-and-undo` — zrobione i zarchiwizowane** (PR #41; poprawki F2/F3 i archiwum w kolejnym PR; archiwum: `context/archive/2026-12-02-today-done-and-undo/`). Odhaczanie przez istniejące `items.status` (`active` ↔ `done`), bez migracji i bez `done_at` (decyzja autora; `done_at` do rozstrzygnięcia w S-05). `PATCH /api/items/[id]` (zod + filtr `status IN (active, done)` w `UPDATE`), wyspa `TodayList.tsx` z paskiem „Zrobione · Cofnij”, delikatną animacją (wyłączoną przy „ogranicz ruch”) i blokadą pozycji w locie. Zrobione z planu zostają przekreślone i liczą się do limitu 3; zrobione terminy z „Później” znikają po przeładowaniu. Przegląd planu: 4 ustalenia (F1 smoke liczy tytuły w kartach, F2 krok B po zalogowaniu B, F3 wyścig kliknięć, F4 testy ręczne po merge'u). Luka: filtr statusu w magazynie bez testu jednostkowego (jak `dumps-store`), kliknięcia bez e2e (Playwright). Test autora na telefonie i `wrangler tail` 3.12 ✅ (2.4 częściowo: jedna pozycja na dziś). `/10x-impl-review`: APPROVED; F2 (podwójne dotknięcie → blokada `useRef`) i F3 (`timeZone` w dacie) poprawione, F1 (test SQL filtra statusu) i F5 (jeden typ statusu) → S-05 (`follow-ups/review-fixes.md`).

**Stan FR (3.12):** 11/15 koniecznych FR na produkcji (001–006, 009, 010, 011, 014, 015). Zostają S-05 (FR-012), S-02 (FR-007, FR-008), S-06 (FR-013). Przed pierwszym testerem: `token_hash` w logach (widoczny w `wrangler tail` przy `/auth/confirm?token_hash=…`, potwierdzone ponownie 3.12), F2, polityka prywatności, limit maili Supabase (`over_email_send_rate_limit`, 429 przy kilku linkach w minutę, 3.12).

**m2l5 `today-ui-contract` — PR A zmergowany i wdrożony (4.12, ok. 21:00; PR #43, merge `ebf1e83`).** Redesign „TRZY · Joyful Productivity” (wzór Amie), koncepcja **A · Agenda** wybrana przez autora spośród trzech prototypów (`prototypes/`). Fazy 1–3: tokeny + Inter (`@fontsource-variable/inter`), `Button` pigułka 44 px, logo z trzema kropkami, dolny pływający pasek nawigacji, logowanie z ilustracją bloków, Nowy zrzut i Dzisiaj w języku A, Historia i Zgoda; **motyw jasny/ciemny według ustawień telefonu** (skrypt inline w `<head>`); literały kolorów w UI 103 → 0; kontrast zmierzony na wyrenderowanych stronach (222 pomiary, 0 FAIL, min. tekst 7,02:1); poprawka WCAG 2.2 2.4.11 (`scroll-pb-40`, fokus nie chowa się pod paskiem). Przegląd w 3 porcjach przed merge'em, CI i smoke zielone, produkcja sprawdzona zapytaniem. **Do zrobienia ręcznie na telefonie:** 1.6, 2.6, 3.5, 3.6 z `plan.md` (m.in. iPhone: pasek przy pasku gestów, `safe-area`). **PR B** (fazy 4–5: stany + kitchen-sink `/dev/dzisiaj-stany`, `lint:ui` z regexem `(?![-\w])`, blok UI w `AGENTS.md`) na nowej gałęzi od `main` — po S-05 albo po certyfikacji. Lekcje nr 9 i 10 dopisane (bramki na stanie commita; zasłonięty fokus przy przyklejonych elementach).

**Po PR #43 (4.12 wieczorem):** PR #44 — przełącznik motywu; PR #45 — zakładka i przyciski „Wpisz” zamiast „Zrzut” (propozycja autora; „zrzut” zostaje jako nazwa zapisanego obiektu) oraz dwa przyciski motywu Jasny / Ciemny: bez wyboru motyw idzie za urządzeniem, pierwsze kliknięcie zapisuje wybór w `localStorage` `trzy:theme` (wariant A, potwierdzony przez autora). Logika `src/lib/theme.ts` (testy), DOM `src/lib/theme-toggle.ts`, skrypt inline w `Layout.astro`. Wszystko na produkcji (`main` `33260d7`), CI i smoke zielone. Do sprawdzenia na telefonie: kroki ręczne z `today-ui-contract/plan.md` (1.6, 2.6, 3.5, 3.6) i przełącznik motywu.

**Po PR #45 (4.12 w nocy):** PR #46 — iPhone safe-area (`viewport-fit=cover`, `env(safe-area-inset-*)` na `body`, narzędzia `bottom-safe-*`, `pb-safe-*`, `scroll-pb-safe-*` w `global.css`); test autora na telefonie ✅. PR #47 — PR B `today-ui-contract` (fazy 4–5) przez `/10x-goal-implement`: stany „Dzisiaj”, `/dev/dzisiaj-stany` (404 na produkcji, sprawdzone `curl`), `npm run lint:ui` w CI z dowodem blokady (`b508732` czerwony, `557f58c` zielony; pierwsza próba padła na prettierze — kandydat na lekcję), blok UI w `AGENTS.md`. Wiersze ręczne 4.5–4.7 i 5.4 czekają na autora. Drobne: na `/dev/dzisiaj-stany` przyklejony pasek błędu (sekcja 2) nachodzi na opis.

**S-05 `new-day-reset` — zrobione i zarchiwizowane (5.12; PR #48, #49; archiwum: `context/archive/2026-12-03-new-day-reset/`).** Migracje `new_day_reset` i `take_for_today` na produkcji przed merge'em (zapytanie kontrolne autora), test na telefonie: twardy termin ze starszego planu dnia w „Z terminem na dziś” ✅ (F2 z S-01 domknięte). `/10x-impl-review`: NEEDS ATTENTION → poprawione F1 (terminy na dziś osobnym zapytaniem bez limitu, test `loadDay` na atrapie PostgREST), F3 (`planOrder` porównuje czas, nie napisy), F5, F6; F2 (deduplikacja tytuł+termin) zaakceptowane przez autora; F4 i minione terminy ponad 20 → `follow-ups/review-fixes.md`. Otwarte ręczne: 3.8 (telefon rano po 4:00, karta i „Weź na dziś”) w `follow-ups/manual-checks.md`.

**`today-ui-contract` (m2l5) — zrobione i zarchiwizowane (5.12; PR #43–#47, #50; archiwum: `context/archive/2026-12-03-today-ui-contract/`).** `/10x-impl-review`: 6 ostrzeżeń, 4 obserwacje → PR #50: formularz logowania (`aria-invalid`, `autocomplete`), „Przejdź do treści”, fokus w historii i zgodzie, widoczny wciśnięty motyw (obrys 15:1 / 13,4:1), stany nieaktywne bez `opacity`, `lint:ui` dla składni v4, motyw bez `localStorage`. Plan ma sekcję „Stan po wdrożeniu”. Testy autora po PR #50 ✅. Otwarte ręczne w `follow-ups/manual-checks.md`.

**Stan FR (5.12):** 12/15 koniecznych FR na produkcji (doszło FR-012). Zostają S-02 (FR-007, FR-008), S-06 (FR-013). Kolejność z 5.12 (zastąpiona 24.12, zob. „Ustalenia z 24.12.2026”): **S-06** (ekran „Później”; pozycje bez twardego terminu wracające do „Później” nie mają dziś widoku — potwierdził test na telefonie), potem B3 (granica dnia per użytkownik). Uwagi testerki z 5.12 w backlogu (NOT NOW). Lekcja nr 11 (dowód blokady czerwony z właściwego powodu). Backlog: pełnoprawna wersja na komputer (pomysł autora 5.12).

**Następny krok:** zob. „Ustalenia z 24.12.2026” na górze.

**Koszt sesji (1.12):** jedna długa sesja (28.11–30.11) zużywała dużo limitu na każdą turę, bo każda odpowiedź czyta cały kontekst (historia, skille kursu, logi CI, powiadomienia PR). Zasada: jedna sesja na wycinek lub dzień, start od tego handoffu; obserwowanie PR tylko gdy potrzebne.

**Pozostałe decyzje i pomysły:** drugie „Tak, wchodzę” przy aktywnej sesji → `/` (do decyzji autora); backlog: wybór tonu (kandydat FR-019), B2 (wieczorny plan na jutro, przed S-05), uwaga przy US-120 (krok przy wydarzeniu: godzina wyjścia).

## Kurs (lekcje)

- Moduł 1 (m1l1–m1l5) zamknięty. Z m1l4 zrobiony przegląd `/10x-rule-review` dla `AGENTS.md` (poprawki w #14).
- m2l1 zrobione: `context/foundation/roadmap.md` (PR #20).
- m2l5 (`/10x-ui`) w toku: audyt, research, plan i przegląd planu dla `/dzisiaj` (3.12); implementacja 4.12.
- m2l2 i m2l3 przećwiczone dwa razy: na F-01 (archiwum `2026-11-28-test-harness-with-mock-ai/`) i na S-01 (5 faz, przegląd po fazach 1–4, archiwum `2026-11-28-first-sorted-day/`).
- Materiały kursu nie są w repo (D14). W nowym kontenerze, z `NODE_USE_ENV_PROXY=1`:
  1. `mkdir -p .claude` (bez tego `get` nie ma gdzie pisać),
  2. `npx @przeprogramowani/10x-cli@latest auth --method email --email <mail autora>`; autor klika link w mailu, sesja CLI ważna ok. godzinę; w trybie auto sesja może zablokować tę komendę — autor zatwierdza ją jawnie,
  3. `npx @przeprogramowani/10x-cli@latest get <lekcja> --course 10xdevs4 --tool claude-code --lang pl --no-course-rules`. Flaga `--no-course-rules` zostawia `CLAUDE.md` nietknięty; paczka zawiera skille wszystkich lekcji do wskazanej włącznie.
  4. Skille pobrane w trakcie sesji nie są widoczne dla narzędzia Skill (wczytuje je start sesji); wtedy czytaj `.claude/skills/<nazwa>/SKILL.md` i wykonuj procedurę wprost.

## Otwarte PR i gałęzie

- Gałąź `claude/intelligent-albattani-pg0s6r`: brak otwartych PR (6.12). Zmergowane 5.12: #48 (S-05), #49 i #50 (poprawki przeglądów), #51 (archiwum), #52 i #54 (README), #53 (uwagi z testów, S-06 przed B3). Zmergowane 4.12: #43–#47. Zmergowane 3.12: #42.
- Gałąź `claude/upbeat-knuth-aozkzg`: archiwum ciasteczka sesji i ten handoff (PR do `main`). Zmergowane 1.12: #34 (testy S-03, handoff), #35 (jedna główna akcja na ekranie zrzutu), #36 (archiwum S-03), #37 (ciasteczko sesji). Zmergowane 30.11: #32 (łatka linku zgody), #33 (S-03). Zmergowane 29.11: #26–#31.
- Ostatnie zmergowane: #23–#24 F-01, #25 S-01 (bez przeglądu w porcjach → lekcja nr 6), #26–#28 (z przeglądem).
- Lekcja z #21: PR, który ma czekać, ma to w pierwszej linii opisu.

## Wdrożenie (stan 2026-11-28)

- Job `deploy` działa (ostatnio po #25, przebieg 73).
- Produkcja: tabele `dumps`, `items`, `ai_runs` i `create_plan` na produkcyjnym Supabase; sekrety Workera `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (Claude Haiku 5.5); `AI_PROVIDER` nieustawione. Szczegóły i znaleziska z testu: dziennik `deploy-plan.md`, 2026-11-28.
- Token Cloudflare w środowisku sesji wygasł po rotacji: do `wrangler tail` z sesji potrzebny nowy (formularz), albo autor uruchamia `npx.cmd wrangler tail trzy` u siebie i wkleja log.
- Lokalnie u autora nie ma Dockera, więc `npx supabase start` nie działa; ręczne testy ekranów robimy na produkcji albo na zrzutach z przeglądarki headless w sesji.

## Środowisko sesji chmurowej

- Sesja może startować z innym repozytorium (np. `boltryk/10x`). Trzy trzeba wtedy dołączyć z prawem zapisu (`add_repo`, `access: push`) i klonować do `/home/user/trzy`.
- Od 3.12 sesja Trzy działa w osobistym środowisku „Trzy” (hosty Default + strony referencji Amie; bez sekretu Cloudflare — był w „Default”, token i tak wygasł).
- Środowisko „Default”: dozwolone hosty `10x-toolkit-api.przeprogramowani.workers.dev` i `trzy.lukasz-boltryk.workers.dev`; sekret sieciowy dla `api.cloudflare.com` (wrangler z `CLOUDFLARE_API_TOKEN=proxy-injected` i `CLOUDFLARE_ACCOUNT_ID`).
- Node w CLI 10x i wrangler potrzebuje `NODE_USE_ENV_PROXY=1`, żeby przejść przez proxy.
- PR, CI i komentarze przez narzędzia GitHub MCP (`gh` działa tylko do wyszukiwania). Sesja nie może ponawiać jobów CI ani czytać sekretów Actions.
- Klon `--depth 1` śledzi tylko `main`: po pushu nowej gałęzi zrób `git fetch origin +refs/heads/<gałąź>:refs/remotes/origin/<gałąź>`, inaczej hook sesji zgłasza „niewypchnięty commit”.
- W `change.md` tytuł bez „: ” w środku (dwukropek ze spacją łamie YAML frontmatter); użyj myślnika.
- W świeżym kontenerze: `npm ci`, potem `npx astro sync` przed `npm run lint` (bez wygenerowanych typów `astro:*` lint pada na `middleware.ts`; CI robi to samo). Kontener ma Node 22, nie 26 z `.nvmrc` — wiążące jest CI.
- Zrzuty ekranu bez Supabase: render wyspy przez React SSR (esbuild z `NODE_PATH=node_modules`) + CSS z `npm run build` albo kompilacja Tailwinda przez `@tailwindcss/node` + `@tailwindcss/oxide` (skrypty w `context/changes/today-ui-contract/screens/` i `preview/`); `page.setContent` nie wczyta plików `file://` — zapisz HTML do pliku i otwórz przez `goto`.
- Docker nie działa, ale jest PostgreSQL 16 (`/usr/lib/postgresql/16/bin`). Migrację da się sprawdzić z atrapą `auth.users`/`auth.uid()` i rolami `anon`/`authenticated`; katalog danych trzymać poza scratchpadem (np. `/var/lib/pgtest`, właściciel `postgres`), bo uprawnienia scratchpadu się resetują i serwer pada.
- `10x-cli auth` w tle czeka na kliknięcie linku przez autora i kończy się sam (`authenticated: true`).
- Windows u autora: PowerShell blokuje `npx`/`npm` (Execution Policy) — podawaj `npx.cmd` / `npm.cmd`.
- openrouter.ai jest zablokowany przez proxy sesji; nazwy pól API brane z typów `@openrouter/sdk` na npm.
- Pierwsza edycja pliku `.md`, który nie przeszedł przez prettiera, przeformatuje cały plik (lint-staged). Formatowanie dawaj osobnym commitem przed zmianą treści (jak w #17).
- Strony platform (vercel.com, fly.io itd.) są zablokowane; dokumentację Cloudflare czytać z `raw.githubusercontent.com/cloudflare/cloudflare-docs`.

## Tryb pracy z autorem

Obowiązują zasady z sekcji „Współpraca z autorem: tryb nauki” w `CLAUDE.md` (plan do akceptacji, małe kroki, pytanie kontrolne, schemat na stronie „Mapa projektu Trzy”, przegląd PR w porcjach, merge robi autor). Wszystko po polsku, bez wtrąceń po angielsku.

## Ryzyka do pamiętania

- Termin: upload 5.12, certyfikacja 6.12; wymagania obowiązkowe certyfikacji spełnione. Przed pierwszym testerem: S-09 ✅; zostają decyzja o `token_hash` w logach i polityka prywatności (F2 w PR #48).
- **F2 z przeglądu fazy 4 S-01:** domknięte w S-05 (PR #48), sprawdzone na produkcji 5.12.
- `token_hash` w logach Cloudflare: platforma loguje adres żądania, a jednorazowy kod jest w `?` linku z maila (ważny ok. godzinę przed użyciem). Rozstrzygnąć przed pierwszym testerem: wyłączyć logi żądań (`observability.logs.invocation_logs`, do sprawdzenia w dokumentacji), przenieść kod do `#` albo świadomie zaakceptować. Dziennik: `deploy-plan.md`, 2026-11-28.
- RODO: brak polityki prywatności — przed pierwszym testerem. Polityka dostawcy AI ustalona w planie S-01: `data_collection: "deny"`, `zdr: true`, `require_parameters: true`.
- SMTP: Gmail z hasłem aplikacji; przy własnej domenie przejście na Resend (tylko ustawienia Supabase).
- Plan Workers Paid jest wymagany (10 ms CPU na darmowym).
- Supabase CLI w CI przypięty do 2.122.1; sekcja `[inbucket]` w `supabase/config.toml` do zamiany na `[local_smtp]` przy przejściu na v3.
