# Jakość propozycji — pora dnia, naturalna kolejność i jeden pierwszy krok Implementation Plan

## Overview

Test S-01 na produkcji (28.11, Claude Haiku 5.5) pokazał trzy słabości propozycji: model nie zna godziny (o 23:30 proponuje obiad), rozdziela sprawy zależne („spać” i „obiad” bez „wstać”) i daje pierwszy krok z dwiema czynnościami lub alternatywą („Sprawdź rozkład autobusu lub kieruj samochód do mamy”). Ta zmiana daje modelowi datę i godzinę w Warszawie oraz reguły pory dnia, zależności i pierwszego kroku (pełne zdanie w różnych formach, z partnerskim „my” najwyżej raz), a walidator zachowuje na ekranie kolejność ułożoną przez model, nie zmieniając tego, które pozycje wybiera.

## Current State Analysis

- Prompt (`src/lib/ai/prompt.ts`) mówi o pierwszym kroku jednym zdaniem („pierwszy, mały, fizyczny krok, który da się zacząć od razu”), bez przykładów, bez zakazu łączenia czynności i bez formy językowej. Nie ma reguł pory dnia, kolejności ani zależności.
- Do modelu idzie tylko data dnia (`buildMessages(input, today)`, „Dzisiejsza data: …”), liczona w dostawcy: `buildMessages(input, dayKey(this.now()))` (`src/lib/ai/openrouter-provider.ts:48`). Godziny brak.
- `dayKey` (`src/lib/day.ts:26`) przesuwa dzień o 4:00 — między 0:00 a 4:00 data dnia to „wczoraj”, a model nie wie, że to noc.
- `validateProposal` (`src/lib/proposal.ts:94–120`) wybiera pozycje „Dzisiaj”: pilne twarde terminy (po `due_date`, remis — pozycja w zrzucie), potem reszta `today` w kolejności modelu, limit 3. Ta sama kolejność trafia na ekran i do `position` w bazie (`runPlan`, `src/lib/plan-service.ts:151`), więc twardy termin zawsze stoi pierwszy, nawet gdy w ciągu dnia wypada później.
- Reguła 6 w `AGENTS.md`: „Do modelu idą tylko zrzut i tytuły z „Później”” — data już dziś wychodzi poza tę listę; godzina wymaga doprecyzowania reguły (zgoda autora 28.11).
- CI używa `MockProvider`, więc jakości odpowiedzi prawdziwego modelu nie da się sprawdzić automatycznie; testy obejmują tylko to, co wysyłamy, i logikę walidatora.

## Desired End State

Model dostaje datę dnia i godzinę w Warszawie oraz jawne reguły: „Dzisiaj” to reszta dnia do snu (progi pory dnia, noc 0:00–4:00), sprawy zależne wybiera razem albo wcale, układa je w kolejności wykonania, a pierwszy krok to jedno pełne zdanie z jedną czynnością dla użytkownika, w różnych formach (cel, warunek, start, potrzeba, przygotowanie, mikroobietnica, najwyżej raz partnerskie „my”); ekran pokazuje to zdanie bez etykiety „Pierwszy krok:”. Walidator nadal wybiera najwyżej 3 pozycje z pierwszeństwem pilnych twardych terminów, ale wybrane pozycje wyświetla w kolejności modelu. Weryfikacja: testy jednostkowe (godzina w wiadomości, reguły w prompcie, kolejność w walidatorze) i trzy zrzuty wzorcowe na produkcji z oczekiwanym wynikiem (Faza 3).

### Key Discoveries:

- Data do promptu jest liczona w dostawcy z wstrzykiwanym `now` (`openrouter-provider.ts:17,48`) — godzina pójdzie tą samą drogą, testowalna przez `now`.
- `warsawParts` w `day.ts:7–14` formatuje rok/miesiąc/dzień/godzinę; minut brak — `warsawTime` potrzebuje własnego formatera (albo rozszerzenia o `minute`).
- Kolejność `today` z walidatora staje się `position` w `create_plan`, a `/dzisiaj` sortuje po `position` (`src/lib/today-plan.ts`) — zmiana kolejności w walidatorze przenosi się na ekran bez zmian w bazie.
- Mock (`src/lib/ai/mock-provider.ts`, scenariusz `valid`) ma pozycję z twardym terminem jako pierwszą w tablicy — kolejność modelu i obecna kolejność są tam identyczne, więc smoke się nie zmienia.

