# Trzy – zasady dla agentów kodujących

Trzy to asystent dnia: „Masz dziś trzy rzeczy. Reszta może poczekać.” Użytkownik wpisuje wszystko, co ma w głowie, AI proponuje podział, człowiek zatwierdza. Aplikacja jest projektowana z myślą o trudnościach wykonawczych (często związanych z ADHD). Nie diagnozuje i nie leczy.

Źródła prawdy: `context/foundation/prd.md` (wymagania FR-001–FR-022) i `context/foundation/tech-stack.md`. Mają pierwszeństwo przed notatkami w `context/research/` (decyzje: `context/research/decisions.md`).

## Reguły, których nie wolno łamać

1. **Maksymalnie 3 pozycje w „Dzisiaj”. Egzekwuje to kod, nie prompt.** Limit nie jest konfigurowalny. Walidator obcina propozycję do 3 pozycji, wybierając najpierw pozycje z `is_hard` z terminem na dziś (także minionym); o terminie na jutro decyduje model (zadanie przed terminem → „Dzisiaj”, zdarzenie jutro → „Później” z datą); wybrane pozycje są wyświetlane w kolejności zaproponowanej przez model; nadmiarowe pozycje trafiają do „Później”. To dotyczy propozycji modelu; plan poprawiony przez użytkownika sprawdza `validatePlan` (niżej).
2. **Brak winy.** Żadnych czerwonych znaczników, liczników zaległości, „X dni nieobecności”, streaków ani grywalizacji. Niezrobione pozycje wracają do „Później” po resecie dnia.
3. **AI proponuje, człowiek zatwierdza.** Nic nie jest zapisane ani wysłane bez potwierdzenia użytkownika.
4. **Odpowiedź modelu to dane niezaufane.** Walidacja schematu, potem reguły biznesowe, dopiero potem UI. Każda pozycja ma `source_text`, który musi występować w zrzucie użytkownika. Pozycja bez pokrycia w tekście jest odrzucana.
5. **Aplikacja działa bez LLM.** Przy błędzie, timeoucie lub niedostępności modelu tekst zrzutu zostaje zapisany do ponowienia, a użytkownik może ręcznie dodać do 3 pozycji na dziś (FR-009). Pełnego ręcznego układania list nie budujemy. Ręczne dodanie = wybór do 3 fragmentów tekstu zrzutu (`src/lib/fragments.ts`), zapis przez `/api/plan`; `source_text` pozycji ręcznej to ten sam fragment.
6. **Prywatność.** Treść zrzutów nigdy nie trafia do logów ani narzędzi do śledzenia błędów. Do modelu idą tylko zrzut, data i godzina dnia (Europe/Warsaw) oraz tytuły z „Później”, bez e-maila i identyfikatorów. Użytkownik może usunąć wszystkie swoje dane jednym przyciskiem.
7. **Pozycja z twardym terminem (`is_hard`) na dziś lub minionym nie spada do „Później” bez jawnego potwierdzenia.** Termin w przyszłości (np. zdarzenie jutro) może być w „Później”, zawsze z widoczną datą.

## Pułapki ze startera

