---
change_id: adjust-proposal
title: Poprawianie propozycji przed „Biorę to” (S-02)
status: implemented
created: 2026-12-24
updated: 2026-12-24
---

FR-007 i FR-008 z `context/foundation/prd.md`, reguły 1, 3 i 7 z `AGENTS.md`.

## Plan (zaakceptowany przez autora 24.12.2026, wariant B)

1. **Ekran:** „Na później” przy sprawach na dziś, „Na dziś” przy sprawach z „Później”. Zmiany są w szkicu, zapis dalej tylko po „Biorę to”.
2. **Pełne „Dzisiaj” (wariant B):** aplikacja od razu pyta „Którą sprawę odłożyć?” i zamienia sprawy miejscami.
3. **Termin na dziś albo miniony:** okno „Odłożyć mimo terminu?”. Po „Biorę to” sprawa jest widoczna w „Z terminem na dziś”.
4. **Serwer:** nie zmienia podziału użytkownika. Odmawia przy ponad 3 sprawach na dziś (422) i przy odłożonym terminie bez potwierdzenia (409).
5. **Nie wchodzi:** przeciąganie (S-17), zmiana kolejności, edycja treści, migracja, zmiana danych dla AI.

## Decyzje w trakcie

- Reguły są w jednym pliku (`src/lib/adjust-proposal.ts`), używanym przez ekran i serwer, więc nie ma lustra do pilnowania.
- Potwierdzenie to pole `later_confirmed` w pozycji. Przyjmuje je tylko `/api/plan`; z odpowiedzi modelu jest usuwane (reguła 3), do bazy nie trafia.
- Wyjątek od pytania: gdy „Dzisiaj” wypełniają trzy sprawy z terminem na dziś, kolejne takie idą do „Później” bez pytania, bo nie mają gdzie się zmieścić (reguła 1 przed 7). Po „Biorę to” też są w „Z terminem na dziś”.
- Powrót sprawy na dziś kasuje potwierdzenie: następne odłożenie zapyta od nowa.
- Odłożona sprawa jest pierwsza w „Później”, a pod „Dzisiaj” pojawia się zdanie, dokąd trafiła. Fokus wraca na nagłówek „Dzisiaj” bez przewijania.
- Zmiana zachowania API: wcześniej `/api/plan` po cichu obcinał nadmiar i przywracał pilny termin na dziś. Teraz odmawia, bo ciche przestawienie zmieniałoby decyzję człowieka.