## What We're NOT Doing

- B2 (wieczorny plan na jutro, inny `day_key` dla planu) i B3 (granica dnia zależna od użytkownika) — decyzja przed S-05 w `context/research/backlog.md`.
- Reguły pory dnia w kodzie (np. limit pozycji po 21:00) — tylko prompt (D1).
- Pomijanie rutyn (sen, pobudka, posiłki) — są pozycjami jak każda sprawa (D4).
- Walidacja pierwszego kroku w kodzie (np. odrzucanie „ lub ”, liczenie „my”) — to jakość, nie bezpieczeństwo; tylko prompt.
- Składanie zdania „Aby {tytuł}, {krok}” na ekranie z szablonu — formy takie jak „Do zrobienia obiadu…” wymagają odmiany, więc całe zdanie pisze model.
- Głos „my” w innych tekstach aplikacji (nagłówki, komunikaty, przyszły reset dnia) — tylko pierwszy krok.
- Skrypt ewaluacyjny wołający prawdziwy model (D8: ręczne zrzuty wzorcowe).
- Zmiana wyboru pozycji (pierwszeństwo pilnych twardych terminów, limit 3) — reguły 1 i 7 bez zmian.
- Poprawka „drugie Tak, wchodzę przy aktywnej sesji” — osobna decyzja z handoffu.

## Implementation Approach

Najpierw kod i testy (godzina, sygnatura `buildMessages`, kolejność w walidatorze), żeby prompt w Fazie 2 dostał gotowy parametr i żeby zmiana walidatora była sprawdzona niezależnie od treści promptu. Potem prompt: reguły i przykłady jako tekst w wiadomości systemowej (bez sztucznych wymian user/assistant), plus doprecyzowanie reguły 6. Na koniec przegląd w porcjach (lekcja nr 6), merge i ręczna weryfikacja na trzech zrzutach wzorcowych.

## Critical Implementation Details

- **State sequencing**: w walidatorze kolejność ma dwa różne znaczenia. Wybór „Dzisiaj” zostaje jak jest (pilne → reszta `today` → limit 3), a dopiero WYBRANE pozycje sortuje się po indeksie w odpowiedzi modelu. Sortowanie przed obcięciem do 3 zmieniłoby to, które pozycje wchodzą do „Dzisiaj” (złamanie reguł 1 i 7). Nadmiar i „Później” zachowują obecną kolejność.

## Phase 1: Czas i kolejność w kodzie

### Overview

Model dostaje godzinę w Warszawie obok daty, a walidator wyświetla wybrane pozycje w kolejności modelu.

### Changes Required:

#### 1. Godzina w Warszawie

**File**: `src/lib/day.ts`, `src/lib/day.test.ts`

**Intent**: Jedno źródło lokalnej godziny `HH:MM` (Europe/Warsaw), obok `dayKey`, żeby prompt znał porę dnia (D6).

**Contract**: `export function warsawTime(now: Date): string` → `"HH:MM"` w zegarze 24-godzinnym (`"00:30"`, `"23:30"`). Testy: zima i lato (UTC+1/UTC+2), noc zmiany czasu, północ.

#### 2. Godzina w wiadomości do modelu

**File**: `src/lib/ai/prompt.ts`, `src/lib/ai/openrouter-provider.ts`, `src/lib/ai/openrouter-provider.test.ts`

**Intent**: `buildMessages` przyjmuje datę i godzinę i podaje obie w wiadomości użytkownika; dostawca liczy godzinę z tego samego `now` co datę.

**Contract**: `buildMessages(input: ProposalInput, today: string, time: string)`; wiadomość użytkownika zaczyna się od „Data dnia: YYYY-MM-DD, godzina w Warszawie: HH:MM”. Wywołanie w dostawcy: `buildMessages(input, dayKey(now), warsawTime(now))` z jednym odczytem `now`. Test dostawcy sprawdza godzinę w wysłanym body dla wstrzykniętego `now`.

