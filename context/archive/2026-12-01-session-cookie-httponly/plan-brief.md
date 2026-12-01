# Ciasteczko sesji z httpOnly — Plan Brief

> Full plan: `context/changes/session-cookie-httponly/plan.md`

## What & Why

Ciasteczko sesji Supabase jest dziś czytelne dla JavaScriptu (`httpOnly: false` z domyślnych opcji `@supabase/ssr`) i nie ma `Secure`. Wstrzyknięty skrypt (XSS) mógłby ukraść sesję. Znalezisko z przeglądu PR S-03; autor zdecydował 30.11 o osobnym małym PR.

## Starting Point

`src/lib/supabase.ts` tworzy klienta serwerowego bez `cookieOptions`; wszystkie 9 wywołań przechodzi przez tę funkcję. W przeglądarce nic nie czyta sesji, więc zmiana nie powinna niczego zepsuć.

## Desired End State

Ciasteczko `sb-*-auth-token` ma `HttpOnly` zawsze i `Secure` w buildzie produkcyjnym, `SameSite=Lax` bez zmian. Smoke w CI tego dowodzi, a na produkcji logowanie i wylogowanie działają jak dotąd.

## Key Decisions Made

| Decision       | Choice                      | Why (1 sentence)                                                                |
| -------------- | --------------------------- | ------------------------------------------------------------------------------- |
| Zakres flag    | `httpOnly` + `secure`       | Pełniejsza ochrona za cenę jednej linii.                                        |
| Kiedy `secure` | `import.meta.env.PROD`      | Jedna linia; `npm run dev` na http działa, produkcja zawsze po https.           |
| `sameSite`     | zostaje `lax`               | Wejście z maila lub zakładki musi od razu widzieć sesję (magic link).           |
| Stare sesje    | odnowią się same            | Nikt nie jest wylogowany; nowe flagi przy najbliższym zapisie (ok. godzina).    |
| Dowód          | krok w smoke ze strażnikiem | Prawdziwy nagłówek z prawdziwej biblioteki; łapie regresję po jej aktualizacji. |

## Scope

**In scope:**

- `cookieOptions` w `src/lib/supabase.ts`
- krok smoke „session cookie is HttpOnly and Secure”
- linia w `AGENTS.md`, wpis w backlogu oznaczony jako rozwiązany

**Out of scope:**

- zmiana `sameSite`, nazwy ciasteczka, `maxAge`
- wymuszone ponowne logowanie
- zmiana sygnatury `createClient`
- test jednostkowy na wywołanie biblioteki

## Architecture / Approach

Jedno miejsce konfiguracji (`createClient`) → biblioteka scala nasze opcje z domyślnymi przy każdym zapisie i usunięciu ciasteczka → smoke czyta `Set-Cookie` z odpowiedzi logowania i sprawdza flagi po strażniku „ciasteczko sesji jest”.

## Phases at a Glance

| Phase                            | What it delivers                              | Key risk                                                |
| -------------------------------- | --------------------------------------------- | ------------------------------------------------------- |
| 1. Flagi ciasteczka i krok smoke | `httpOnly` + `secure`, dowód w CI             | Asercja bez strażnika przeszłaby przy braku ciasteczka  |
| 2. Produkcja                     | Test logowania, wylogowania i flag w DevTools | Safari przy lokalnym preview na http (nie dotyczy prod) |

**Prerequisites:** brak (bez migracji i sekretów).
**Estimated effort:** jedna krótka sesja, 2 fazy.

## Open Risks & Assumptions

- Zakładamy, że `astro preview` w CI ma `import.meta.env.PROD = true` (build produkcyjny); jeśli nie, krok smoke wykaże brak `Secure`.
- Lokalny `npm run preview` na http w Safari może nie zapisać sesji; autor testuje na produkcji, więc akceptowane.

## Success Criteria (Summary)

- Skrypt na stronie Trzy nie widzi sesji (`document.cookie` bez `sb-`).
- Logowanie magic linkiem i wylogowanie działają na produkcji bez zmian dla użytkownika.
- CI pada, jeśli ktoś kiedyś zdejmie flagi.
