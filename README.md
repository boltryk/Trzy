# Trzy

**„Masz dziś trzy rzeczy. Reszta może poczekać.”**

Asystent dnia dla osób, którym trudno zacząć (często z ADHD). Wpisujesz wszystko, co masz w głowie, w jedno pole (ekran **Wpisz**); wpisany tekst zapisuje się jako **zrzut**, widoczny w Historii. AI proponuje plan dnia — najwyżej trzy rzeczy, każdą z pierwszym małym krokiem; resztę odkłada do „Później”. Twarde terminy na dziś spoza planu są pokazywane w osobnej sekcji „Z terminem na dziś”, żeby nie zniknęły. **Ty zatwierdzasz** — bez zatwierdzenia nic nie jest zapisane. Aplikacja nie diagnozuje i nie leczy.

- **Aplikacja:** https://trzy.lukasz-boltryk.workers.dev (logowanie linkiem z maila)
- **Projekt zaliczeniowy:** 10xDevs 4.0, blok **10xBuilder**
- **CI/CD:** [GitHub Actions — workflow `ci`](https://github.com/boltryk/Trzy/actions/workflows/ci.yml)
- **Stack:** Astro 7 (SSR) + React 19 + Tailwind 4 na Cloudflare Workers, Supabase (Postgres, RLS, magic link), OpenRouter (zero retencji danych wymuszane parametrami żądania)

---

## Dla oceniającego: 5 kryteriów 10xBuilder → gdzie to jest

| Kryterium                             | Co zrobione                                                                                                                                                                                                                                                                               | Kod                                                                                                                                                                                                                                                                             | Testy i dowody                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Kontrola dostępu**               | Logowanie wyłącznie magic linkiem (bez haseł). Chronione trasy w middleware. Row Level Security `user_id = auth.uid()` na każdej tabeli. Ciasteczko sesji `httpOnly` + `secure`.                                                                                                          | [`src/middleware.ts`](src/middleware.ts), [`src/pages/api/auth/`](src/pages/api/auth/), [`src/lib/supabase.ts`](src/lib/supabase.ts), [`supabase/migrations/`](supabase/migrations/) (polityki `*_own`)                                                                         | [`scripts/smoke.mjs`](scripts/smoke.mjs): logowanie, flagi ciasteczka, **izolacja drugiego użytkownika** (B dostaje 404 na dane A — ze strażnikiem pozytywnym), przekierowania anonima                                                                                                                                                            |
| **2. CRUD sensowny dla domeny**       | **Zrzut** (tekst wpisany na ekranie „Wpisz”): tworzenie i propozycja (`/`), odczyt (`/historia`), edycja tekstu, usunięcie z pozycjami. **Pozycje:** zapis planu („Biorę to”), odhaczanie i „Cofnij”, „Weź na dziś” z wczoraj. **Konto:** usunięcie wszystkich danych jednym przyciskiem. | [`src/pages/api/`](src/pages/api/) (`plan`, `dumps`, `items/[id]`, `items/take`, `account`), [`src/lib/`](src/lib/) (`*-store.ts`)                                                                                                                                              | smoke: zrzut → propozycja → plan → `/dzisiaj`, edycja i usuwanie w historii, odhaczenie, kontynuacja, usunięcie konta; `src/lib/*.test.ts`                                                                                                                                                                                                        |
| **3. Logika biznesowa**               | Walidator propozycji AI (schemat → reguły → UI), limit 3 w kodzie, `source_text` musi wystąpić w zrzucie, twarde terminy, granica dnia 4:00 Europe/Warsaw, „Później” liczone przy odczycie, kontynuacja z blokadą w transakcji, tryb bez AI, limit 20 propozycji dziennie.                | [`proposal.ts`](src/lib/proposal.ts), [`plan-service.ts`](src/lib/plan-service.ts), [`day.ts`](src/lib/day.ts), [`today-plan.ts`](src/lib/today-plan.ts), [`fragments.ts`](src/lib/fragments.ts), [`take_for_today.sql`](supabase/migrations/20261204130000_take_for_today.sql) | [`proposal.test.ts`](src/lib/proposal.test.ts), [`plan-service.test.ts`](src/lib/plan-service.test.ts), [`day.test.ts`](src/lib/day.test.ts) (zmiana czasu, sylwester), [`today-plan.test.ts`](src/lib/today-plan.test.ts); testy SQL w [`supabase/tests/`](supabase/tests/)                                                                      |
| **4. Dokumenty kontekstowe**          | PRD, stack, infrastruktura, roadmapa, lekcje, decyzje, zasady dla agentów; każda zmiana z planem, przeglądami i archiwum.                                                                                                                                                                 | —                                                                                                                                                                                                                                                                               | [`prd.md`](context/foundation/prd.md), [`tech-stack.md`](context/foundation/tech-stack.md), [`infrastructure.md`](context/foundation/infrastructure.md), [`roadmap.md`](context/foundation/roadmap.md), [`lessons.md`](context/foundation/lessons.md), [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md), [`context/archive/`](context/archive/) |
| **5. Test z perspektywy użytkownika** | Smoke na zbudowanej aplikacji i prawdziwym (lokalnym) Supabase: pełne ścieżki użytkownika, jako dwóch i trzech różnych użytkowników.                                                                                                                                                      | [`scripts/smoke.mjs`](scripts/smoke.mjs) (82 kroki)                                                                                                                                                                                                                             | [CI job `smoke`](https://github.com/boltryk/Trzy/actions/workflows/ci.yml) przy każdym PR; do tego 289 testów jednostkowych (Vitest) i 30 testów bazy (pgTAP)                                                                                                                                                                                     |
| ⭐ **Publiczny URL** (opcjonalnie)    | Automatyczne wdrożenie po merge'u do `main`, tylko przy zielonym CI.                                                                                                                                                                                                                      | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (job `deploy`)                                                                                                                                                                                                           | https://trzy.lukasz-boltryk.workers.dev                                                                                                                                                                                                                                                                                                           |

### Jak sprawdzić w 5 minut (na produkcji)

1. Wejdź na https://trzy.lukasz-boltryk.workers.dev, podaj e-mail, kliknij link z maila i „Tak, wchodzę”.
2. Na ekranie **Wpisz** zgódź się na przetwarzanie przez AI (pokazujemy, co jest wysyłane) i wklej **fikcyjne dane** (nie wpisuj prawdziwych spraw osobistych), np.: _„jutro do 12 wysłać raport, odpisać Michałowi, zadzwonić do mechanika, kupić prezent dla mamy, posprzątać biurko”_.
3. „Uporządkuj” → plan dnia: najwyżej 3 rzeczy z pierwszym krokiem, reszta w „Później” → „Biorę to”.
4. **Dzisiaj**: odhacz pozycję, „Cofnij”. **Historia**: popraw tekst zrzutu, usuń zrzut. **Zgoda**: wycofanie zgody, „Usuń wszystkie dane”.

> Logowanie wysyła prawdziwy e-mail. Supabase ogranicza liczbę maili na minutę — przy komunikacie o limicie poczekaj chwilę.

---

## Reguły biznesowe (egzekwowane w kodzie, nie w prompcie)

Pełna lista z uzasadnieniem: [`AGENTS.md`](AGENTS.md#reguły-których-nie-wolno-łamać).

1. **Najwyżej 3 pozycje w planie dnia („Dzisiaj”)** — walidator obcina propozycję; twarde terminy na dziś mają pierwszeństwo. Ten sam limit pilnuje funkcja SQL przy „Weź na dziś”. Dodatkowe twarde terminy (np. ze starszego planu) nie powiększają planu — są w osobnej sekcji „Z terminem na dziś” (reguła 7).
2. **Brak winy** — żadnych liczników zaległości, czerwieni, streaków. Niezrobione wracają do „Później” z początkiem nowego dnia (domyślnie 4:00).
3. **AI proponuje, człowiek zatwierdza** — jedyne zapisy to akcje użytkownika.
4. **Odpowiedź modelu to dane niezaufane** — schemat, potem reguły; pozycja bez `source_text` w zrzucie jest odrzucana.
5. **Działa bez LLM** — przy błędzie modelu zrzut zostaje, a użytkownik wybiera do 3 fragmentów ręcznie.
6. **Prywatność** — treść zrzutów nie trafia do logów; do modelu idą tylko zrzut, data i godzina oraz tytuły z „Później”, a do drugiego tylko kawałki, z których nie powstała sprawa; usunięcie wszystkich danych jednym przyciskiem.
7. **Twardy termin na dziś nie znika** — jeśli nie ma go w planie, jest w sekcji „Z terminem na dziś”.

## Architektura

```mermaid
flowchart LR
  U[Przeglądarka<br/>renderuje HTML, uruchamia wyspy React] -->|żądania stron, POST/PATCH JSON| W[Cloudflare Worker<br/>Astro 7 SSR + API]
  W -->|HTML + wyspy| U
  W -->|RLS, sesja użytkownika| DB[(Supabase Postgres<br/>dumps · items · ai_runs · ai_consents · user_settings)]
  W -->|zrzut + data/godzina + tytuły „Później”| AI["OpenRouter<br/>zdr, data_collection: deny, JSON schema"]
  W -->|tylko pominięte kawałki| J["OpenRouter: Jev<br/>sprawa czy nastrój?"]
  J -->|ocena = dane niezaufane| W
  AI -->|propozycja = dane niezaufane| V[Walidator<br/>src/lib/proposal.ts]
  V --> W
```

- **Warstwy:** strony i API w `src/pages/` (endpointy walidują wejście `zod`), logika w `src/lib/` (czyste funkcje + magazyny `*-store.ts`), komponenty w `src/components/` (shadcn w `ui/`).
- **AI za adapterem** `AIProvider` (`src/lib/ai/`): `OpenRouterProvider` na produkcji, `MockProvider` z nazwanymi scenariuszami w testach i CI — testy nigdy nie wołają prawdziwego modelu. Każde żądanie do OpenRoutera wymusza routing tylko do dostawców bez retencji: `provider: { zdr: true, data_collection: "deny" }` ([`openrouter-provider.ts`](src/lib/ai/openrouter-provider.ts), [`jev-judge.ts`](src/lib/ai/jev-judge.ts)). Drugi model (`ContextJudge`) ocenia tylko, czy pominięty kawałek tekstu to sprawa, czy nastrój; gdy nie odpowie w 2 s, propozycja działa bez niego.
- **Model danych:** `items` z osobnym typem i koszykiem (`today` / `later`), `day_key` z początkiem dnia użytkownika (domyślnie 4:00), plan dnia łączący sprawy z różnych zrzutów, `done_at` ustawiany triggerem. Zmiana planu w jednej transakcji z blokadą i sprawdzeniem, czy plan się nie zmienił (`change_plan`), „Weź na dziś” w jednej transakcji z blokadą (`take_for_today`).
- **UI:** tokeny jasne i ciemne w `src/styles/global.css`, motyw według urządzenia z przełącznikiem, wcięcia iPhone'a; `npm run lint:ui` blokuje literalne kolory w CI. Interfejs jest **projektowany zgodnie z WCAG 2.2 AA**, bez formalnego audytu dostępności. Zweryfikowane: kontrast tekstu (≥ 7:1, zmierzony na wyrenderowanych stronach w obu motywach), widoczny fokus, cele dotyku 44 px, fokus niezasłonięty przez przyklejone paski, „Przejdź do treści”, powiązanie błędów formularza z polem, statusy rozpoznawalne bez koloru.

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
| Jednostkowe | Vitest                           | walidator, granica dnia, widok dnia, serwisy API, motyw, `lint:ui`                                     | `npm test`                                           |
| Baza        | pgTAP                            | trigger `done_at`, filtr statusu, `change_plan` i `take_for_today` (limit 3, własność, błędy)          | `npx supabase test db` (Docker)                      |
| Użytkownik  | `scripts/smoke.mjs`              | logowanie, AI (mock), plan, historia, odhaczanie, kontynuacja, izolacja użytkowników, usunięcie danych | `npm run smoke`                                      |
| Klikanie    | Playwright (`e2e/`)              | odhaczanie, „Cofnij”, przenoszenie spraw, szkic, wylogowanie w Chromium                                | `npm run e2e`                                        |
| Statyczne   | ESLint, `astro check`, `lint:ui` | typy, styl, brak literalnych kolorów                                                                   | `npm run lint`, `npx astro check`, `npm run lint:ui` |

**CI** (`.github/workflows/ci.yml`) przy każdym PR: job `ci` (lint, `lint:ui`, `astro check`, testy, build) i job `smoke` (lokalny Supabase → pgTAP → build → smoke i testy klikania na `astro preview`). **CD:** job `deploy` do Cloudflare Workers tylko po merge'u do `main` i tylko gdy oba joby są zielone. Migracje bazy autor stosuje na produkcji **przed** merge'em kodu, który ich używa.

## Uruchomienie lokalne

Wymagania: Node 26 (`.nvmrc`), Docker (lokalny Supabase przez `npx supabase`), `psql` (klient PostgreSQL — potrzebny tylko do smoke).

```bash
npm ci
npx supabase start          # Postgres, Auth i Mailpit; adresy i klucze: npx supabase status
```

Zmienne środowiskowe — tak samo jak w CI (`.github/workflows/ci.yml`, krok „Configure secrets for build and preview”):

```bash
# .env (gitignorowany; wzór: .env.example)
SUPABASE_URL=<API_URL z npx supabase status>
SUPABASE_KEY=<ANON_KEY z npx supabase status>
AI_PROVIDER=mock            # model testowy; bez tego aplikacja woła OpenRoutera (OPENROUTER_API_KEY, OPENROUTER_MODEL)
```

Te same wartości wpisz do `.dev.vars` (gitignorowany), jeśli uruchamiasz aplikację w lokalnym runtime Workera. CI tworzy tylko `.env`.

```bash
npm run dev                 # http://localhost:4321; mail z linkiem logowania w Mailpit (http://127.0.0.1:54324)
```

Testy:

```bash
npm test                    # Vitest
npx supabase test db        # pgTAP (wymaga uruchomionego lokalnego Supabase)
```

Smoke na buildzie produkcyjnym, jak w CI (serwer musi mieć `AI_PROVIDER=mock`):

```bash
npm run build
npm run preview -- --port 4321 &
BASE_URL=http://localhost:4321 SMOKE_DB_URL="<DB_URL z npx supabase status>" npm run smoke
```

`SMOKE_DB_URL` i `psql` są potrzebne do kroku, który przesuwa plan testowego użytkownika o dzień („nowy dzień” bez furtki zegara w kodzie). Mailpit domyślnie pod `http://127.0.0.1:54324` (zmienna `MAILPIT_URL`). Strona deweloperska ze wszystkimi stanami ekranu „Dzisiaj”: `/dev/dzisiaj-stany` (na produkcji 404).

## Struktura repozytorium

```
src/pages/          strony i API (api/)            src/lib/            logika, walidator, magazyny, AI
src/components/     wyspy React i komponenty UI   src/styles/         tokeny motywów
supabase/           migracje i testy pgTAP        scripts/            smoke i lint:ui
context/foundation/ PRD, stack, infra, roadmapa,  context/archive/    zamknięte zmiany (plany, przeglądy)
                    lekcje                        context/research/   decyzje, backlog, notatki
```

## Znane ograniczenia MVP

- **Gotowe wszystkie 15 koniecznych wymagań** (`context/foundation/prd.md`). Kolejne funkcje są w `context/foundation/roadmap.md`.
- Początek dnia można ustawić (0:00–8:00), ale strefa czasowa jest jedna: Europe/Warsaw.
- Główny układ jest na telefon. Od 1024 px jest osobny układ na komputer: górny pasek i pole koloru, które pokazuje etap dnia; skróty klawiaturowe i przeciąganie są w planie.
- Testy klikania (Playwright) działają tylko w Chromium, w rozmiarze telefonu i komputera; Safari na iPhonie jest sprawdzane ręcznie.
- Smoke używa modelu testowego (`MockProvider`) i lokalnej poczty (Mailpit); prawdziwy model i SMTP są sprawdzane ręcznie na produkcji.
- Znane drobne ryzyka z przeglądów są opisane w `follow-ups/` archiwów (np. deduplikacja terminów o identycznym tytule i dacie — decyzja autora).
- Polityka prywatności jest na `/prywatnosc`, bez przeglądu prawnika. Do testów używaj fikcyjnych danych.
