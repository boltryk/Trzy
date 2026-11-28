# Handoff: stan projektu Trzy (2026-11-28, wieczór)

Punkt startowy dla nowej sesji agenta. **Ta wersja leży na gałęzi `feat/first-sorted-day`** (na `main` jest starsza, sprzed planu S-01): w nowej sesji najpierw `git fetch origin feat/first-sorted-day` i `git switch feat/first-sorted-day`. Czytaj razem z `CLAUDE.md` (tryb nauki), `AGENTS.md`, `context/foundation/` i `context/deployment/deploy-plan.md`. Aktualizuj przy każdej zmianie sesji; starsze wersje są w historii gita.

## Termin

Certyfikacja 6.12.2026 (decyzja D13), zostało 8 dni (stan na 28.11, ok. 19:30). Wymagania obowiązkowe: kontrola dostępu, CRUD sensowny dla domeny, logika biznesowa, dokumenty kontekstowe, co najmniej jeden test z perspektywy użytkownika; mile widziany publiczny URL.

| Wymaganie                      | Stan                                                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Kontrola dostępu               | ✅ magic link (FR-001), PR #8, #9                                                                     |
| Dokumenty kontekstowe          | ✅ `prd.md`, `tech-stack.md`, `infrastructure.md`, `roadmap.md`, `lessons.md` (4 lekcje), `AGENTS.md` |
| Test z perspektywy użytkownika | ✅ `scripts/smoke.mjs` (12 kroków logowania) i `npm test` (9 testów, Vitest) w CI                     |
| Publiczny URL                  | ✅ https://trzy.lukasz-boltryk.workers.dev, auto-deploy po merge'u do `main`                          |
| **CRUD sensowny dla domeny**   | 🟡 tabele z RLS i zapis planu gotowe (S-01 fazy 1, 3), brak ekranów (faza 4) i S-07                   |
| **Logika biznesowa**           | 🟡 walidator, dzień 4:00, limit dzienny, endpointy — 75 testów (S-01 fazy 2–3); brak UI i smoke       |

## Cel na 6.12 (decyzja autora, 2026-11-28)

