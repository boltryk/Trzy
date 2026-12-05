# Trzy

**„Masz dziś trzy rzeczy. Reszta może poczekać.”**

Asystent dnia dla osób, którym trudno zacząć (często z ADHD). Wpisujesz wszystko, co masz w głowie, w jedno pole. AI proponuje najwyżej trzy rzeczy na dziś, każdą z pierwszym małym krokiem; resztę odkłada do „Później”. **Ty zatwierdzasz** — bez zatwierdzenia nic nie jest zapisane. Aplikacja nie diagnozuje i nie leczy.

- **Aplikacja:** https://trzy.lukasz-boltryk.workers.dev (logowanie linkiem z maila)
- **Projekt zaliczeniowy:** 10xDevs 4.0, blok **10xBuilder**
- **Stack:** Astro 7 (SSR) + React 19 + Tailwind 4 na Cloudflare Workers, Supabase (Postgres, RLS, magic link), OpenRouter (model z ZDR)

---

## Dla oceniającego: 5 kryteriów 10xBuilder → gdzie to jest

| Kryterium                             | Co zrobione                                                                                                                                                                                                                                                                | Kod                                                                                                                                                                          | Testy i dowody                                                                                                                                                    |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Kontrola dostępu**               | Logowanie wyłącznie magic linkiem (bez haseł). Chronione trasy w middleware. Row Level Security `user_id = auth.uid()` na każdej tabeli. Ciasteczko sesji `httpOnly` + `secure`.                                                                                           | `src/middleware.ts`, `src/pages/api/auth/`, `src/lib/supabase.ts`, `supabase/migrations/` (polityki `*_own`)                                                                 | `scripts/smoke.mjs`: logowanie, flagi ciasteczka, **izolacja drugiego użytkownika** (B dostaje 404 na dane A — ze strażnikiem pozytywnym), przekierowania anonima |
| **2. CRUD sensowny dla domeny**       | **Zrzut:** tworzenie i propozycja (`/`), odczyt (`/historia`), edycja tekstu, usunięcie z pozycjami. **Pozycje:** zapis planu („Biorę to”), odhaczanie i „Cofnij”, „Weź na dziś” z wczoraj. **Konto:** usunięcie wszystkich danych jednym przyciskiem.                     | `src/pages/api/` (`plan`, `dumps`, `items/[id]`, `items/take`, `account`), `src/lib/*-store.ts`                                                                              | smoke: zrzut → propozycja → plan → `/dzisiaj`, edycja i usuwanie w historii, odhaczenie, kontynuacja, usunięcie konta; `src/lib/*.test.ts`                        |
| **3. Logika biznesowa**               | Walidator propozycji AI (schemat → reguły → UI), limit 3 w kodzie, `source_text` musi wystąpić w zrzucie, twarde terminy, granica dnia 4:00 Europe/Warsaw, „Później” liczone przy odczycie, kontynuacja z blokadą w transakcji, tryb bez AI, limit 20 propozycji dziennie. | `src/lib/proposal.ts`, `src/lib/plan-service.ts`, `src/lib/day.ts`, `src/lib/today-plan.ts`, `src/lib/fragments.ts`, `supabase/migrations/20261204130000_take_for_today.sql` | `proposal.test.ts`, `plan-service.test.ts`, `day.test.ts` (zmiana czasu, sylwester), `today-plan.test.ts`; testy SQL w `supabase/tests/`                          |
| **4. Dokumenty kontekstowe**          | PRD, stack, infrastruktura, roadmapa, lekcje, decyzje, zasady dla agentów; każda zmiana z planem, przeglądami i archiwum.                                                                                                                                                  | —                                                                                                                                                                            | `context/foundation/` (`prd.md`, `tech-stack.md`, `infrastructure.md`, `roadmap.md`, `lessons.md`), `AGENTS.md`, `CLAUDE.md`, `context/archive/`                  |
| **5. Test z perspektywy użytkownika** | Smoke na zbudowanej aplikacji i prawdziwym (lokalnym) Supabase: pełne ścieżki użytkownika, jako dwóch i trzech różnych użytkowników.                                                                                                                                       | `scripts/smoke.mjs` (82 kroki)                                                                                                                                               | CI job `smoke` przy każdym PR; do tego 289 testów jednostkowych (Vitest) i 30 testów bazy (pgTAP)                                                                 |
| ⭐ **Publiczny URL** (opcjonalnie)    | Automatyczne wdrożenie po merge'u do `main`, tylko przy zielonym CI.                                                                                                                                                                                                       | `.github/workflows/ci.yml` (job `deploy`)                                                                                                                                    | https://trzy.lukasz-boltryk.workers.dev                                                                                                                           |

### Jak sprawdzić w 5 minut (na produkcji)