- Logowanie tylko magic linkiem (FR-001, `src/pages/api/auth/`). Nie dodawaj logowania hasłem ani osobnej rejestracji — szkielet je miał, zostały usunięte (PR #8, #9).
- `wrangler.jsonc` ma włączone `observability`, więc każdy `console.*` w Workerze trafia do logów Cloudflare. Nigdy nie loguj treści zrzutu, propozycji ani odpowiedzi modelu (reguła 6).
- Zod importuj z `astro/zod`; `zod` nie jest bezpośrednią zależnością w `package.json`.
- Ciasteczko sesji ma `httpOnly` i (w buildzie produkcyjnym) `secure` (`cookieOptions` w `src/lib/supabase.ts`, krok w smoke). Nie czytaj sesji w przeglądarce i nie dodawaj `createBrowserClient` bez nowej decyzji.

## Komendy

Node 26 (`.nvmrc`). `npm run dev` (serwer na :4321), `npm run lint`, `npx astro check`, `npm run build`, `npm test` (testy jednostkowe, bez prawdziwego LLM), `npm run smoke` (logowanie, zrzut → propozycja → plan → `/dzisiaj` i izolacja drugiego użytkownika na działającym serwerze, `BASE_URL`; serwer musi mieć `AI_PROVIDER=mock`, a smoke wkleja `SAMPLE_DUMP`), `npm run e2e` (Playwright, klikanie w Chromium w rozmiarze telefonu i komputera; wymaga tego samego serwera co smoke). Lokalny Supabase: `npx supabase start` (Docker). Produkcja: wdraża job `deploy` w CI po merge’u do `main`; ręcznie `npx wrangler deploy`, logi `npx wrangler tail trzy`. Pozostałe skrypty: `package.json`.

## Struktura i konwencje

- Strony i API w `src/pages/` (`api/` dla endpointów), logika i serwisy w `src/lib/`, komponenty UI shadcn w `src/components/ui/`, ochrona tras w `src/middleware.ts` (`PROTECTED_ROUTES`: `/`, `/dzisiaj`, `/historia`, `/zgoda` i `/ustawienia`, dopasowanie całej ścieżki, żeby nie przechwycić `/auth/*` ani `/api/auth/*`).
- Endpointy API walidują wejście schematem zod (`astro/zod`).
- Sekrety czytaj przez `astro:env/server`; nowe zmienne deklaruj w `env.schema` w `astro.config.mjs`. Lokalnie `.env` i `.dev.vars` (gitignorowane, wzór: `.env.example`). Zmienne AI: `OPENROUTER_API_KEY` i `OPENROUTER_MODEL` (sekrety Workera na produkcji), `AI_PROVIDER=mock` tylko lokalnie i w CI — na produkcji nieustawione (domyślnie `openrouter`).
- Migracje w `supabase/migrations/YYYYMMDDHHmmss_opis.sql`; każda nowa tabela ma RLS `user_id = auth.uid()`. Pierwsza: `20261128181000_first_sorted_day.sql` (`dumps`, `items`, `ai_runs`, funkcja `create_plan` zapisująca zrzut z pozycjami w jednej transakcji). Na produkcyjnym Supabase migrację stosuje się przed merge’em kodu, który jej używa.
- Zgoda na AI: tabela `ai_consents`, wersja i treść w `src/lib/consent.ts`; każda zmiana dostawcy, modelu albo danych wysyłanych do modelu (reguła 6) wymaga podbicia `CONSENT_VERSION` i nowej treści. Wyjątek (decyzja autora 24.12.2026): samo ograniczenie danych, czyli mniej danych tego samego rodzaju, do tego samego dostawcy i modelu, gdy treść zgody dalej jest prawdziwa, nie wymaga nowej wersji.
- Polityka prywatności: `/prywatnosc` (publiczna, nie dopisuj do `PROTECTED_ROUTES`), kontakt w `src/lib/privacy-contact.ts`. Nowe dane użytkownika, nowa usługa zewnętrzna albo zmiana danych dla AI = poprawka tej strony i jej daty w tym samym PR.
- Usunięcie wszystkich danych: funkcja `delete_my_account()` (kaskada z `auth.users`), `DELETE /api/account`, sekcja „Usuń wszystkie dane” na `/zgoda`. Każda nowa tabela z danymi użytkownika musi mieć `user_id → auth.users on delete cascade`.
- Poprawianie propozycji (S-02): `src/lib/adjust-proposal.ts` (wspólne dla `DumpFlow` i serwera). `/api/plan` używa `validatePlan`, nie `validateProposal`: podziału i kolejności użytkownika nie zmienia, tylko odmawia (422 `too_many_today`, 409 `deadline_unconfirmed`). Potwierdzenie odłożenia terminu to `later_confirmed` w pozycji: przyjmowane tylko od użytkownika, usuwane z odpowiedzi modelu i przed zapisem. Gdy „Dzisiaj” wypełniają 3 takie terminy, kolejne idą do „Później” bez pytania.
- Początek dnia (B3): `dayKey(now, clock)` w `src/lib/day.ts` to jedyne miejsce liczenia dnia; `clock` (`{ dayStart, notBefore }`) jest wymagany. Zegar: tabela `user_settings` (`settings-store.ts`), brak wiersza = `DEFAULT_CLOCK` (4:00). Endpoint liczący dzień używa `withDayClock` (błąd odczytu = odmowa). Zakres 0:00–8:00 pilnują zod i `check` w bazie. `not_before` to dzień trwający w chwili zmiany: dzień nigdy się nie cofa ani nie wyprzedza kalendarza. Do modelu nie idzie godzina startu, tylko dopisek „noc: dzień jeszcze trwa” z datą kalendarzową.
- Odhaczanie pozycji: `PATCH /api/items/[id]` z `{ status: "active" | "done" }` (`src/lib/items.ts`, `items-store.ts`); przełącza tylko między `active` i `done` (filtr w `UPDATE`), `dismissed`/`archived` nietknięte. Stan cofania na `/dzisiaj`: `src/lib/today-undo.ts`. Zrobione pozycje planu zostają w „Dzisiaj” i liczą się do limitu 3.
- `items.done_at` ustawia trigger `items_set_done_at` (nie zapisuj go z aplikacji). Plan dnia = grupa `(day_key, dump_id)` z najnowszym `planned_at`; `latestPlan`/`planOrder` (`src/lib/today-plan.ts`) i funkcja SQL `take_for_today` to lustro — zmieniaj obie. „Później” liczone przy odczycie (`isLater`), bez crona.
- Sekcja „Później” na `/dzisiaj` (S-06): `laterFrom` w `src/lib/today-plan.ts`, zwinięta i bez liczby spraw. Każda aktywna sprawa jest w jednym miejscu strony; ta sama sprawa (tytuł i data) z innego zrzutu jest widoczna raz, w nowszej wersji (`withoutOlderCopies` w `src/lib/later.ts`, wspólne z `laterTitles`). Próg 14 dni i wyjątki dla terminów: `src/lib/later.ts` (`isFreshLater` i filtr bazy `freshLaterFilter` to lustro — zmieniaj oba); `laterTitles` używa tego samego filtra, żeby model nie dostał tytułu sprawy, której użytkownik już nie widzi.
- „Weź na dziś”: `POST /api/items/take` `{ itemIds }` (1–3) → RPC `take_for_today` (limit 3, własność, kandydaci z ostatniego planu sprzed dnia), karta `ContinueCard` na pustym `/dzisiaj`.
- Testy SQL: `npx supabase test db` (`supabase/tests/*.test.sql`, pgTAP, tylko z Dockerem/CI). Smoke potrzebuje `SMOKE_DB_URL` (`DB_URL` z `supabase status`) i `psql` do fixture „nowego dnia”.
- Usunięcie zrzutu usuwa jego pozycje (kaskada `items → dumps`); edycja zmienia tylko tekst i ustawia `updated_at` triggerem.
- Szkic zrzutu: `localStorage` pod kluczem `trzy:draft:v1:<user_id>` (`src/lib/draft.ts`), dane niezaufane; czyszczony po „Biorę to”, „Wyloguj” i „Wyczyść szkic”. „Wyloguj” w pasku najpierw pyta (`<dialog>` w `Topbar.astro`); szkic znika dopiero po potwierdzeniu.
- Szkielet stron (F-03): nowa strona aplikacji używa `src/layouts/AppPage.astro` (pasek, etykieta, nagłówek `#tresc`, szerokość), a strona logowania `src/layouts/AuthPage.astro`. Szerokość treści i odstępy brzegowe zmieniaj tylko tam; dolny pasek ma własną szerokość w `Topbar.astro` i musi iść w parze. Strona publiczna (bez użytkownika) dostaje samo logo zamiast paska.
- Układ na komputer (S-16, układ F) od 1024 px: klasy `lg:` i `DESKTOP_QUERY` (`src/lib/desktop.ts`) zmieniaj razem. Górny pasek to te same elementy `Topbar` co na telefonie. „Wpisz” (`/`) i „Dzisiaj” to dwie osobne strony, każda z jednym miejscem działania po prawej i polem koloru po lewej (`stage` w `AppPage`, treść pola w slocie `panel`). Kolor pola to etap dnia (`src/lib/stage.ts`, warianty `stage-*` w `global.css`): błękit plan i wpisywanie, lawenda propozycja, mięta dopiero, gdy zrobione są wszystkie sprawy z planu i „Z terminem na dziś”. Pozostałe strony nie mają pola. Pole przykleja się tylko w oknie, w którym się mieści (`tall:`). Główne przyciski na komputerze są wyższe (`DESKTOP_PILL`). Wygląd poniżej 1024 px ma zostać bez zmian.
- Drugie „Biorę to” tego samego dnia zastępuje cały plan, więc na telefonie i komputerze mówi o tym zdanie nad przyciskiem (`replacesPlan`). Gdy strona nie wiedziała o planie, wysyła `replaces_plan: false`, a serwer odmawia (409 `plan_exists`). Okna `<dialog>` z `DumpFlow` renderuj w `<body>` (portal).
- UI (zmiana `today-ui-contract`):
  - Tokeny Joyful (jasne i ciemne) w `src/styles/global.css`, źródło: `context/archive/2026-12-03-today-ui-contract/tokens-joyful.md`. Bez literalnych kolorów (hex, `rgb/hsl/oklch(`), klas palety Tailwinda (`text-blue-500`) i wartości arbitralnych (`w-[13px]`); pilnuje tego `npm run lint:ui` w CI.
  - Komponenty w `src/components/ui/`: sprawdź, zanim utworzysz nowy; brakujący dodaj przez `npx shadcn add <name>`. Przyciski to pigułki 44 px (domyślny `Button`, bez nadpisywania koloru i wysokości).
  - Kolor karty tylko ze stanu (zrobione: mint, termin: peach, pusto/kontynuacja: sky, AI: lavender) albo jako dekoracja; rose tylko jako dekoracja (falka, logo) i przy usuwaniu (reguła 2). Status rozpoznawalny bez koloru (ikona lub tekst). Przezroczystość nie na tekście ani na fokusie.
  - Font Inter z `@fontsource-variable/inter` (import w `Layout.astro`), bez Google Fonts.
  - Motyw: domyślnie według urządzenia; dwa przyciski w `Topbar` (Motyw jasny / Motyw ciemny) zapisują wybór w `localStorage` pod `trzy:theme` (`src/lib/theme.ts`, `src/lib/theme-toggle.ts`); skrypt inline w `<head>` `Layout.astro` przed arkuszami stylów (bez mignięcia).
  - Wszystko przyklejone do dołu ekranu (`fixed`/`sticky`) korzysta z utility wcięć iPhone’a z `global.css`: `bottom-safe-*`, `pb-safe-*`, `scroll-pb-safe-*`.
  - Kitchen-sink stanów: `/dev/dzisiaj-stany` (na produkcji 404); nowy stan widoku dopisz tam.

## Model danych i stack

Model `items` (type oddzielony od bucket, `day_key` z początkiem dnia użytkownika, domyślnie 4:00 Europe/Warsaw): `context/research/idea-brief.md`. Warstwa AI jest za adapterem `AIProvider` (`src/lib/ai/provider.ts`; `propose` zwraca `unknown`, czyli dane niezaufane do walidacji). `MockProvider` z nazwanymi scenariuszami jest w `src/lib/ai/mock-provider.ts`; `OpenRouterProvider` w `src/lib/ai/openrouter-provider.ts`, wybór przez `getProvider()` (`src/lib/ai/index.ts`). Testy nie wołają prawdziwego LLM, tylko `MockProvider`. Testy jednostkowe (Vitest) leżą obok kodu jako `*.test.ts`. Testy klikania (Playwright, `e2e/*.spec.ts`) sprawdzają to, czego smoke nie widzi, czyli działanie wysp React; treść stron, RLS i izolację użytkowników sprawdza smoke. Każdy test loguje własnego użytkownika (`signIn` w `e2e/helpers.ts`); przed kliknięciem w wyspę poczekaj na `islandsReady`. Bez `trace`, nagrań i zrzutów w CI: repo jest publiczne, a zapis zawiera ciasteczko sesji.

## Poza zakresem

Wszystko z sekcji NOT NOW w `context/research/backlog.md` (integracje, powiadomienia push, kalendarz, godzina wyjścia, moduł ekranu, sport). Nowy pomysł trafia najpierw na tę listę, a nie do MVP.

## Praca z repozytorium

- Zmiany przez gałąź i PR do `main`, jeden temat na PR. CI (`.github/workflows/ci.yml`): lint, `astro check`, testy jednostkowe, build oraz smoke i testy klikania na lokalnym Supabase — musi być zielone. Pre-commit (husky + lint-staged) uruchamia `eslint --fix` i `prettier`.
- Commity po polsku, w trybie rozkazującym, bez prefiksów typu `feat:` (np. „Popraw cel wdrożenia na Cloudflare Workers”).
- Otwarty PR: podepnij go do wątku i obserwuj (`watch_pull_request`), bez odpytywania w pętli. Gdy test padnie, przeczytaj logi i napraw przyczynę na gałęzi PR-a: nie osłabiaj ani nie pomijaj testów, nie puszczaj ich ponownie aż do skutku, a po drugiej nieudanej naprawie tego samego błędu zatrzymaj się i opisz go autorowi. Gdy wszystko zielone, napisz raz: co zmienia PR i co sprawdzić. Scala wyłącznie autor.
- Po scaleniu poczekaj na CI `main` (job `deploy`), sprawdź, czy produkcja odpowiada, i podaj wynik jednym zdaniem. Gdy wdrożenie padnie, od razu powiedz, czy działa stara wersja, i zaproponuj naprawę w nowym PR-ze.
- Sekretów (klucze OpenRouter, Supabase `service_role`) nie wolno commitować. Mają być w ustawieniach Cloudflare i w `.env` poza repozytorium.
- Materiały kursu (`.claude/skills/`, `.claude/prompts/`, `CLAUDE.local.md`) nigdy nie trafiają do repozytorium (decyzja D14); są w `.gitignore`.
