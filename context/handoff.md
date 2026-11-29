# Handoff: stan projektu Trzy (2026-11-29, ok. 14:45)

Punkt startowy dla nowej sesji agenta. Ta wersja jest na `main` (po PR zamykającym S-01). Czytaj razem z `CLAUDE.md` (tryb nauki), `AGENTS.md`, `context/foundation/` i `context/deployment/deploy-plan.md`. Aktualizuj przy każdej zmianie sesji; starsze wersje są w historii gita. Na starcie sesji: lekcja „Sprawdź gałąź i HEAD” z `lessons.md`.

## Termin

Certyfikacja 6.12.2026 (decyzja D13), zostało 8 dni (stan na 28.11, ok. 23:30). Wymagania obowiązkowe: kontrola dostępu, CRUD sensowny dla domeny, logika biznesowa, dokumenty kontekstowe, co najmniej jeden test z perspektywy użytkownika; mile widziany publiczny URL.

| Wymaganie                      | Stan                                                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Kontrola dostępu               | ✅ magic link (FR-001), PR #8, #9; RLS na danych, izolacja drugiego użytkownika w smoke                                     |
| Dokumenty kontekstowe          | ✅ `prd.md`, `tech-stack.md`, `infrastructure.md`, `roadmap.md`, `lessons.md` (6 lekcji), `AGENTS.md`                       |
| Test z perspektywy użytkownika | ✅ `scripts/smoke.mjs` (24 kroki: logowanie, zrzut → propozycja → plan → `/dzisiaj`, użytkownik B) i `npm test` (81) w CI   |
| Publiczny URL                  | ✅ https://trzy.lukasz-boltryk.workers.dev, auto-deploy po merge'u do `main`                                                |
| **CRUD sensowny dla domeny**   | 🟡 Create i Read (zrzut, plan, `/dzisiaj`) działają na produkcji (S-01); Update/Delete przychodzą z S-07 (historia zrzutów) |
| **Logika biznesowa**           | ✅ walidator (limit 3, `source_text`, twarde terminy), dzień od 4:00, limit 20/dzień — na produkcji z prawdziwym modelem    |

## Cel na 6.12 (decyzja autora, 2026-11-28)

Cały kamień milowy M-1 z `context/foundation/roadmap.md` (F-01 + S-01…S-09, wszystkie konieczne FR). Punkt bezpieczny: F-01 ✅ → S-01 ✅ → **S-07** (Update/Delete domyka CRUD). S-09 (zgoda), decyzja o `token_hash` w logach i F2 (niżej) muszą być gotowe przed pierwszym testerem.