Cały kamień milowy M-1 z `context/foundation/roadmap.md` (F-01 + S-01…S-09, wszystkie konieczne FR). Punkt bezpieczny: po F-01 → S-01 → S-07 oba brakujące wymagania (CRUD, logika biznesowa) są domknięte; dlatego te trzy idą pierwsze, a S-09 (zgoda) i decyzja o `token_hash` w logach muszą być gotowe przed pierwszym testerem. F-01 zrobione i zarchiwizowane (#23, #24).

**S-01 `first-sorted-day` (PR #25, szkic, gałąź `feat/first-sorted-day`):** fazy 1–3 z 5 zaimplementowane, każda po `/10x-impl-review` (APPROVED) i triage; CI zielone. `change.md`: `status: impl_reviewed`. Raporty: `context/changes/first-sorted-day/reviews/impl-review-phase-{1,2,3}.md`; zadania na kolejne fazy: `follow-ups/review-fixes.md` (**przeczytać przed fazą 4**).

| Faza      | Commit                        | Co jest                                                                                                                                                                                                                                          |
| --------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Dane   | `bd10c4c`, przegląd `8fa6f37` | migracja `supabase/migrations/20261128181000_first_sorted_day.sql`: `dumps`, `items` (klucz `(dump_id, user_id)`), `ai_runs` tylko select+insert, `create_plan` (`security invoker`, ≤ 3 „today”)                                                |
| 2. Logika | `6c95580`, przegląd `d3dc9de` | `src/lib/day.ts` (`dayKey`, `isDueByTomorrow` — miniony twardy termin = dziś, decyzja autora), `src/lib/proposal.ts` (C → B → D → A, wadliwa pozycja → `rejected`, `source_text` ≥ 3 litery), `src/lib/ai/{openrouter-provider,prompt,index}.ts` |
| 3. API    | `125f684`, przegląd `bbfb51d` | `src/lib/plan-service.ts` (logika + `PlanStore`), `src/lib/plan-store.ts` (adapter Supabase — **jeszcze niewywołany na prawdziwej bazie**), `src/lib/api-request.ts`, `src/pages/api/{proposal,plan}.ts`                                         |

**Następny krok:** nowa sesja → `/10x-implement first-sorted-day phase 4`. Przed kodem: `plan.md` (faza 4), `follow-ups/review-fixes.md` — w fazie 4 dochodzi **smoke API** (F1 z przeglądu fazy 3: `AI_PROVIDER=mock` w jobie `smoke` + `POST /api/proposal` z `SAMPLE_DUMP` i `POST /api/plan`), a test 4.5 wkleja `SAMPLE_DUMP` (F3 z przeglądu fazy 2). Ćwiczenie z autorem przed fazą 4: jak sam zmieniłby `PROTECTED_ROUTES`, żeby chronić `/`, ale nie przechwycić `/auth/*` i `/api/auth/*`.

## Kurs (lekcje)

- Moduł 1 (m1l1–m1l5) zamknięty. Z m1l4 zrobiony przegląd `/10x-rule-review` dla `AGENTS.md` (poprawki w #14).
- m2l1 zrobione: `context/foundation/roadmap.md` (PR #20).
- m2l2 i m2l3 przećwiczone na F-01: `/10x-new` → `/10x-plan` → `/10x-plan-review` → `/10x-implement` (3 fazy) → `/10x-impl-review` → `/10x-archive`. Archiwum: `context/archive/2026-11-28-test-harness-with-mock-ai/`.
- Teraz: ten sam łańcuch dla S-01 — `/10x-implement` fazy 1–3 zrobione, po każdej `/10x-impl-review` z triage. Paczka `get m2l3` zawiera wszystkie skille potrzebne do końca M-1.
- Materiały kursu nie są w repo (D14). W nowym kontenerze, z `NODE_USE_ENV_PROXY=1`:
  1. `mkdir -p .claude` (bez tego `get` nie ma gdzie pisać),
  2. `npx @przeprogramowani/10x-cli@latest auth --method email --email <mail autora>`; autor klika link w mailu, sesja CLI ważna kilka godzin,
  3. `npx @przeprogramowani/10x-cli@latest get <lekcja> --course 10xdevs4 --tool claude-code --lang pl --no-course-rules`. Flaga `--no-course-rules` zostawia `CLAUDE.md` nietknięty; paczka zawiera skille wszystkich lekcji do wskazanej włącznie.

## Otwarte PR i gałęzie

- **PR #25** (szkic) z gałęzi `feat/first-sorted-day`, pierwsza linia opisu: „Nie mergować przed fazą 5”. Roadmapa S-01 → `in-progress`. Progress w `plan.md`: fazy 1–3 odhaczone z SHA. Sesja obserwowała PR (`subscribe_pr_activity`) — nowa sesja musi zasubskrybować ponownie, jeśli ma czekać na CI.
- Ostatnie zmergowane: #18–#19 handoff i log produkcyjny, #20 roadmapa, #21 przypadkowy merge F-01 po fazie 1 → #22 revert → #23 F-01 od nowa, #24 przegląd implementacji i archiwizacja F-01.
- Lekcja z #21: merge przed końcem planu wymagał revertu i „revertu revertu”; dlatego ostrzeżenie w opisie PR.

## Wdrożenie (stan 2026-11-28)

- Job `deploy` działa (ostatnio po #23, przebieg 48: `npm test` w jobie `ci`, potem `deploy`).
- S-01 wymaga przed merge'em: migracji na produkcyjnym Supabase, klucza i modelu OpenRouter (ZDR + `json_schema`, do potwierdzenia w panelu — openrouter.ai jest zablokowany w sesji), sekretów Workera `OPENROUTER_API_KEY` i `OPENROUTER_MODEL`. Kolejność w planie, kryteria 5.9 i 5.4.
- Log z #15 potwierdzony na produkcji 2026-11-28 (`auth.confirm.failed { code: 'otp_expired', status: 403 }`); szczegóły w dzienniku `deploy-plan.md`.
- Token Cloudflare w środowisku sesji wygasł po rotacji: do `wrangler tail` z sesji potrzebny nowy (formularz), albo autor uruchamia `tail` u siebie.

## Środowisko sesji chmurowej

- Sesja może startować z innym repozytorium (np. `boltryk/10x`). Trzy trzeba wtedy dołączyć z prawem zapisu (`add_repo`, `access: push`) i klonować do `/home/user/trzy`.
- Środowisko „Default”: dozwolone hosty `10x-toolkit-api.przeprogramowani.workers.dev` i `trzy.lukasz-boltryk.workers.dev`; sekret sieciowy dla `api.cloudflare.com` (wrangler z `CLOUDFLARE_API_TOKEN=proxy-injected` i `CLOUDFLARE_ACCOUNT_ID`).
- Node w CLI 10x i wrangler potrzebuje `NODE_USE_ENV_PROXY=1`, żeby przejść przez proxy.
- PR, CI i komentarze przez narzędzia GitHub MCP (`gh` działa tylko do wyszukiwania). Sesja nie może ponawiać jobów CI ani czytać sekretów Actions.
- Klon `--depth 1` śledzi tylko `main`: po pushu nowej gałęzi zrób `git fetch origin +refs/heads/<gałąź>:refs/remotes/origin/<gałąź>`, inaczej hook sesji zgłasza „niewypchnięty commit”.
- W `change.md` tytuł bez „: ” w środku (dwukropek ze spacją łamie YAML frontmatter); użyj myślnika.
- W świeżym kontenerze: `npm ci`, potem `npx astro sync` przed `npm run lint` (bez wygenerowanych typów `astro:*` lint pada na `middleware.ts`; CI robi to samo). Kontener ma Node 22, nie 26 z `.nvmrc` — wiążące jest CI.
- Docker nie działa, ale jest PostgreSQL 16 (`/usr/lib/postgresql/16/bin`). Migrację da się sprawdzić z atrapą `auth.users`/`auth.uid()` i rolami `anon`/`authenticated`; katalog danych trzymać poza scratchpadem (np. `/var/lib/pgtest`, właściciel `postgres`), bo uprawnienia scratchpadu się resetują i serwer pada.
- `10x-cli auth` w tle czeka na kliknięcie linku przez autora i kończy się sam (`authenticated: true`).
- Windows u autora: PowerShell blokuje `npx`/`npm` (Execution Policy) — podawaj `npx.cmd` / `npm.cmd`.
- openrouter.ai jest zablokowany przez proxy sesji; nazwy pól API brane z typów `@openrouter/sdk` na npm.
- Pierwsza edycja pliku `.md`, który nie przeszedł przez prettiera, przeformatuje cały plik (lint-staged). Formatowanie dawaj osobnym commitem przed zmianą treści (jak w #17).
- Strony platform (vercel.com, fly.io itd.) są zablokowane; dokumentację Cloudflare czytać z `raw.githubusercontent.com/cloudflare/cloudflare-docs`.

## Tryb pracy z autorem

Obowiązują zasady z sekcji „Współpraca z autorem: tryb nauki” w `CLAUDE.md` (plan do akceptacji, małe kroki, pytanie kontrolne, schemat na stronie „Mapa projektu Trzy”, przegląd PR w porcjach, merge robi autor). Wszystko po polsku, bez wtrąceń po angielsku.

## Ryzyka do pamiętania

- Termin: rdzeń MVP ma logikę i API (S-01 fazy 1–3), ale bez ekranów i bez testu na prawdziwej bazie; zostało 8 dni. Punkt bezpieczny: S-01 i S-07. Najbliższe ryzyko: adapter `plan-store.ts` (pierwsze wywołanie w smoke fazy 4).
- `token_hash` w logach Cloudflare: platforma loguje adres żądania, a jednorazowy kod jest w `?` linku z maila (ważny ok. godzinę przed użyciem). Rozstrzygnąć przed pierwszym testerem: wyłączyć logi żądań (`observability.logs.invocation_logs`, do sprawdzenia w dokumentacji), przenieść kod do `#` albo świadomie zaakceptować. Dziennik: `deploy-plan.md`, 2026-11-28.
- RODO: brak polityki prywatności — przed pierwszym testerem. Polityka dostawcy AI ustalona w planie S-01: `data_collection: "deny"`, `zdr: true`, `require_parameters: true`.
- SMTP: Gmail z hasłem aplikacji; przy własnej domenie przejście na Resend (tylko ustawienia Supabase).
- Plan Workers Paid jest wymagany (10 ms CPU na darmowym).
- Supabase CLI w CI przypięty do 2.122.1; sekcja `[inbucket]` w `supabase/config.toml` do zamiany na `[local_smtp]` przy przejściu na v3.
