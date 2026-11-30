# Zgoda na przetwarzanie zrzutów przez AI — Plan Brief

> Full plan: `context/changes/ai-consent/plan.md`

## What & Why

S-09 (FR-015, must-have): zanim tekst zrzutu po raz pierwszy trafi do modelu, użytkownik widzi, co wysyłamy i dokąd, i wyraża zgodę, którą może w każdej chwili wycofać. Warunek przed pierwszym testerem: zrzut zawiera dane o zdrowiu i o innych osobach, a dostawca jest poza EOG.

## Starting Point

„Uporządkuj” wysyła tekst do Claude Haiku 5.5 przez OpenRouter (ZDR, `data_collection: "deny"`) bez pytania o zgodę. Jedyna droga do modelu to `runProposal` w `src/lib/plan-service.ts`. Trybu bez AI (FR-009) jeszcze nie ma — to S-03.

## Desired End State

Pierwsze „Uporządkuj” bez zgody pokazuje kartę z treścią zgody nad polem („Zgadzam się i porządkuj” / „Nie teraz”); tekst nigdy nie znika. Link „Co wysyłamy do AI” prowadzi na `/zgoda`, gdzie widać treść, stan i przycisk „Wycofaj zgodę”. Serwer odmawia (403) każdego wywołania modelu bez zgody w bieżącej wersji, a odmowa nie zjada limitu dziennego.

## Key Decisions Made

| Decision          | Choice                                                 | Why (1 sentence)                                                         |
| ----------------- | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| Zapis (D1)        | Baza, tabela `ai_consents` z RLS                       | Serwer egzekwuje zgodę i działa ona na każdym urządzeniu.                |
| Moment (D2)       | Przy pierwszym „Uporządkuj”                            | Pytamy, gdy dane naprawdę mają wyjść; reszta aplikacji działa bez zgody. |
| Wersja (D3)       | `CONSENT_VERSION`; nowa wersja = ponowna zgoda         | Zmiana dostawcy albo danych to nowy kontrakt, jak wersja schematu w ETL. |
| Bez zgody (D4)    | Spokojna odmowa, tekst w polu                          | Mały zakres; tryb ręczny przyjdzie z S-03 bez przeróbek.                 |
| Wycofanie (D5)    | Jednym przyciskiem na `/zgoda`                         | Wycofanie tak łatwe jak zgoda (zasada RODO).                             |
| Forma (D6)        | Karta w miejscu nad polem                              | Tekst zostaje na ekranie, jeden krok, jedna ręka.                        |
| Treść (D7)        | Szkic agenta, zaakceptowany przez autora (v1 w planie) | Zgodna z regułą 6 i konfiguracją ZDR.                                    |
| Model danych (D8) | Jeden wiersz na osobę; wycofanie = delete              | Najprostsze sprawdzenie i łatwe usunięcie w S-08.                        |
| Istniejący (D9)   | Pytamy jak nowych                                      | Zgoda, której nikt nie wyraził, byłaby sprzeczna z FR-015.               |
| Dostęp (D10)      | Link „Co wysyłamy do AI” pod „Uporządkuj” → `/zgoda`   | Górny pasek ma już 4 pozycje na 390 px.                                  |
| Testy (D11)       | Jednostkowe + smoke z izolacją B                       | Prawdziwe RLS i dowód, że model nie dostał tekstu.                       |

## Scope

**In scope:**

- Migracja `ai_consents`, serwis zgody, bramka 403 w `runProposal`, `POST`/`DELETE /api/consent`
- Karta zgody w `DumpFlow`, strona `/zgoda`, link pod „Uporządkuj”, ochrona trasy, reguła wersji w `AGENTS.md`
- Smoke: odmowa → zgoda → propozycja → izolacja B → wycofanie → odmowa

**Out of scope:**

- Tryb ręczny bez AI (S-03), historia zgód, polityka prywatności
- Wpis zgody dla istniejących użytkowników, pozycja w górnym pasku
- Usuwanie zgody w „Usuń wszystkie dane” (S-08 — zależność zapisana)

## Architecture / Approach

„Uporządkuj” → (brak zgody w props) karta → `POST /api/consent {version}` → `POST /api/proposal` → `handleJson` → `runProposal`: zrzut (400) → zgoda (503/403) → limit → model. `/zgoda` (SSR) → wyspa → `POST`/`DELETE /api/consent` → `supabaseConsentStore` z RLS.

## Phases at a Glance

| Phase                | What it delivers                                     | Key risk                                               |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| 1. Dane i bramka     | Migracja, serwis, bramka, API, testy, smoke ze zgodą | Bramka bez zgody w smoke = czerwone CI                 |
| 2. Ekrany            | Karta zgody, `/zgoda`, link, trasa, `AGENTS.md`      | Tekst zrzutu nie może zniknąć przy zgodzie ani odmowie |
| 3. Smoke i produkcja | Pełny przepływ i izolacja w CI, migracja przed merge | Merge przed migracją = 503 przy każdym „Uporządkuj”    |

**Prerequisites:** S-01 na produkcji (zrobione).
**Estimated effort:** ~1–2 sesje.

## Open Risks & Assumptions

- Treść zgody nie jest poradą prawną; przed komercjalizacją potrzebna konsultacja z prawnikiem od RODO (audyt).
- Każda przyszła zmiana dostawcy, modelu albo reguły 6 wymaga nowej wersji zgody — pilnuje tego zdanie w `AGENTS.md`, nie kod.
- Do czasu S-03 użytkownik bez zgody nie ma ścieżki zastępczej.

## Success Criteria (Summary)

- Bez zgody żaden tekst nie trafia do modelu (403 w smoke na prawdziwej bazie).
- Zgoda i wycofanie działają jednym przyciskiem z telefonu; tekst zrzutu nie znika.
- Wdrożenie bez okna z błędami: migracja przed merge'em.
