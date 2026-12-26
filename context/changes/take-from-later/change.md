---
change_id: take-from-later
title: Zmienianie planu w ciągu dnia (S-12)
status: implementing
created: 2026-12-26
updated: 2026-12-26
---

FR-021. Odpowiedź na uwagę 2 z raportu testerki z telefonu (26.12.2026): sprawa dodana w ciągu dnia zastępowała cały plan.

## Plan (zaakceptowany przez autora 26.12.2026)

1. **Baza, jedna migracja:** plan to wszystkie sprawy „na dziś” danego dnia, z dowolnego zrzutu. Limitu trzech pilnuje też baza, dla całego dnia. Sprawy z zastąpionych planów dostają oznaczenie „Później”.
2. **PR 1, dokładanie z „Wpisz”:** propozycja pokazuje sprawy, które już są w planie. Gdy jest miejsce, nowa dołącza. Gdy nie ma, czeka w „Później”, a „Na dziś” pyta, którą odłożyć.
3. **PR 2, przyciski na „Dzisiaj”:** „Na później”, „Na dziś” i „Cofnij”, bez nowej migracji.
4. **Zabezpieczenia:** gdy plan zmienił się na innym urządzeniu, zapis odmawia i pokazuje aktualny. Testy SQL, smoke i klikania.

**Nie wchodzi:** zmiana limitu trzech, dane do AI (bez nowej zgody), przeciąganie i zmiana kolejności.

**Decyzja autora (26.12):** zrobiona sprawa schodzi z listy i robi miejsce nowej. Zostaje zrobiona, widać ją w historii.

## Jak działa zapis

| Krok             | Kto                        | Co                                                                                       |
| ---------------- | -------------------------- | ---------------------------------------------------------------------------------------- |
| 1. Propozycja    | przeglądarka               | łączy nowe sprawy z planem (`mergeIntoPlan`)                                             |
| 2. „Biorę to”    | przeglądarka               | wysyła nowe sprawy, plan, który widziała (`seen`, `done`), i co z niego zostaje (`keep`) |
| 3. Sprawdzenie   | serwer (`plan-service.ts`) | limit 3, potwierdzenie terminu, czy plan jest ten sam                                    |
| 4. Zapis         | baza (`change_plan`)       | blokada, drugi raz limit i zgodność planu, potem wszystko albo nic                       |
| Plan się zmienił | serwer lub baza            | 409 `plan_changed`; ekran pokazuje aktualny plan, wpisany tekst zostaje                  |

Porównanie z SQL: to `update … where wersja = ta, którą czytałem`, tylko wersją jest zestaw spraw w planie.

## Teksty

| Miejsce                       | Tekst                                                         |
| ----------------------------- | ------------------------------------------------------------- |
| sprawa z planu w propozycji   | Już w planie                                                  |
| brak miejsca                  | Na dziś są już trzy. Wybierz „Na dziś”, żeby którąś zamienić. |
| brak miejsca, przy „Biorę to” | Na dziś są już trzy. W „Później” czeka: „X”.                  |
| zrobiona robi miejsce         | Zrobione schodzi z listy i robi miejsce: „X”.                 |
| same powtórzenia              | Nie widzę tu nowych spraw. Plan na dziś zostaje bez zmian.    |
| usunięte                      | Ten plan zastąpi obecny…                                      |

## PR 2: przyciski na „Dzisiaj”

| Ruch                           | Co się dzieje                                                        |
| ------------------------------ | -------------------------------------------------------------------- |
| „Na później” przy sprawie      | schodzi z planu; termin na dziś lub miniony najpierw pyta (reguła 7) |
| „Na dziś”, jest miejsce        | wchodzi na koniec planu                                              |
| „Na dziś”, trzy, jedna gotowa  | zrobiona schodzi i robi miejsce, pasek o tym mówi                    |
| „Na dziś”, trzy do zrobienia   | pyta, którą odłożyć; nowa wchodzi na jej miejsce                     |
| „Cofnij”                       | zapisuje plan sprzed ruchu, z tą samą kolejnością                    |
| plan zmienił się gdzie indziej | nic nie zapisuje, wczytuje aktualny plan i mówi o tym                |

- Zapis idzie od razu po kliknięciu, tak jak odhaczanie: to wybór człowieka, a nie propozycja AI (reguła 3).
- Po zapisie strona wczytuje się od nowa. Nagłówek, etap dnia, terminy, „Później” i kartę z wczoraj liczy serwer, więc przeglądarka nie zgaduje drugi raz. Miejsce na stronie, otwarte „Później” i pasek z „Cofnij” wracają.
- Zrobiona sprawa nie ma „Na później”: przy braku miejsca i tak ustępuje sama.

| Miejsce                  | Tekst                                          |
| ------------------------ | ---------------------------------------------- |
| po „Na później”          | Przeniesione do „Później”                      |
| po odłożeniu terminu     | Odłożone do „Z terminem na dziś”               |
| po „Na dziś”             | Przeniesione na dziś                           |
| zrobiona zrobiła miejsce | Przeniesione na dziś. Zrobione robi miejsce.   |
| po „Cofnij”              | Cofnięte                                       |
| plan zmieniony           | Plan zmienił się w międzyczasie. Oto aktualny. |

## Ustalenia