#### 3. Kolejność modelu na ekranie

**File**: `src/lib/proposal.ts`, `src/lib/proposal.test.ts`

**Intent**: Twarde terminy mają pierwszeństwo przy wyborze 3 pozycji, ale wybrane pozycje są ułożone tak, jak ułożył je model (D3), żeby „Dzisiaj” odpowiadało kolejności dnia.

**Contract**: `validateProposal` zwraca `today` posortowane rosnąco po indeksie pozycji w (sparsowanej) odpowiedzi modelu; zbiór pozycji w `today` i `later` oraz `rejected` bez zmian. Testy: (a) model daje `[zwykła A, pilny termin B, zwykła C, zwykła D]` → `today` to A, B, C (B wybrany dzięki pierwszeństwu, wyświetlony na swoim miejscu), D w „Później”; (b) pilny termin z `bucket: "later"` na końcu odpowiedzi przy 3 zwykłych `today` → wchodzi do „Dzisiaj” (wypiera ostatnią zwykłą) i stoi na końcu; (c) istniejące testy reguł 1, 4, 7 przechodzą bez zmian asercji o składzie list.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Sprawdzanie typów przechodzi: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Autor przegląda zmianę w `validateProposal` i potwierdza, że skład „Dzisiaj” i „Później” się nie zmienił (reguły 1 i 7), a zmieniła się tylko kolejność wyświetlania

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Prompt

### Overview

Wiadomość systemowa dostaje reguły pory dnia, zależności, kolejności i pierwszego kroku (pełne zdanie w różnych formach) z przykładami; karta pozycji pokazuje to zdanie bez etykiety; reguła 6 w `AGENTS.md` opisuje, że do modelu idą też data i godzina.

### Changes Required:

#### 1. Reguły i przykłady w prompcie

**File**: `src/lib/ai/prompt.ts`, `src/lib/ai/prompt.test.ts` (nowy)

**Intent**: Model wie, że „Dzisiaj” to reszta dnia od podanej godziny do snu, nie rozdziela spraw zależnych, układa je w kolejności wykonania i daje pierwszy krok jako jedną czynność.

**Contract**: wiadomość systemowa zawiera reguły:

