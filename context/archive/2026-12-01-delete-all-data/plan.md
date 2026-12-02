# Usunięcie wszystkich danych — plan implementacji

## Overview

S-08 z roadmapy M-1 (FR-014): użytkownik jednym przyciskiem, z jednym potwierdzeniem, usuwa wszystkie swoje dane razem z kontem. Funkcja SQL `delete_my_account()` usuwa wiersz z `auth.users`, a istniejące kaskady czyszczą `dumps`, `items`, `ai_runs` i `ai_consents`. Przeglądarka czyści szkice (`clearAllDrafts`), a użytkownik ląduje na logowaniu z komunikatem „Twoje dane zostały usunięte.” (reguła 6: „Użytkownik może usunąć wszystkie swoje dane jednym przyciskiem”).

## Current State Analysis

- Cztery tabele z danymi użytkownika, każda z `user_id → auth.users ON DELETE CASCADE`: `dumps` (`supabase/migrations/20261128181000_first_sorted_day.sql:8`), `items` (`:18`, plus kaskada `(dump_id, user_id) → dumps` w `:33`), `ai_runs` (`:41`), `ai_consents` (`20261129200000_ai_consents.sql:5`). Innych tabel z danymi użytkownika ani storage nie ma.
- RLS pozwala właścicielowi usuwać `dumps`, `items` i `ai_consents`, ale `ai_runs` ma tylko select i insert (`first_sorted_day.sql:77-83`, celowo, by nie obejść limitu 20/dzień). Komentarz przewiduje dla S-08 „kaskadę z `auth.users` albo osobną funkcję”.
- Konta (`auth.users`) nie da się usunąć kluczem anon, a `service_role` jest w kodzie zakazany (`src/lib/consent-store.ts:7`, `dumps-store.ts:7`, `plan-store.ts:6`). Jedyna dotychczasowa funkcja (`create_plan`) jest `security invoker` z `search_path = ''` i `grant execute ... to authenticated` (`first_sorted_day.sql:88-132`).
- Wzorce do ponownego użycia: endpointy `DELETE` przez `handleJson` (`src/lib/api-request.ts:24-50`, np. `src/pages/api/consent.ts:24-32`); serwis + adapter + testy z fałszywym magazynem (`src/lib/consent.ts:63-71`, `consent-store.ts:33`, `consent.test.ts:14`); potwierdzenie „Usuń zrzut” → „Tak, usuń / Zostaw” (`src/components/history/DumpHistory.tsx:153-183`); `clearAllDrafts` (`src/lib/draft.ts:140`, komentarz już wskazuje S-08); `SIGNOUT_EVENT` i formularz wylogowania (`src/components/Topbar.astro:19-38`); strona prywatności `/zgoda` (`src/pages/zgoda.astro`).
- `supabase.auth.signOut()` po usunięciu użytkownika ignoruje 401/403/404 z serwera i i tak czyści sesję lokalnie, czyli ciasteczka przez `setAll` (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:3439-3455`).
- Treść zgody v1 cytuje nazwę linku „Co wysyłamy do AI” (`src/lib/consent-text.ts:23`), więc nazwa linku i strony zostaje (zmiana wymusiłaby nową wersję zgody).

## Desired End State

Na `/zgoda` jest sekcja „Usuń wszystkie dane” (kotwica `#usun`), a pod listą na `/historia` mały link do niej. Przycisk „Usuń wszystkie dane” pokazuje jedno potwierdzenie; po „Tak, usuń wszystko” znikają konto, zrzuty, plany, licznik wywołań AI, zgoda i szkice w tej przeglądarce, a użytkownik widzi logowanie z komunikatem. Ponowne logowanie tym samym e-mailem zakłada puste konto. Smoke w CI dowodzi tego na osobnym użytkowniku C, ze strażnikami.

### Key Discoveries:

- Kaskada z `auth.users` obejmuje wszystkie 4 tabele: jedna operacja zamiast czterech, w jednej transakcji.
- `security definer` jest jedynym sposobem usunięcia `auth.users` bez `service_role`; musi brać id wyłącznie z `auth.uid()` i mieć `search_path = ''`.
- Lekcja nr 7: każda asercja „nic nie zostało” potrzebuje pozytywnego strażnika „było” w tym samym przebiegu; operacje destrukcyjne na końcu.
- Lekcja nr 1: usuwanie tylko przez `DELETE` po kliknięciu człowieka, nigdy przy otwarciu adresu.

## What We're NOT Doing

- Bez zmiany nazwy linku „Co wysyłamy do AI” ani treści zgody (bez podbicia `CONSENT_VERSION`).
- Bez `service_role` i bez `auth.admin.deleteUser` w aplikacji.
- Bez wieloetapowego potwierdzenia (wpisywanie słowa, mail z potwierdzeniem) — FR-014: jedno potwierdzenie.
- Bez czyszczenia szkiców w innych przeglądarkach i urządzeniach (szkic jest kluczowany id usuniętego konta, nowe konto go nie zobaczy).
- Bez osobnej strony pożegnania i bez nowego linku w pasku.
- Bez ochrony przed resetem limitu 20/dzień przez usunięcie konta (koszt: utrata wszystkich danych; akceptowane).

## Implementation Approach

Najpierw baza: migracja z funkcją i próba na lokalnym PostgreSQL 16 z atrapą `auth.users` i `auth.uid()` (jak w S-01), potem cienka warstwa serwis/adapter/endpoint z testami jednostkowymi. Ekran i smoke w fazie 2. Migracja na produkcyjnym Supabase przed merge'em kodu, który jej używa (`AGENTS.md`).

## Critical Implementation Details

- **State sequencing**: serwis `deleteAllData` najpierw woła `delete_my_account()`, a dopiero po sukcesie `signOut()`; odwrotna kolejność zabrałaby sesję potrzebną funkcji. Wynik `signOut()` nie decyduje o odpowiedzi (biblioteka i tak czyści sesję lokalnie). Przy błędzie funkcji: 500 i nic nie jest usuwane (transakcja), sesja zostaje.
- **Timing & lifecycle**: przeglądarka czyści szkice (`clearAllDrafts`) dopiero po odpowiedzi 200, a przed przejściem na `/auth/signin?deleted=1`; przy błędzie szkice zostają.

## Phase 1: Baza i API

### Overview

Funkcja SQL usuwająca konto z kaskadą, sprawdzona lokalnie, i endpoint `DELETE /api/account`.

### Changes Required:

#### 1. Migracja z funkcją

**File**: `supabase/migrations/20261201210000_delete_my_account.sql`

**Intent**: Funkcja, którą zalogowany użytkownik usuwa wyłącznie własne konto; kaskady czyszczą resztę. Komentarz po polsku: dlaczego `security definer` (RLS nie pozwala usunąć `auth.users` ani `ai_runs`) i dlaczego to bezpieczne.

**Contract**: `public.delete_my_account() returns void`, `language plpgsql`, `security definer`, `set search_path = ''`; odmowa (`42501`) gdy `auth.uid()` jest null; `delete from auth.users where id = auth.uid()`; bez parametrów. `revoke all ... from public, anon`, `grant execute ... to authenticated`.

#### 2. Adapter, serwis i testy

**File**: `src/lib/account-store.ts`, `src/lib/account.ts`, `src/lib/account.test.ts`

**Intent**: Adapter woła RPC `delete_my_account` kluczem użytkownika (nigdy `service_role`) i `auth.signOut()` tym samym klientem; serwis zamienia wynik na `ServiceResult` w stylu `withdrawConsent` (błąd magazynu → `logStoreError` z samym kodem → 500). Kolejność należy do serwisu (przegląd planu F1): najpierw `deleteAccount`, a `signOut` tylko po sukcesie; błąd `signOut` nie zmienia odpowiedzi 200. Testy na fałszywym magazynie: sukces z kolejnością wywołań `deleteAccount` → `signOut`; błąd usuwania → 500 i brak `signOut`; błąd `signOut` → nadal 200; brak logowania treści.

**Contract**: interfejs `AccountStore { deleteAccount(): Promise<void>; signOut(): Promise<void> }` (`deleteAccount` rzuca `StoreError`); `deleteAllData(store): Promise<ServiceResult>` zwraca `{ status: 200, body: { deleted: true } }` albo 500 z komunikatem po polsku.

#### 3. Endpoint

**File**: `src/pages/api/account.ts`

**Intent**: `DELETE` przez `handleJson` (401 bez sesji, 415 bez JSON, ciało `{}`), potem `deleteAllData(accountStore(db))`; wylogowanie (czyszczenie ciasteczek sesji) robi serwis po udanym usunięciu.

**Contract**: `DELETE /api/account`, ciało `{}`; 200 `{ deleted: true }` z nagłówkami kasującymi ciasteczka sesji; 401/415/500 jak w innych endpointach.

### Success Criteria:

#### Automated Verification:

- Migracja na lokalnym PostgreSQL 16 z atrapą `auth.users`: A usuwa siebie i znikają jego wiersze we wszystkich 4 tabelach, dane B zostają (strażnik: przed usunięciem A ma wiersze w każdej tabeli), anon nie może wywołać funkcji
- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

**Implementation Note**: Faza bez ekranu; ręczna weryfikacja w fazie 2 i 3.

---

## Phase 2: Ekran i smoke

### Overview

Sekcja na `/zgoda`, link z `/historia`, komunikat na logowaniu i dowód w smoke.

### Changes Required:

#### 1. Sekcja „Usuń wszystkie dane”

**File**: `src/components/consent/DeleteAllData.tsx` (nowy), `src/pages/zgoda.astro`

**Intent**: Wyspa React pod stanem zgody, w sekcji z `id="usun"`: krótki opis, co zniknie (zrzuty, plany, zgoda, konto i szkice w tej przeglądarce), przycisk „Usuń wszystkie dane”, po kliknięciu jedno pytanie „Usunąć wszystkie dane i konto? Tego nie da się cofnąć.” z „Tak, usuń wszystko” i „Zostaw” (wzorzec `DumpHistory`). Po 200: `clearAllDrafts`, przejście na `/auth/signin?deleted=1`. Przy błędzie spokojny komunikat w `role="status"`, bez czerwieni (reguła 2).

**Contract**: `DELETE /api/account` z ciałem `{}`; stany `view | confirm | busy`; napisy zgodne z lekcją „Nazywaj element jego akcją”.

#### 2. Link z historii i komunikat na logowaniu

**File**: `src/pages/historia.astro`, `src/pages/auth/signin.astro`

**Intent**: Pod listą zrzutów mały link „Usuń wszystkie dane” → `/zgoda#usun`. Na stronie logowania przy `?deleted=1` jeden stały napis „Twoje dane zostały usunięte.” (tekst z kodu, nie z adresu).

**Contract**: parametr `deleted=1` wyłącznie przełącza stały napis; żadnej treści z adresu na ekranie.

#### 3. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Osobny użytkownik C (własny słoik ciasteczek), przed końcowymi krokami A: C loguje się, zapisuje ręczny plan i wyraża zgodę → strażniki (historia C ma 1 kartę, zgoda „Zgoda wyrażona”) → `DELETE /api/account` = 200 → `/dzisiaj` przekierowuje na logowanie → C loguje się nowym linkiem → historia 0 kart i „Nie wyrażono zgody” → dane A nadal są (historia A ma swoje karty). Do tego anonimowy `DELETE /api/account` = 401.

**Contract**: kroki w tablicy `steps` w dotychczasowym formacie; kolejność zgodna z lekcją nr 7.

#### 4. Dokumentacja

**File**: `AGENTS.md`

**Intent**: Jedna linia w „Struktura i konwencje”: usunięcie wszystkich danych przez `delete_my_account()` (kaskada z `auth.users`); każda nowa tabela z danymi użytkownika musi mieć `user_id → auth.users on delete cascade`.

**Contract**: sekcja „Struktura i konwencje”.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`
- W PR job `smoke` jest zielony, w tym kroki użytkownika C i anonimowy 401
- W PR job `ci` jest zielony

#### Manual Verification:

- Autor ogląda zrzuty ekranu: sekcja „Usuń wszystkie dane”, stan potwierdzenia, komunikat na logowaniu; brzmienie i brak czerwieni
- Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6)

**Implementation Note**: Po zielonym CI i przeglądzie zatrzymaj się; merge dopiero po fazie 3, krok 3.1.

---

## Phase 3: Produkcja

### Overview

Migracja na produkcyjnym Supabase przed merge'em, wdrożenie i test na prawdziwym koncie (lekcja nr 4).

### Changes Required:

Brak zmian w kodzie. Autor stosuje migrację w SQL Editor produkcyjnego Supabase i sprawdza, czy właściciel funkcji (`postgres`) może usuwać z `auth.users` (przegląd planu F2; lokalny Supabase w CI tego nie dowodzi dla wersji hosted), potem merge.

### Success Criteria:

#### Manual Verification:

- Migracja `delete_my_account` zastosowana na produkcyjnym Supabase przed merge'em, a `select has_table_privilege('postgres', 'auth.users', 'DELETE');` w SQL Editor zwraca `true`
- Autor na telefonie: testowe konto (inny e-mail) z jednym zrzutem i zgodą → „Usuń wszystkie dane” → logowanie z komunikatem → ponowne logowanie tym e-mailem pokazuje pustą historię i brak zgody
- Konto autora po teście nietknięte (strażnik: historia autora dalej ma zrzuty)
- `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów ani identyfikatorów

---

## Testing Strategy

### Unit Tests:

- `deleteAllData`: sukces → 200 `{ deleted: true }` i kolejność `deleteAccount` → `signOut`; błąd usuwania → 500, log bez treści i brak `signOut`; błąd `signOut` → nadal 200.

### Integration Tests:

- Lokalny PostgreSQL: funkcja usuwa tylko wiersze wołającego, we wszystkich 4 tabelach; anon bez dostępu.
- Smoke: użytkownik C od zalogowania do pustego konta, ze strażnikami; dane A zostają; anonimowy 401.

### Manual Testing Steps:

1. Telefon, testowy e-mail: zrzut → „Biorę to” → zgoda.
2. „Co wysyłamy do AI” → „Usuń wszystkie dane” → „Tak, usuń wszystko” → logowanie z komunikatem.
3. Zaloguj się ponownie tym e-mailem: pusta historia, karta zgody przy „Uporządkuj”.
4. Własne konto: historia bez zmian.

## Migration Notes

Nowa migracja tylko dodaje funkcję; nic nie zmienia w istniejących tabelach. Stosowana na produkcji przed merge'em. Wycofanie: `drop function public.delete_my_account();` (usuniętych kont nie da się przywrócić).

## References

- Roadmapa: `context/foundation/roadmap.md`, S-08
- PRD: `context/foundation/prd.md`, FR-014
- Wzorce: `src/pages/api/consent.ts:24-32`, `src/lib/consent.ts:63-71`, `src/components/history/DumpHistory.tsx:153-183`, `src/lib/draft.ts:140`
- Próba migracji na lokalnym PG: `context/archive/2026-11-28-first-sorted-day/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baza i API

#### Automated

- [x] 1.1 Migracja na lokalnym PostgreSQL 16 z atrapą `auth.users`: A usuwa siebie i znikają jego wiersze we wszystkich 4 tabelach, dane B zostają (strażnik: przed usunięciem A ma wiersze w każdej tabeli), anon nie może wywołać funkcji — 4e54dd9
- [x] 1.2 Testy przechodzą: `npm test` — 4e54dd9
- [x] 1.3 Linting przechodzi: `npm run lint` — 4e54dd9
- [x] 1.4 Sprawdzanie typów przechodzi: `npx astro check` — 4e54dd9
- [x] 1.5 Build przechodzi: `npm run build` — 4e54dd9

### Phase 2: Ekran i smoke

#### Automated

- [x] 2.1 Testy przechodzą: `npm test` — 3628968
- [x] 2.2 Linting przechodzi: `npm run lint` — 3628968
- [x] 2.3 Sprawdzanie typów przechodzi: `npx astro check` — 3628968
- [x] 2.4 Build przechodzi: `npm run build` — 3628968
- [x] 2.5 W PR job `smoke` jest zielony, w tym kroki użytkownika C i anonimowy 401 — ab6f1f4
- [x] 2.6 W PR job `ci` jest zielony — ab6f1f4

#### Manual

- [x] 2.7 Autor ogląda zrzuty ekranu: sekcja „Usuń wszystkie dane”, stan potwierdzenia, komunikat na logowaniu; brzmienie i brak czerwieni — zrzuty 1.12 i ekran na produkcji 2.12
- [x] 2.8 Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6) — po fakcie 2.12 (merge przed przeglądem), 3 porcje, bez poprawek

### Phase 3: Produkcja

#### Manual

- [x] 3.1 Migracja `delete_my_account` zastosowana na produkcyjnym Supabase przed merge'em, a `select has_table_privilege('postgres', 'auth.users', 'DELETE');` w SQL Editor zwraca `true` — autor 2.12, po merge'u (lekcja nr 8); pg_proc: delete_my_account, security definer
- [x] 3.2 Autor na telefonie: testowe konto (inny e-mail) z jednym zrzutem i zgodą → „Usuń wszystkie dane” → logowanie z komunikatem → ponowne logowanie tym e-mailem pokazuje pustą historię i brak zgody — test autora 2.12 (adres z plusem)
- [x] 3.3 Konto autora po teście nietknięte (strażnik: historia autora dalej ma zrzuty) — test autora 2.12
- [x] 3.4 `wrangler tail trzy` w czasie testu nie pokazuje treści zrzutów ani identyfikatorów — test autora 2.12 (token_hash w adresie confirm: znane ryzyko sprzed testera)