**S-01 `first-sorted-day` — zrobione i zarchiwizowane** (PR #25, merge `4ea2b2c`; zamknięcie i archiwum w PR z gałęzi `claude/upbeat-knuth-aozkzg`). Archiwum: `context/archive/2026-11-28-first-sorted-day/` (plan z Progress 100%, przeglądy faz 1–4, `follow-ups/review-fixes.md`). Na produkcji: migracja zastosowana, model Claude Haiku 5.5 przez OpenRouter (ZDR), test autora 28.11 przeszedł (2 pozycje na dziś → `/dzisiaj`, log bez treści). Przegląd PR #25 w porcjach **nie odbył się przed merge'em** — do zrobienia po fakcie, jeśli autor zechce.

**`proposal-quality` — wdrożone, czeka na 2 zrzuty wieczorne** (PR #27, #28; plan: `context/changes/proposal-quality/plan.md`). Prompt v2 autora („TRZY — ASYSTENT DNIA v2.0”) z godziną w Warszawie, zależnościami, kolejnością modelu na ekranie, partnerskim „my” dokładnie raz (przy ≥ 2 pozycjach), karta bez etykiety „Pierwszy krok:”; walidator wymusza „Dzisiaj” tylko dla twardych terminów na dziś i minionych (termin na jutro decyduje model); `/dzisiaj` pokazuje sekcję „Z terminem na dziś” z zapisanego „Później”. Reguły 1, 6, 7 w `AGENTS.md` zmienione decyzją autora. Progress: 3.1–3.3, 3.5, 3.7 ✅; **otwarte 3.6 (zrzut ok. 18:00: „Wyjść na spacer z psem. Do jutra do 9 wysłać raport do Marty. Ugotować kolację.” → raport w „Dzisiaj”) i 3.4 (ok. 23:30: „Położyć się spać. Wstać o 7. Zrobić obiad.” → na dziś tylko spanie)**. Potem: `change.md` → implemented, `/10x-archive proposal-quality`, mapa projektu.

**S-07 `dump-history` — plan po przeglądzie (SOUND)**, gałąź `claude/upbeat-knuth-aozkzg` (commity `abc7205`, `b34ffed`, jeszcze bez PR). Plan: `context/changes/dump-history/plan.md`, 10 decyzji autora (kaskada przy usuwaniu z potwierdzeniem „Usunąć zrzut i N spraw z niego?”, edycja tylko tekstu, `updated_at` triggerem, `/historia`, `PATCH`/`DELETE /api/dumps/[id]`, smoke z użytkownikiem B). **Następny krok: `/10x-implement dump-history phase 1`** (migracja `updated_at`, `src/lib/dumps.ts`, endpointy) — autor zostawił tryb do uznania agenta; rekomendacja: migrację pisać w kontekście (przegląd 1.6 autora), resztę można delegować. Migracja na produkcji przed merge'em (faza 3).

**Pozostałe decyzje i pomysły:** drugie „Tak, wchodzę” przy aktywnej sesji → `/` (do decyzji autora); backlog: wybór tonu (kandydat FR-019), B2 (wieczorny plan na jutro, przed S-05), uwaga przy US-120 (krok przy wydarzeniu: godzina wyjścia).

## Kurs (lekcje)

- Moduł 1 (m1l1–m1l5) zamknięty. Z m1l4 zrobiony przegląd `/10x-rule-review` dla `AGENTS.md` (poprawki w #14).
- m2l1 zrobione: `context/foundation/roadmap.md` (PR #20).
- m2l2 i m2l3 przećwiczone dwa razy: na F-01 (archiwum `2026-11-28-test-harness-with-mock-ai/`) i na S-01 (5 faz, przegląd po fazach 1–4, archiwum `2026-11-28-first-sorted-day/`).
- Materiały kursu nie są w repo (D14). W nowym kontenerze, z `NODE_USE_ENV_PROXY=1`:
  1. `mkdir -p .claude` (bez tego `get` nie ma gdzie pisać),
  2. `npx @przeprogramowani/10x-cli@latest auth --method email --email <mail autora>`; autor klika link w mailu, sesja CLI ważna ok. godzinę; w trybie auto sesja może zablokować tę komendę — autor zatwierdza ją jawnie,
  3. `npx @przeprogramowani/10x-cli@latest get <lekcja> --course 10xdevs4 --tool claude-code --lang pl --no-course-rules`. Flaga `--no-course-rules` zostawia `CLAUDE.md` nietknięty; paczka zawiera skille wszystkich lekcji do wskazanej włącznie.
  4. Skille pobrane w trakcie sesji nie są widoczne dla narzędzia Skill (wczytuje je start sesji); wtedy czytaj `.claude/skills/<nazwa>/SKILL.md` i wykonuj procedurę wprost.

## Otwarte PR i gałęzie

- Gałąź `claude/upbeat-knuth-aozkzg`: plan S-07 (bez PR). Zmergowane 29.11: #26 (archiwum S-01), #27 (`proposal-quality`), #28 (ciepło promptu).
- Ostatnie zmergowane: #23–#24 F-01, #25 S-01 (bez przeglądu w porcjach → lekcja nr 6), #26–#28 (z przeglądem).
- Lekcja z #21: PR, który ma czekać, ma to w pierwszej linii opisu.

## Wdrożenie (stan 2026-11-28)

- Job `deploy` działa (ostatnio po #25, przebieg 73).
- Produkcja: tabele `dumps`, `items`, `ai_runs` i `create_plan` na produkcyjnym Supabase; sekrety Workera `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (Claude Haiku 5.5); `AI_PROVIDER` nieustawione. Szczegóły i znaleziska z testu: dziennik `deploy-plan.md`, 2026-11-28.
- Token Cloudflare w środowisku sesji wygasł po rotacji: do `wrangler tail` z sesji potrzebny nowy (formularz), albo autor uruchamia `npx.cmd wrangler tail trzy` u siebie i wkleja log.
- Lokalnie u autora nie ma Dockera, więc `npx supabase start` nie działa; ręczne testy ekranów robimy na produkcji albo na zrzutach z przeglądarki headless w sesji.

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

- Termin: S-01 na produkcji, zostało 8 dni; brakuje Update/Delete (S-07) do pełnego CRUD. Nie rozszerzać zakresu przed S-07.
- **F2 z przeglądu fazy 4 S-01 (przed pierwszym testerem):** po drugim „Biorę to” tego samego dnia twardy termin z wcześniejszego planu znika z widoku — nie ma go w „Dzisiaj” ani w „Później” (reguła 7). Rozstrzygnąć w S-02 albo w wycinku z resetem dnia. Szczegóły: `context/archive/2026-11-28-first-sorted-day/follow-ups/review-fixes.md`.
- `token_hash` w logach Cloudflare: platforma loguje adres żądania, a jednorazowy kod jest w `?` linku z maila (ważny ok. godzinę przed użyciem). Rozstrzygnąć przed pierwszym testerem: wyłączyć logi żądań (`observability.logs.invocation_logs`, do sprawdzenia w dokumentacji), przenieść kod do `#` albo świadomie zaakceptować. Dziennik: `deploy-plan.md`, 2026-11-28.
- RODO: brak polityki prywatności — przed pierwszym testerem. Polityka dostawcy AI ustalona w planie S-01: `data_collection: "deny"`, `zdr: true`, `require_parameters: true`.
- SMTP: Gmail z hasłem aplikacji; przy własnej domenie przejście na Resend (tylko ustawienia Supabase).
- Plan Workers Paid jest wymagany (10 ms CPU na darmowym).
- Supabase CLI w CI przypięty do 2.122.1; sekcja `[inbucket]` w `supabase/config.toml` do zamiany na `[local_smtp]` przy przejściu na v3.