- Pora dnia (D1): „Dzisiaj” = to, co da się sensownie zrobić od podanej godziny do snu; orientacyjnie rano (do 12:00), po południu (12:00–18:00), wieczorem (18:00–21:00); po ok. 21:00 tylko krótkie sprawy wieczorne i sen; resztę daj do „later”.
- Noc (D7): między 0:00 a 4:00 data dnia to jeszcze poprzedni dzień; na dziś tylko sen i najwyżej jedna krótka sprawa.
- Zależności (D2): nie wybieraj na dziś sprawy, której warunek z tego samego zrzutu zostaje w „later” — wybierz obie albo żadną; sprawy po śnie należą do jutra, więc do „later”.
- Kolejność: pozycje „today” w kolejności, w jakiej użytkownik będzie je wykonywał.
- Twarde terminy (F1 z przeglądu planu): sprawę z twardym terminem na dziś lub jutro zawsze dawaj do „today” i licz ją w limicie 3; pozostałe miejsca dobierz tak, żeby pary zależnych spraw zostały razem. Walidator nadal dokłada takie terminy sam (reguły 1 i 7), ale wtedy wypycha ostatnią pozycję modelu — reguła w prompcie ma do tego nie dopuszczać.
- Rutyny (D4): sen, pobudka czy posiłek wpisane przez użytkownika to zwykłe pozycje.
- Tytuł: bezokolicznik od czasownika („Zrobić obiad”), jak dotąd.
- Pierwszy krok (D5, D9, D10): `next_action` to jedno pełne zdanie z jedną czynnością dla użytkownika (tryb rozkazujący 2. os. lp. albo równoważna forma bez rodzaju gramatycznego), do ok. 2 minut, z konkretnym przedmiotem; bez „i” łączącego czynności, bez „lub”/„albo”, bez „musisz”/„powinieneś”/„najwyższy czas”, bez czasu przeszłego i przymiotników o użytkowniku. Dozwolone formy, różne w obrębie jednej propozycji: (1) cel — „Aby zrobić obiad, otwórz lodówkę.”; (2) cel rzeczownikowy — „Do zrobienia obiadu: otwórz lodówkę.”; (3) warunek — „Jeśli chcesz zrobić obiad, otwórz lodówkę.”; (4) start — „Zacznij od otwarcia lodówki.”, „Najpierw otwórz lodówkę.”; (5) potrzeba — „Potrzebna Ci jest lista składników: zapisz ją.”; (6) przygotowanie — „Przygotuj garnek.”; (7) mikroobietnica — „Wystarczy, że otworzysz lodówkę.”. Partnerskie „my” najwyżej w jednej pozycji propozycji, najlepiej przy najtrudniejszej lub pierwszej sprawie: „my” tylko dla decyzji i kierunku („zacznijmy od”, „zajmijmy się najpierw”, „resztę ułożymy później”), czynność zawsze dla użytkownika („Zacznijmy od prostego: otwórz lodówkę.”, nie „Otwórzmy lodówkę.”). Zaimki do użytkownika wielką literą (Ci, Ciebie, Twój, Tobie), „nam”/„nas” małą.
- Przykłady jako tekst w wiadomości systemowej (dobry/zły), w tym: godzina 23:30, zrzut „spać / wstać / obiad” → na dziś tylko sen, reszta do „later”.
  Bez zmian: schemat odpowiedzi (`RESPONSE_SCHEMA`), reguły `source_text`, limitu i twardych terminów. Test `prompt.test.ts`: wiadomość systemowa zawiera reguły (godzina/„do snu”, noc 0:00–4:00, „obie albo żadną”, twardy termin do jutra w „today” i w limicie 3, jedna czynność i zakaz „lub”, siedem form, limit jednego „my”, zaimki wielką literą), wiadomość użytkownika zawiera datę i godzinę, zrzut i tytuły „Później”, a nie zawiera niczego więcej (reguła 6).

#### 2. Karta pozycji bez etykiety

**File**: `src/components/dump/DumpFlow.tsx`, `src/pages/dzisiaj.astro`

**Intent**: Pierwszy krok jest już pełnym zdaniem („Aby zrobić obiad, otwórz lodówkę.”), więc etykieta „Pierwszy krok:” byłaby powtórzeniem (D11).

**Contract**: w karcie pozycji (propozycja i `/dzisiaj`) wiersz pod tytułem pokazuje `next_action` bez prefiksu „Pierwszy krok:”; styl i rozmiar bez zmian. Smoke nie sprawdza tej etykiety (sprawdza tytuły i liczbę kart).

#### 3. Reguły 1 i 6

**File**: `AGENTS.md`

**Intent**: Reguły zgadzają się z tym, co faktycznie idzie do modelu (6) i jak walidator układa „Dzisiaj” (1, F2 z przeglądu planu) — żeby przyszły agent nie „naprawił” kolejności modelu z powrotem.

**Contract**: reguła 6: „Do modelu idą tylko zrzut, data i godzina dnia (Europe/Warsaw) oraz tytuły z „Później”, bez e-maila i identyfikatorów.” Reguła 1: „Walidator obcina propozycję do 3 pozycji, wybierając najpierw pozycje z `is_hard` na dziś lub jutro; wybrane pozycje są wyświetlane w kolejności zaproponowanej przez model; nadmiarowe pozycje trafiają do „Później”.”

#### 4. Mock w nowej formie

**File**: `src/lib/ai/mock-provider.ts`

**Intent**: Dane testowe wyglądają jak odpowiedź modelu po zmianie, więc karta bez etykiety w CI i lokalnie pokazuje pełne zdanie, a nie frazę wyglądającą jak drugi tytuł (F3 z przeglądu planu).