1. Wejdź na https://trzy.lukasz-boltryk.workers.dev, podaj e-mail, kliknij link z maila i „Tak, wchodzę”.
2. Na ekranie **Wpisz** zgódź się na przetwarzanie przez AI (pokazujemy, co jest wysyłane) i wklej np.: _„jutro do 12 wysłać raport, odpisać Michałowi, zadzwonić do mechanika, kupić prezent dla mamy, posprzątać biurko”_.
3. „Uporządkuj” → najwyżej 3 rzeczy na dziś z pierwszym krokiem, reszta w „Później” → „Biorę to”.
4. **Dzisiaj**: odhacz pozycję, „Cofnij”. **Historia**: popraw tekst zrzutu, usuń zrzut. **Zgoda**: wycofanie zgody, „Usuń wszystkie dane”.

> Logowanie wysyła prawdziwy e-mail. Supabase ogranicza liczbę maili na minutę — przy komunikacie o limicie poczekaj chwilę.

---

## Reguły biznesowe (egzekwowane w kodzie, nie w prompcie)

Pełna lista z uzasadnieniem: [`AGENTS.md`](AGENTS.md#reguły-których-nie-wolno-łamać).

1. **Najwyżej 3 pozycje w „Dzisiaj”** — walidator obcina propozycję; twarde terminy na dziś mają pierwszeństwo. Ten sam limit pilnuje funkcja SQL przy „Weź na dziś”.
2. **Brak winy** — żadnych liczników zaległości, czerwieni, streaków. Niezrobione wracają do „Później” po 4:00.
3. **AI proponuje, człowiek zatwierdza** — jedyne zapisy to akcje użytkownika.
4. **Odpowiedź modelu to dane niezaufane** — schemat, potem reguły; pozycja bez `source_text` w zrzucie jest odrzucana.
5. **Działa bez LLM** — przy błędzie modelu zrzut zostaje, a użytkownik wybiera do 3 fragmentów ręcznie.
6. **Prywatność** — treść zrzutów nie trafia do logów; do modelu idą tylko zrzut, data i godzina oraz tytuły z „Później”; usunięcie wszystkich danych jednym przyciskiem.
7. **Twardy termin na dziś nie znika** — jeśli nie ma go w planie, jest w sekcji „Z terminem na dziś”.

## Architektura

```mermaid
flowchart LR
  U[Przeglądarka<br/>Astro SSR + wyspy React] -->|HTML, POST/PATCH JSON| W[Cloudflare Worker<br/>Astro 7]
  W -->|RLS, sesja użytkownika| DB[(Supabase Postgres<br/>dumps · items · ai_runs · ai_consents)]
  W -->|zrzut + data/godzina + tytuły „Później”| AI[OpenRouter<br/>ZDR, JSON schema]
  AI -->|propozycja = dane niezaufane| V[Walidator<br/>src/lib/proposal.ts]
  V --> W
```

- **Warstwy:** strony i API w `src/pages/` (endpointy walidują wejście `zod`), logika w `src/lib/` (czyste funkcje + magazyny `*-store.ts`), komponenty w `src/components/` (shadcn w `ui/`).
- **AI za adapterem** `AIProvider` (`src/lib/ai/`): `OpenRouterProvider` na produkcji, `MockProvider` z nazwanymi scenariuszami w testach i CI — testy nigdy nie wołają prawdziwego modelu.
- **Model danych:** `items` z osobnym typem i koszykiem (`today` / `later`), `day_key` z granicą dnia 4:00, `planned_at` jako tożsamość planu dnia, `done_at` ustawiany triggerem. Zapis planu w jednej transakcji (`create_plan`), „Weź na dziś” w jednej transakcji z blokadą (`take_for_today`).
- **UI:** tokeny jasne i ciemne w `src/styles/global.css`, motyw według urządzenia z przełącznikiem, WCAG 2.2 AA (kontrast tekstu ≥ 7:1 zmierzony na wyrenderowanych stronach), wcięcia iPhone'a; `npm run lint:ui` blokuje literalne kolory w CI.

## Proces pracy z AI

Projekt powstał z agentem kodującym (Claude Code) według workflow kursu 10xDevs. Każda funkcja to **zmiana** z własnym folderem i śladem decyzji:

```
/10x-shape → /10x-prd → /10x-roadmap
  └─ dla każdego slice'a: /10x-new-plan → /10x-plan-review → /10x-implement (lub /10x-goal-implement)
                          → przegląd PR w porcjach → merge autora → /10x-impl-review → /10x-archive
```

- **Zasady dla agenta:** [`AGENTS.md`](AGENTS.md) (reguły, pułapki, konwencje) i [`CLAUDE.md`](CLAUDE.md) (tryb nauki: plan przed zmianą, małe kroki, pytania kontrolne).
- **Archiwum zmian:** [`context/archive/`](context/archive/) — 11 zamkniętych zmian, każda z `plan.md` (sekcja `## Progress` z SHA commitów), przeglądem planu i implementacji, follow-upami.
- **Lekcje z błędów:** [`context/foundation/lessons.md`](context/foundation/lessons.md) — 11 reguł z realnych wpadek (np. „test negatywny potrzebuje pozytywnego strażnika”, „migracja na produkcji przed merge'em”, „dowód blokady musi być czerwony z właściwego powodu”).
- **Weryfikacja zamiast zaufania:** każda faza z bramkami (lint, typy, testy, build) i **break-checkiem** — celowo psujemy kod i sprawdzamy, czy test się czerwieni; przeglądy implementacji znalazły m.in. błąd reguły 7, którego testy nie łapały.
- **Decyzje i backlog:** [`context/research/decisions.md`](context/research/decisions.md), [`context/research/backlog.md`](context/research/backlog.md).

## Testy i CI/CD

| Poziom      | Narzędzie                        | Co sprawdza                                                                                            | Uruchomienie                                         |
| ----------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Jednostkowe | Vitest (289)                     | walidator, granica dnia, widok dnia, serwisy API, motyw, `lint:ui`                                     | `npm test`                                           |
| Baza        | pgTAP (30)                       | trigger `done_at`, filtr statusu, `take_for_today` (limit 3, własność, błędy)                          | `npx supabase test db` (Docker)                      |
| Użytkownik  | `scripts/smoke.mjs` (82 kroki)   | logowanie, AI (mock), plan, historia, odhaczanie, kontynuacja, izolacja użytkowników, usunięcie danych | `npm run smoke`                                      |
| Statyczne   | ESLint, `astro check`, `lint:ui` | typy, styl, brak literalnych kolorów                                                                   | `npm run lint`, `npx astro check`, `npm run lint:ui` |

**CI** (`.github/workflows/ci.yml`) przy każdym PR: job `ci` (lint, `lint:ui`, `astro check`, testy, build) i job `smoke` (lokalny Supabase → pgTAP → build → smoke na `astro preview`). **CD:** job `deploy` do Cloudflare Workers tylko po merge'u do `main` i tylko gdy oba joby są zielone. Migracje bazy autor stosuje na produkcji **przed** merge'em kodu, który ich używa.

## Uruchomienie lokalne

Wymagania: Node 26 (`.nvmrc`), Docker (lokalny Supabase).

```bash
npm ci
npx supabase start                # Postgres, Auth i Mailpit lokalnie
cp .env.example .env              # SUPABASE_URL i SUPABASE_KEY z `npx supabase status`, AI_PROVIDER=mock
npm run dev                       # http://localhost:4321, maile z linkiem w Mailpit (adres w `npx supabase status`)
```

Testy: `npm test`, `npx supabase test db`, a smoke na buildzie produkcyjnym:

```bash
npm run build && npm run preview  # w drugim terminalu:
BASE_URL=http://localhost:4321 SMOKE_DB_URL="<DB_URL z supabase status>" npm run smoke
```

Bez `AI_PROVIDER=mock` aplikacja woła OpenRoutera (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`). Strona deweloperska ze wszystkimi stanami ekranu „Dzisiaj”: `/dev/dzisiaj-stany` (na produkcji 404).

## Struktura repozytorium

```
src/pages/          strony i API (api/)            src/lib/            logika, walidator, magazyny, AI
src/components/     wyspy React i komponenty UI   src/styles/         tokeny motywów
supabase/           migracje i testy pgTAP        scripts/            smoke i lint:ui
context/foundation/ PRD, stack, infra, roadmapa,  context/archive/    zamknięte zmiany (plany, przeglądy)
                    lekcje                        context/research/   decyzje, backlog, notatki
```

## Znane ograniczenia MVP

- **Gotowe 12 z 15 koniecznych wymagań** (`context/foundation/prd.md`). Brakuje: przenoszenia pozycji między listami przed zatwierdzeniem i jawnego potwierdzenia przeniesienia twardego terminu (FR-007, FR-008 — slice S-02) oraz **ekranu „Później”** z archiwizacją po 14 dniach (FR-013 — S-06). Do czasu S-06 pozycje w „Później” bez twardego terminu nie mają własnego widoku (widać je w karcie kontynuacji i w terminach).
- Granica dnia to stała 4:00 Europe/Warsaw (ustawiana przez użytkownika: następny slice w backlogu).
- Układ jest mobilny (wąska kolumna); wersja na komputer jest w backlogu.
- Brak testów e2e w przeglądarce (Playwright nie jest zainstalowany); ścieżki użytkownika pokrywa smoke przez HTTP na zbudowanej aplikacji.
- Smoke używa modelu testowego (`MockProvider`) i lokalnej poczty (Mailpit); prawdziwy model i SMTP są sprawdzane ręcznie na produkcji.
- Znane drobne ryzyka z przeglądów są opisane w `follow-ups/` archiwów (np. deduplikacja terminów o identycznym tytule i dacie — decyzja autora).
- Brak polityki prywatności (wymagana przed pierwszymi zewnętrznymi testerami); dostawca AI skonfigurowany bez retencji danych (ZDR).
