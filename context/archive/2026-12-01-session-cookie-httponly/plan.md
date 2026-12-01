# Ciasteczko sesji z httpOnly — plan implementacji

## Overview

Ciasteczko sesji Supabase dostaje `httpOnly: true` (zawsze) i `secure` (w buildzie produkcyjnym), żeby wstrzyknięty skrypt (XSS) nie mógł odczytać sesji, a ciasteczko nie leciało po zwykłym http. Zmiana pochodzi z przeglądu PR S-03 (backlog, decyzja autora 30.11: osobny mały PR po S-03).

## Current State Analysis

- `src/lib/supabase.ts:9` tworzy klienta `createServerClient` bez `cookieOptions`, więc obowiązują domyślne opcje `@supabase/ssr` 0.12.7: `path: "/"`, `sameSite: "lax"`, `httpOnly: false`, `maxAge` 400 dni, bez `Secure` (`node_modules/@supabase/ssr/dist/main/utils/constants.js:4`).
- Biblioteka scala nasze `cookieOptions` z domyślnymi przy każdym zapisie i usunięciu ciasteczka (`node_modules/@supabase/ssr/dist/main/cookies.js:223`, `:228`), więc wystarczy podać zmieniane pola.
- `createClient` jest wołany w 9 miejscach (middleware, `api-request.ts`, strony, endpointy logowania i wylogowania); wszystkie przechodzą przez tę jedną funkcję, więc zmiana w jednym miejscu obejmuje logowanie, odświeżanie tokenu i wylogowanie.
- W przeglądarce nic nie czyta ciasteczka sesji: brak `createBrowserClient` i `document.cookie` w `src/`.
- Smoke w CI działa na buildzie produkcyjnym przez http (`npm run preview`, `http://localhost:4321`, `.github/workflows/ci.yml:53`), ma własny słoik ciasteczek (`scripts/smoke.mjs:23`) i ignoruje atrybuty, więc `Secure` mu nie przeszkadza.

## Desired End State

Każdy nagłówek `Set-Cookie` z ciasteczkiem sesji (`sb-*-auth-token`, także dzielonym na części `.0`, `.1`) ma `HttpOnly`, a w buildzie produkcyjnym także `Secure`; `SameSite=Lax` bez zmian. Smoke w CI dowodzi tego po zalogowaniu, z pozytywnym strażnikiem. Na produkcji logowanie magic linkiem i wylogowanie działają jak dotąd, a DevTools pokazuje flagi.

### Key Discoveries:

- Opcje ciasteczek scalane są z domyślnymi: `node_modules/@supabase/ssr/dist/main/cookies.js:223`.
- Jedno miejsce konfiguracji dla wszystkich 9 wywołań: `src/lib/supabase.ts:9`.
- Smoke już parsuje `getSetCookie()`: `scripts/smoke.mjs:23`; krok logowania: `scripts/smoke.mjs:273` („confirm button signs in”).
- Lekcja nr 7 (`context/foundation/lessons.md`): asercja negatywna/warunkowa potrzebuje pozytywnego strażnika w tym samym przebiegu.

## What We're NOT Doing

- Bez zmiany `sameSite` (zostaje `lax`: wejście z maila lub zakładki musi widzieć sesję; decyzja autora).
- Bez wymuszania ponownego logowania; istniejące ciasteczka dostaną nowe flagi przy najbliższym zapisie przez Supabase (logowanie albo odnowienie tokenu, ok. godzina; decyzja autora).
- Bez zmiany sygnatury `createClient` i 9 wywołań (`secure` zależy od buildu, nie od protokołu żądania; decyzja autora).
- Bez zmiany nazwy ciasteczka, `maxAge` ani ścieżki.
- Bez testu jednostkowego na wywołanie `createServerClient` (dowodem jest smoke na prawdziwym nagłówku).

## Implementation Approach

Jedna zmiana konfiguracji w `src/lib/supabase.ts` i jeden krok w smoke, który czyta nagłówki odpowiedzi logowania. Faza 2 to wdrożenie i ręczny test na produkcji (lekcja nr 4: prawdziwe zapytanie, nie zielony build).

## Critical Implementation Details

- **Timing & lifecycle**: krok smoke musi sprawdzać nagłówki odpowiedzi „confirm button signs in” (`POST /api/auth/confirm`), bo tylko tam na pewno zapisuje się ciasteczko sesji; późniejsze żądania mogą nie mieć `Set-Cookie` wcale. Krok stoi bezpośrednio po logowaniu użytkownika A.
- **Debug & observability**: przy porażce krok ma pokazać nazwę ciasteczka i brakujące flagi (bez wartości ciasteczka: to sekret sesji, reguła 6).

## Phase 1: Flagi ciasteczka i krok smoke

### Overview

Ustawić `httpOnly` i `secure` w jednym miejscu i dowieść ich w CI.

### Changes Required:

#### 1. Konfiguracja klienta Supabase

**File**: `src/lib/supabase.ts`

**Intent**: Przekazać `cookieOptions` do `createServerClient`, żeby ciasteczko sesji było niedostępne dla skryptów i w produkcji wysyłane tylko po https. Krótki komentarz po polsku z uzasadnieniem (XSS, przegląd PR S-03).