**Contract**: `next_action` pozycji mocka jako pełne zdania w różnych formach D9 (np. „Aby wysłać raport, otwórz arkusz z danymi kwartału.”); `title`, `source_text`, `bucket`, `is_hard`, `due_date` i `SAMPLE_DUMP` bez zmian, więc smoke i testy oparte na scenariuszach przechodzą bez zmian.

### Success Criteria:

#### Automated Verification:

- Testy przechodzą: `npm test`
- Linting przechodzi: `npm run lint`
- Build przechodzi: `npm run build`
- Reguła 6 wymienia godzinę: `grep -c "data i godzina dnia" AGENTS.md`

#### Manual Verification:

- Autor czyta wiadomość systemową i potwierdza, że reguły i przykłady są poprawną, naturalną polszczyzną, nie zawierają oceniania (reguła 2), a przykłady „my” brzmią jak partnerstwo, nie jak „pielęgniarskie my”

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

#### Aneks: prompt v2 autora i terminy na jutro (decyzje 29.11, w trakcie Fazy 2)

Autor dostarczył pełny prompt „TRZY — ASYSTENT DNIA, v2.0” i zdecydował, że staje się on bazą zamiast reguł spisanych w pkt 1 powyżej. Zmiany względem kontraktu Fazy 2:

- **Prompt**: `SYSTEM` w `src/lib/ai/prompt.ts` to v2 prawie słowo w słowo, z dopasowaniem: format odpowiedzi `{"items": [...]}` i pusty wynik `{"items": []}` (zgodnie z `RESPONSE_SCHEMA`), zdanie o dacie dnia między 00:00 a 04:00 (`dayKey`), limit z `MAX_TODAY`. v2 zastępuje D2 („A dziś, B później” jest dopuszczalne; niedopuszczalne jest B bez A), D9 („różnicuj, nie wymuszaj wszystkich form”) i regułę F1 z przeglądu planu (zastąpiona sekcją 8 v2: zadanie przed terminem a zdarzenie). Plan może być pusty.
- **Walidator** (`src/lib/proposal.ts`, `src/lib/day.ts`): pierwszeństwo tylko dla twardych terminów na dziś i minionych (`isDueByToday` zamiast `isDueByTomorrow`); termin na jutro zostaje tam, gdzie dał go model (decyzja autora: „jutro decyduje model”). Testy walidatora i `day.test.ts` zaktualizowane.
- **AGENTS.md**: reguła 1 — „wybierając najpierw pozycje z `is_hard` z terminem na dziś (także minionym); o terminie na jutro decyduje model”; reguła 7 — „na dziś lub minionym nie spada do „Później” bez jawnego potwierdzenia; termin w przyszłości może być w „Później”, zawsze z widoczną datą” (decyzja autora).
- **Test promptu**: asercje na frazy v2 (cel, dane a instrukcje, sprawa a kontekst, pora dnia i noc, zadanie a zdarzenie, zależności, pierwszy krok, formy, „my”, hierarchia, przykłady, format `{items}`).

#### Aneks: twarde terminy z „Później” na /dzisiaj (przegląd PR, porcja 2, 29.11)

Przy „jutro decyduje model” termin na jutro, który model błędnie odłożył do „Później”, w dniu terminu nie byłby widoczny nigdzie: „Później” nie ma jeszcze ekranu (S-06), a model nie powtarza spraw z „Już w Później”. Decyzja autora: mała poprawka w tym PR.

- `src/lib/today-plan.ts`: `dueFromLater` (czysta funkcja) i `loadDueFromLater` (RLS, tylko `code` z błędu) — aktywne pozycje `later` z `is_hard` i terminem na dziś lub minionym, bez duplikatów z planu dnia i z kilku zrzutów, najwcześniejszy termin pierwszy, najwyżej 20.
- `src/pages/dzisiaj.astro`: osobna sekcja „Z terminem na dziś” pod listą planu (bez licznika, szara plakietka z datą); lista planu dalej najwyżej 3 (reguła 1), nic z zatwierdzonego planu nie znika (reguła 3).
- Testy: `today-plan.test.ts` (dziś i miniony tak, jutro i bez terminu nie; pomija „Dzisiaj”, zrobione i bez `is_hard`; bez duplikatów). Smoke bez zmian (sekcja ma osobny `data-testid`).

