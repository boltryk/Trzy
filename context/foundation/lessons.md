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

- **Context**: Testy weryfikujące brak danych, odmowę dostępu, niepowodzenie operacji lub brak niepożądanych efektów, np. zero kart, HTTP 404, izolację danych użytkowników czy brak wycieku informacji w logach. W Trzy dotyczy to m.in. izolacji użytkowników oraz weryfikacji pustej historii po usunięciu zrzutu.
- **Problem**: Test negatywny może zakończyć się sukcesem z niewłaściwego powodu (false positive). Błędny regex może zawsze zwracać zero kart, a odpowiedź HTTP 404 dla usuniętego zasobu jest nieodróżnialna od oczekiwanej odmowy dostępu wynikającej z RLS. W testach S-01 i S-07 konieczne było wielokrotne uzupełnianie asercji kontrolnych oraz zmiana kolejności operacji.
- **Rule**: Każdą asercję negatywną poprzedź pozytywną asercją kontrolną, wykonaną w tym samym przebiegu testowym, przy użyciu tego samego mechanizmu obserwacji. Potwierdź, że dane istnieją, są wykrywalne i dostępne w uprawnionym kontekście. Weryfikuj dokładną oczekiwaną liczność, jeśli jest znana, zamiast sprawdzać wyłącznie niepustość zbioru. Operacje destrukcyjne wykonuj dopiero po zakończeniu wszystkich testów, które wymagają istnienia danego zasobu.
- **Applies to**: plan, implement, impl-review

## Zastosuj migrację na produkcji przed merge'em zależnego kodu

- **Context**: Każdy PR zawierający migrację w `supabase/migrations/` oraz kod aplikacji zależny od wprowadzanych zmian w bazie danych, np. nowych tabel, kolumn, funkcji RPC, widoków lub polityk RLS.
- **Problem**: Wdrożenie kodu przed zastosowaniem wymaganej migracji powoduje niespójność pomiędzy aplikacją a bazą danych. W PR #39 kod wdrożony na produkcji wywoływał funkcję, która nie istniała jeszcze w produkcyjnej bazie danych. Poprawne testy lokalne i zielony CI nie gwarantują zgodności ze stanem środowiska produkcyjnego.
- **Rule**: Zawsze traktuj migrację bazy danych jako warunek wstępny wdrożenia zależnego od niej kodu. Jeżeli merge PR-a automatycznie uruchamia deployment produkcyjny, przed merge zastosuj zatwierdzoną migrację na produkcji oraz zweryfikuj jej poprawność. Nie uznawaj samej obecności pliku migracji w repozytorium za dowód jej wykonania. Zapewnij kompatybilność migracji z aktualnie działającą wersją aplikacji. Zmiany niekompatybilne wstecz realizuj etapowo, zgodnie ze wzorcem Expand–Contract.
- **Applies to**: plan, plan-review, implement, impl-review

## Uruchamiaj bramki na stanie, który commitujesz

- **Context**: Każdy commit i push zamykający fazę albo PR, zwłaszcza gdy po bramkach dochodzą do repo nowe pliki: dowody, skrypty pomocnicze, zrzuty, uprzęże testowe w `context/` albo poza `src/`.
- **Problem**: Bramki (lint, `astro check`, testy, build) były zielone lokalnie, ale uruchomione przed skopiowaniem do repo uprzęży zrzutów (`screens/harness/render.test.ts`). CI na PR #43 padło na `astro check`, który sprawdza typy w całym repo, także w `context/`. Dzień wcześniej ten sam schemat dał czerwony lint na skryptach prototypu. Zielony wynik lokalny dotyczył innego stanu niż ten w commicie.
- **Rule**: Zawsze uruchamiaj pełny zestaw bramek po ostatniej zmianie w drzewie roboczym, tuż przed commitem, na dokładnie tym zbiorze plików, który trafi do repo. Każdy nowy plik poza `src/` (dowody, skrypty, uprzęże) sprawdź pod kątem tego, czy obejmują go narzędzia skanujące całe repo (ESLint, `tsc`/`astro check`, prettier). Jeśli to nie kod aplikacji, wyklucz katalog jawnie i z komentarzem, a nie przez rozluźnienie reguł.
- **Applies to**: implement, impl-review

## Sprawdzaj zasłonięty fokus przy elementach przyklejonych do ekranu

- **Context**: Każdy widok z elementem `position: fixed` albo `sticky` przy krawędzi ekranu (pływający pasek nawigacji, przyklejona główna akcja, pasek „Cofnij”, baner), w szczególności na telefonie.
- **Problem**: Pomiar kontrastu na 222 elementach dał 0 FAIL, a mimo to ekran Dzisiaj łamał WCAG 2.2 AA (2.4.11): przy przechodzeniu klawiszem Tab trzecie pole wyboru dostawało fokus pod pływającym paskiem nawigacji. Testy statyczne (kontrast, skan klas, zrzut ekranu) nie widzą interakcji, więc problem wyszedł dopiero w przeglądzie w porcjach (PR #43).
- **Rule**: Przy każdym nowym elemencie przyklejonym do krawędzi ekranu przejdź stronę klawiszem Tab w wąskim oknie (np. 390×640) i sprawdź, czy element z fokusem nie nachodzi na przyklejone warstwy (skrypt `focus.cjs` z `today-ui-contract`). Rezerwuj im miejsce: `scroll-padding` na `<html>` dla przewijania oraz dolny odstęp treści (`pb-*`) dla końca strony.
- **Applies to**: plan, implement, impl-review

## Celowy błąd w dowodzie blokady musi przejść wszystkie kroki przed sprawdzaną kontrolą

- **Context**: Dowody blokady w CI: celowy commit z błędem, który ma zaczerwienić konkretną kontrolę (np. `npm run lint:ui`, krok pgTAP), a revert ma przywrócić zielony wynik. Także break-checki, w których test ma paść na zepsutym kodzie.
- **Problem**: W PR #47 pierwszy commit z celowym literałem `text-blue-100` dał czerwone CI, ale padł na wcześniejszym kroku `npm run lint` (prettier: za długa linia), więc `lint:ui` w ogóle się nie uruchomił. Czerwony wynik wyglądał jak dowód, a niczego nie dowodził. Druga próba (`b508732`) przeszła `lint` i padła dopiero na `lint:ui`.
- **Rule**: Przed wypchnięciem celowego błędu uruchom lokalnie wszystkie kroki joba poprzedzające sprawdzaną kontrolę i upewnij się, że przechodzą. Po wyniku CI sprawdź w logu, który krok padł i z jakim komunikatem; dowód liczy się tylko wtedy, gdy wcześniejsze kroki są zielone, a komunikat wskazuje celowy błąd. Rozszerza lekcję o pozytywnym strażniku: czerwony test musi być czerwony z właściwego powodu.
- **Applies to**: implement, impl-review

## Zobacz każdy nowy test na czerwono, zanim mu zaufasz

- **Context**: Każdy nowy test, krok smoke i zmiana w programie, który uruchamia testy.
- **Problem**: Od 28.11 smoke porównywał tylko status odpowiedzi. Kroki sprawdzające treść wykrywały problem, ale strona zwracała 200, więc wynik i tak był PASS. Dotyczyło to też sprawdzenia, czy użytkownik B nie widzi danych A. Błąd wyszedł dopiero w przeglądzie S-06.
- **Rule**: Po napisaniu testu celowo zepsuj to, co sprawdza, i upewnij się, że wynik jest czerwony. Niepusty opis problemu zawsze oznacza porażkę.
- **Applies to**: plan, implement, impl-review