**Contract**: `createServerClient(url, key, { cookies, cookieOptions: { httpOnly: true, secure: import.meta.env.PROD } })`. Pozostałe opcje (`sameSite`, `path`, `maxAge`) z domyślnych biblioteki. Sygnatura `createClient(requestHeaders, cookies)` bez zmian.

#### 2. Krok w smoke ze strażnikiem

**File**: `scripts/smoke.mjs`

**Intent**: Zapamiętać surowe nagłówki `Set-Cookie` ostatniej odpowiedzi i dodać krok „session cookie is HttpOnly and Secure” zaraz po „confirm button signs in” użytkownika A. Strażnik: co najmniej jedno ciasteczko `sb-*-auth-token*` jest w odpowiedzi logowania; dopiero potem każde z nich musi mieć `HttpOnly` i `Secure`.

**Contract**: krok w tablicy `steps` w formacie `[nazwa, () => {status, location}, { status: 200 }]`; przy porażce `location` niesie powód (`no session cookie` albo nazwa ciasteczka i brakujące flagi), nigdy wartość ciasteczka. Smoke działa na buildzie produkcyjnym (`npm run preview`), więc `Secure` jest oczekiwane.

#### 3. Dokumentacja

**File**: `AGENTS.md`, `context/research/backlog.md`

**Intent**: W `AGENTS.md` (Pułapki ze startera) jedna linia: ciasteczko sesji ma `httpOnly` i `secure` w produkcji w `src/lib/supabase.ts`; sesji nie czytamy w przeglądarce. W backlogu wpis o ciasteczku oznaczyć jako rozwiązany (wzór: wpis o 409 zgody).

**Contract**: sekcja „Pułapki ze startera” w `AGENTS.md`; wpis „Ciasteczko sesji z `httpOnly: true`” w NOT NOW w backlogu.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`
- W PR job `smoke` jest zielony, w tym nowy krok „session cookie is HttpOnly and Secure”
- W PR job `ci` jest zielony

#### Manual Verification:

- Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6)

**Implementation Note**: Po zielonym CI zatrzymaj się na przegląd w porcjach; merge robi autor.

---

## Phase 2: Produkcja

### Overview

Wdrożenie przez merge (job `deploy`) i sprawdzenie prawdziwym logowaniem (lekcja nr 4).

### Changes Required:

Brak zmian w kodzie; tylko odhaczenie Progress po teście autora.

### Success Criteria:

#### Manual Verification:

- Autor na telefonie: logowanie magic linkiem i wylogowanie działają po wdrożeniu
- Autor w DevTools na komputerze (Application → Cookies): ciasteczko `sb-*-auth-token` ma zaznaczone HttpOnly i Secure, SameSite = Lax
- `wrangler tail trzy` w czasie testu nie pokazuje wartości ciasteczek ani treści zrzutów

---

## Testing Strategy

### Integration Tests:

- Smoke: po `POST /api/auth/confirm` strażnik (ciasteczko sesji jest) → flagi `HttpOnly` i `Secure` na każdym ciasteczku sesji. Pozostałe 45 kroków bez zmian dowodzą, że sesja dalej działa w żądaniach.

### Manual Testing Steps:

1. Produkcja, telefon: zaloguj się magic linkiem, otwórz `/dzisiaj`, wyloguj się.
2. Komputer, Chrome: zaloguj się, DevTools → Application → Cookies → `trzy.lukasz-boltryk.workers.dev`: kolumny HttpOnly i Secure zaznaczone przy `sb-*-auth-token`.
3. W konsoli DevTools `document.cookie` nie zawiera `sb-`.

## Migration Notes

Brak migracji bazy. Istniejące sesje dostaną nowe flagi przy najbliższym zapisie ciasteczka przez Supabase (logowanie lub odnowienie tokenu, ok. godzina).

## References

- Backlog: `context/research/backlog.md`, wpis „Ciasteczko sesji z `httpOnly: true`”
- Konfiguracja: `src/lib/supabase.ts:9`
- Domyślne opcje: `node_modules/@supabase/ssr/dist/main/utils/constants.js:4`
- Smoke: `scripts/smoke.mjs:23`, `:273`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Flagi ciasteczka i krok smoke

#### Automated

- [x] 1.1 Testy przechodzą: `npm test` — e076c35
- [x] 1.2 Linting przechodzi: `npm run lint` — e076c35
- [x] 1.3 Sprawdzanie typów przechodzi: `npx astro check` — e076c35
- [x] 1.4 Build przechodzi: `npm run build` — e076c35
- [x] 1.5 W PR job `smoke` jest zielony, w tym nowy krok „session cookie is HttpOnly and Secure” — 6e26269
- [x] 1.6 W PR job `ci` jest zielony — 6e26269

#### Manual

- [x] 1.7 Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6) — 3 porcje 1.12, bez poprawek

### Phase 2: Produkcja

#### Manual

- [x] 2.1 Autor na telefonie: logowanie magic linkiem i wylogowanie działają po wdrożeniu — test autora 1.12
- [x] 2.2 Autor w DevTools na komputerze (Application → Cookies): ciasteczko `sb-*-auth-token` ma zaznaczone HttpOnly i Secure, SameSite = Lax — test autora 1.12
- [x] 2.3 `wrangler tail trzy` w czasie testu nie pokazuje wartości ciasteczek ani treści zrzutów — test autora 1.12