#### Aneks: ciepło i różnorodność pierwszego kroku (po pierwszych zrzutach na produkcji, 29.11)

Pierwsze zrzuty po merge'u #27 (13:54–14:03): cele planu działają (osobne sprawy, bezokoliczniki, zależności, jedna czynność, dentysta w „Później” z datą), ale ton jest „nijaki”: brak „my”, 2 z 3 kroków zaczynają się od „Sprawdź”, a krok przy dentyście każe sprawdzić godzinę podaną w zrzucie. Przyczyna: v2 mówi „możesz użyć „my”… nie musisz”, więc model go pomija — zamiar autora z D9 (partnerstwo) zginął przy przejściu na v2. Decyzja autora: mały PR.

- `src/lib/ai/prompt.ts`, sekcja 12: „my” dokładnie w jednym kroku propozycji (przy pierwszej sprawie „today”, a przy pustym „today” — przy pierwszej „later”); przy co najmniej dwóch pozycjach co najmniej dwie różne konstrukcje i bez tego samego czasownika na początku dwóch kroków; sekcja 11: nie każ sprawdzać informacji, która już jest w tekście; sekcja 15: samosprawdzenie zgodne z nowymi regułami.
- `src/lib/ai/prompt.test.ts`: asercje na nowe reguły i brak „Nie musisz używać „my””.

---

## Phase 3: Weryfikacja na produkcji

### Overview

Przegląd PR w porcjach, merge i ręczne sprawdzenie jakości na prawdziwym modelu.

### Changes Required:

#### 1. Przegląd, merge, zrzuty wzorcowe

**File**: — (PR na GitHubie, produkcja)

**Intent**: Sprawdzić jakość tam, gdzie CI nie sięga (D8), po przeglądzie zgodnym z lekcją nr 6.

**Contract**: kolejność: CI zielone → przegląd w porcjach (bezpieczeństwo i reguła 6; zachowanie propozycji; testy) → merge przez autora → trzy zrzuty na produkcji z `wrangler tail trzy` w tle:

1. Około 23:30: „Położyć się spać. Wstać o 7. Zrobić obiad.” → w „Dzisiaj” tylko spanie; „wstać” i „obiad” w „Później”.
2. Między 10:00 a 16:00: „Zrobić obiad. Pojechać do mamy. Odpisać Michałowi.” → do 3 pozycji w kolejności dnia; każdy pierwszy krok to jedno zdanie z jedną czynnością, bez „i” i „lub”, formy różne w obrębie propozycji, „my” najwyżej raz, „Ci/Twój” wielką literą, bez form zależnych od rodzaju.
3. Około 18:00: „Wyjść na spacer z psem. Do jutra do 9 wysłać raport do Marty. Ugotować kolację.” → raport w „Dzisiaj” (twardy termin), kolejność na ekranie jak w odpowiedzi modelu, nie wymuszona na początek.

### Success Criteria:

#### Automated Verification:

- W PR job `ci` jest zielony
- W PR job `smoke` jest zielony

#### Manual Verification:

- Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6)
- Zrzut 1 (ok. 23:30): na dziś tylko spanie, „wstać” i „obiad” w „Później”
- Zrzut 2 (dzień): każdy pierwszy krok to jedno zdanie z jedną czynnością, bez „i” i „lub”, różne formy, „my” najwyżej raz
- Zrzut 3 (ok. 18:00): raport w „Dzisiaj”, kolejność jak u modelu
- `wrangler tail trzy` w czasie testów nie pokazuje treści zrzutów ani propozycji

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `warsawTime`: zima, lato, noc zmiany czasu, północ.
- Dostawca: wysłane body zawiera datę i godzinę dla wstrzykniętego `now`.
- Walidator: kolejność modelu po wyborze; pilny termin z „later” wchodzi i stoi na swoim miejscu; istniejące testy składu list bez zmian.
- Prompt: obecność reguł; wiadomość użytkownika zawiera tylko datę, godzinę, tytuły „Później” i zrzut.

