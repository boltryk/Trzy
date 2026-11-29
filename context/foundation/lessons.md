# Lessons Learned

> Append-only register of recurring rules and patterns. Re-read at start by /10x-frame, /10x-research, /10x-plan, /10x-plan-review, /10x-implement, /10x-impl-review.

## Nie zmieniaj stanu przy otwarciu linku (GET)

- **Context**: Każdy link, który może otworzyć ktoś inny niż człowiek: maile, komunikatory, podglądy linków. W Trzy: magic link, „Biorę to”, odhaczanie, usuwanie danych.
- **Problem**: Link może zostać „zużyty” przez automaty, np. skanujące pocztę (decyzja D16: skaner zużywał jednorazowy kod magic linku, zanim zrobił to użytkownik).
- **Rule**: Nigdy nie zmieniaj stanu (logowanie, zapis, usunięcie, zużycie kodu) przy otwarciu adresu (`GET`). Otwarcie linku tylko pokazuje stronę, a akcję wykonuje dopiero `POST` po kliknięciu człowieka.
- **Applies to**: all

## Nazywaj każdy element interfejsu jego akcją

- **Context**: W każdym elemencie interfejsu.
- **Problem**: Źle nazwane kroki wprowadzały użytkownika w błąd: cztery razy „Zaloguj się” przy trzech różnych akcjach w przepływie magic linku (PR #8 → #9); po kliknięciu linku w mailu użytkownik nie wiedział, że musi jeszcze potwierdzić. Zauważyła to też Karolina.
- **Rule**: Zawsze napis na elemencie, niezależnie, czy to jest przycisk, czy nagłówek, etykieta/akcja, ma odpowiadać czynności z historyjki użytkownika i być dla niego czytelny. W jednym przepływie różne akcje nie mogą nosić tej samej nazwy.
- **Applies to**: all

## Przypinaj dokładne wersje narzędzi w CI

- **Context**: Konfiguracja CI (`.github/workflows/*.yml`) i każde miejsce, gdzie instalujemy narzędzie z wersją: akcje GitHuba, CLI (Supabase, wrangler), `npx <pakiet>@…`.
- **Problem**: W PR #5 `supabase/setup-cli` z `version: latest` pytało API GitHuba o najnowszą wersję, trafiło na limit zapytań i job `smoke` padł, zanim cokolwiek przetestował. Tego samego dnia wyszła wersja 3.0.0, więc `latest` mogło też bez ostrzeżenia zmienić zachowanie CI.
- **Rule**: Zawsze wpisuj dokładną wersję narzędzia (np. `2.122.1`) zamiast `latest`; wersję podnoś świadomie, osobnym PR, i sprawdzaj wynik w CI.
- **Applies to**: plan, implement, impl-review

## Weryfikuj wdrożenie prawdziwym zapytaniem, nie obecnością zmiennej

- **Context**: Każde wdrożenie i każda zmiana sekretów lub konfiguracji (Cloudflare, Supabase, GitHub Actions); każdy kod, który sprawdza „czy skonfigurowane”.
- **Problem**: Po wdrożeniu `SUPABASE_URL` zawierał `/rest/v1`, więc logowanie szło pod `/rest/v1/auth/v1/otp` (404 w logach Auth). Baner „Supabase nie jest skonfigurowany” zniknął, bo sprawdzał tylko, czy zmienna istnieje, a nie czy działa.
- **Rule**: Po każdym wdrożeniu lub zmianie sekretu wykonaj jedno prawdziwe zapytanie przez całą ścieżkę (np. wysłanie magic linku) i sprawdź wynik w logach. Obecność zmiennej, zielony build ani brak banera nie są dowodem działania.
- **Applies to**: plan, implement, impl-review

## Sprawdź gałąź i HEAD, zanim użyjesz stanu repo

- **Context**: Start każdej sesji agenta, zanim przeczyta handoff, plan, Progress albo cokolwiek z repo.
- **Problem**: Nowa sesja przeczytała pliki z niewłaściwej gałęzi (stary handoff), choć widziała w CI najnowszy commit PR, i chciała „poprawić” aktualny handoff nieaktualną treścią.
- **Rule**: Zanim użyjesz stanu repo, porównaj `git branch --show-current` z gałęzią wskazaną w handoffie, a lokalny HEAD z najnowszym commitem PR. Jeśli coś się nie zgadza, zatrzymaj się i zapytaj autora, zanim cokolwiek zaraportujesz lub zmienisz.
- **Applies to**: all

## Przegląd w porcjach przed merge'em PR-a wdrażającego kod

- **Context**: Merge PR do `main`, który od razu wdraża kod na produkcję (job `deploy`), zwłaszcza PR z migracją lub nowymi sekretami.
- **Problem**: PR #25 (S-01) zmergowano bez przeglądu w porcjach (CLAUDE.md, punkt 5); migracja była przed merge'em, ale przegląd bezpieczeństwa, ścieżki użytkownika i testów odbył się dopiero po wdrożeniu.
- **Rule**: Przed merge'em PR-a wdrażającego kod zleć agentowi przegląd w porcjach i odpowiedz na jego pytania; merge zrób dopiero po zamknięciu ostatniej porcji. Po oznaczeniu PR-a jako Ready for review nie merguj go tego samego dnia, jeśli nie przeszedł przeglądu w porcjach.
- **Applies to**: implement, impl-review

## Test negatywny potrzebuje pozytywnego strażnika

- **Context**: Każdy test, który sprawdza, że czegoś nie ma albo coś się nie udało: „0 kart”, 404, brak cudzych danych, brak wycieku w logach. W Trzy: izolacja użytkownika B w smoke, pusta historia po usunięciu.
- **Problem**: Taki test przechodzi także wtedy, gdy nic nie widzi: zepsuty regex daje zawsze „0 kart”, a 404 na już usunięty zrzut wygląda tak samo jak 404 z RLS. W S-01 i S-07 trzy razy trzeba było dopisać strażnika (`titlesOfA.length > 0`, „historia pokazuje dokładnie 2 karty”, próby B przed usunięciem zrzutu A).
- **Rule**: Przed każdym sprawdzeniem „nic nie ma” w tym samym przebiegu sprawdź tym samym narzędziem, że dane istnieją i są widoczne (dokładna liczba, nie „więcej niż 0”). Kroki niszczące (usuwanie) układaj na końcu, po wszystkich próbach odmowy.
- **Applies to**: plan, implement, impl-review