- Nowa sprawa z tym samym tytułem i datą co sprawa do zrobienia w planie nie pojawia się drugi raz.
- `change_plan` działa też bez zrzutu, więc przyciski z PR 2 użyją tej samej funkcji.
- `create_plan` zostaje na czas wdrożenia, bo woła je stary kod. Usunie je osobna migracja.
- Strona otwarta przed wdrożeniem nie zna planu: zapisze tylko, gdy planu nie ma. Inaczej prosi o odświeżenie.
- Kopia planu w szkicu (`plan_id`) to dane niezaufane: przy starcie strony porównywana z planem z serwera.

- Sprawa, która czeka tylko z braku miejsca (`waiting`), wchodzi na dziś, gdy miejsce się zwolni. Odłożona ręcznie zostaje odłożona.
- Odhaczenie albo odznaczenie na innym urządzeniu też liczy się jako zmiana planu.
- Własny wybór bez AI, dołączony do planu, nie ma koloru ani nagłówka propozycji AI.

## Przegląd przed PR (Sonnet 5.6, 26.12.2026)

Poprawione: czekająca sprawa nie wracała na dziś (także w karcie otwartej od wczoraj), odznaczona gdzie indziej sprawa schodziła z listy bez słowa, komunikaty poza ekranem telefonu, luki w testach.

Ponowny przegląd poprawek: sprawa z terminem odłożona świadomie wracała na dziś po zmianie planu, długie tytuły chowały się w zdaniu przy „Biorę to”, a przycisk z fokusem klawiatury pod paskiem. Wszystkie trzy poprawione.

Zostaje świadomie:

- **Sprawa odłożona z planu trafia do modelu jako tytuł z „Później”**, jak każda inna z tej listy. Wpisana drugi raz może więc zostać pominięta przez AI. „Na dziś” na stronie „Dzisiaj” daje PR 2.
- **Testy nie obejmują przeniesienia starych danych i blokady przy dwóch zapisach naraz.** Przeniesienie sprawdzone skryptem na losowych danych (275 dni, plany bez zmian), blokada tylko w kodzie.

### PR 2 (Sonnet 5.6, 26.12.2026)

Poprawione:

- **Sprawa znikała ze strony:** wpisana jeszcze raz po odhaczeniu i odłożona nie była widoczna nigdzie, bo zasłaniała ją zrobiona kopia z planu. Teraz zrobiona zasłania tylko starsze kopie.
- **„Cofnij” przy błędzie zapisu:** nieudane cofnięcie zostawia przycisk, a nieudany ruch nie pokazuje „Cofnij” z wcześniejszego odhaczenia.
- **Fokus klawiatury** wraca po zamknięciu okna (także na „Wpisz”) i po nieudanym ruchu.
- W trakcie przenoszenia nie da się odhaczyć innej sprawy, a „Plan zmienił się…” ma ikonę ostrzeżenia.

Zostaje świadomie:

- Sprawa odhaczona na innym urządzeniu i wzięta „Na dziś” ze starej karty wchodzi do planu jako zrobiona. Widać to od razu i działa „Cofnij”.
- „Na dziś” i „Cofnij” przy pustym planie: następnego dnia nie ma karty „Z wczoraj”, a sprawy są w „Później”.
- Ta sama sprawa wpisana dwa razy: gdy odhaczysz starszą, nowsza kopia może wrócić do „Później” albo „Z terminem na dziś”, choć obie powstały przed odhaczeniem. Rzadkie i w bezpieczną stronę: nic nie znika. Pełna poprawka porównuje z `done_at`; do rozważenia przy S-25.
- Na komputerze pusty dzień nie pokazuje „Plan zmienił się…”, tylko „Na dziś nie masz jeszcze planu”.

## Migracja na produkcji (autor, przed merge'em PR 1)

1. Supabase → projekt Trzy → **SQL Editor** → **New query**.
2. Wklej cały plik `supabase/migrations/20261226150000_plan_across_dumps.sql` i kliknij **Run**.
3. W nowym zapytaniu uruchom kontrolę. Wynik ma być `true` i `0`:

```sql
select
  to_regprocedure('public.change_plan(date, uuid[], jsonb, text, jsonb)') is not null as funkcja_jest,
  (select count(*) from (
     select 1 from public.items
     where bucket = 'today' and status in ('active', 'done')
     group by user_id, day_key having count(*) > 3
   ) as za_duzo) as dni_ponad_trzy;
```

## Test autora na iPhonie

- [ ] Mając plan z jedną lub dwiema sprawami, dopisz nową: po „Biorę to” stare zostają, nowa dołącza.
- [ ] Przy trzech sprawach dopisz czwartą: czeka w „Później”, a „Na dziś” pyta, którą odłożyć.
- [ ] Odhacz jedną z trzech i dopisz nową: zrobiona schodzi z listy, nowa wchodzi, a zrobioną widać w historii.
- [ ] „Dzisiaj”: „Na później” przy sprawie, potem „Cofnij”. Sprawa wraca na to samo miejsce.
- [ ] Otwórz „Później” i weź sprawę „Na dziś” przy pełnym planie: pytanie, którą odłożyć. Po ruchu strona nie skacze na górę.
- [ ] Oba motywy są czytelne, a „Już w planie” od razu widać.