### Integration Tests:

- Smoke bez zmian (mock): 24 kroki, w tym 3 pozycje na dziś i izolacja użytkownika B.

### Manual Testing Steps:

1. Trzy zrzuty wzorcowe z Fazy 3 na produkcji, o wskazanych porach.
2. `wrangler tail trzy` w tle — bez treści w logach.

## Performance Considerations

Dłuższa wiadomość systemowa (reguły i przykłady) to kilkaset tokenów więcej na wywołanie; przy limicie 20 uporządkowań dziennie koszt pomijalny. Timeout 20 s bez zmian.

## Migration Notes

Brak zmian w bazie. Plany zapisane przed zmianą mają `position` według starej kolejności i krótkie `next_action` w bezokoliczniku — po usunięciu etykiety pokażą pod tytułem samą frazę; akceptowane, bo znikną z „Dzisiaj” po resecie dnia (F3 z przeglądu planu). Nie przeliczamy ich.

## References

- Archiwum S-01: `context/archive/2026-11-28-first-sorted-day/` (walidator, prompt, dostawca)
- Dziennik testu na produkcji: `context/deployment/deploy-plan.md`, 2026-11-28
- Decyzja B2 przed S-05: `context/research/backlog.md`
- Walidator: `src/lib/proposal.ts:94`; dostawca: `src/lib/ai/openrouter-provider.ts:48`; dzień 4:00: `src/lib/day.ts:26`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Czas i kolejność w kodzie

#### Automated

- [x] 1.1 Testy przechodzą: `npm test` — 89c3649
- [x] 1.2 Linting przechodzi: `npm run lint` — 89c3649
- [x] 1.3 Sprawdzanie typów przechodzi: `npx astro check` — 89c3649
- [x] 1.4 Build przechodzi: `npm run build` — 89c3649

#### Manual

- [x] 1.5 Autor przegląda zmianę w `validateProposal` i potwierdza, że skład „Dzisiaj” i „Później” się nie zmienił (reguły 1 i 7), a zmieniła się tylko kolejność wyświetlania — 89c3649

### Phase 2: Prompt

#### Automated

- [x] 2.1 Testy przechodzą: `npm test` — d9f27b7
- [x] 2.2 Linting przechodzi: `npm run lint` — d9f27b7
- [x] 2.3 Build przechodzi: `npm run build` — d9f27b7
- [x] 2.4 Reguła 6 wymienia godzinę: `grep -c "data i godzina dnia" AGENTS.md` — d9f27b7

#### Manual

- [x] 2.5 Autor czyta wiadomość systemową i potwierdza, że reguły i przykłady są poprawną, naturalną polszczyzną, nie zawierają oceniania (reguła 2), a przykłady „my” brzmią jak partnerstwo, nie jak „pielęgniarskie my” — d9f27b7

### Phase 3: Weryfikacja na produkcji

#### Automated

- [x] 3.1 W PR job `ci` jest zielony — 7918c7f
- [x] 3.2 W PR job `smoke` jest zielony — 7918c7f

#### Manual

- [x] 3.3 Przegląd PR w porcjach zamknięty przed merge'em (lekcja nr 6) — 7918c7f
- [x] 3.4 Zrzut 1 (ok. 23:30): na dziś tylko spanie, „wstać” i „obiad” w „Później” — produkcja 29.11 23:43: dziś tylko „Położyć się spać”, wstanie i obiad w „Później”
- [x] 3.5 Zrzut 2 (dzień): każdy pierwszy krok to jedno zdanie z jedną czynnością, bez „i” i „lub”, różne formy, „my” najwyżej raz — 7918c7f (po #28, 29.11 14:20)
- [x] 3.6 Zrzut 3 (ok. 18:00): raport w „Dzisiaj”, kolejność jak u modelu — 7918c7f (wieczór 29.11; obserwacja: krok raportu prawie kopią przykładu z promptu)
- [x] 3.7 `wrangler tail trzy` w czasie testów nie pokazuje treści zrzutów ani propozycji — 7918c7f
