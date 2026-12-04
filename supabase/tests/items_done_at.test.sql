-- S-05 (new-day-reset), faza 1: trigger items_set_done_at, F1 (filtr statusu źródłowego) i planned_at.
-- Uruchamia `supabase test db` w jobie smoke (tylko CI, bez Dockera w sesji agenta). Wszystko w jednej
-- transakcji zakończonej rollbackiem, więc lokalna baza smoke zostaje czysta.
--
-- Uwagi do czytania:
-- - now() jest stałe w całej transakcji, więc „done_at ≈ now()” sprawdzamy równością done_at = now().
--   Z tego samego powodu „done → done zachowuje done_at” sprawdzamy na wartości wstawionej przy
--   wyłączonym triggerze (2001-01-01), bo ponowne now() dałoby tę samą chwilę i test niczego by nie dowiódł.
-- - Zapytania na danych idą jako rola authenticated z claims użytkownika, czyli przez RLS, jak w items-store.ts.
--   Funkcje pgTAP są wykonywalne przez PUBLIC, a ich tabele tymczasowe pgTAP udostępnia PUBLIC,
--   więc asercje działają także po `set local role authenticated`.
-- - Użytkownika w auth.users i wyłączenie triggera robi rola domyślna (postgres, właściciel public.items).

begin;

create extension if not exists pgtap with schema extensions;

set local search_path = public, extensions;

select plan(13);

-- Dane: użytkownik (minimum kolumn auth.users; reszta ma wartości domyślne albo null).
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values (
  'a1000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'pgtap-done-at@example.test',
  now(),
  now()
);

-- Od tej chwili jak zalogowany użytkownik: auth.uid() czyta sub z request.jwt.claims.
set local role authenticated;
set local request.jwt.claims to '{"sub": "a1000000-0000-4000-8000-000000000001", "role": "authenticated"}';

-- Plan przez create_plan (security invoker, auth.uid()): A, B, C na dziś, D na później.
select lives_ok(
  $$ select public.create_plan(
       'Zrzut testowy pgTAP',
       date '2026-12-04',
       '[
         {"bucket": "today", "title": "A", "next_action": "a", "source_text": "Zrzut", "position": 0},
         {"bucket": "today", "title": "B", "next_action": "b", "source_text": "Zrzut", "position": 1},
         {"bucket": "today", "title": "C", "next_action": "c", "source_text": "Zrzut", "position": 2},
         {"bucket": "later", "title": "D", "next_action": "d", "source_text": "Zrzut", "position": 3}
       ]'::jsonb
     ) $$,
  'create_plan zapisuje plan jako zalogowany użytkownik'
);

-- planned_at: niepusty i jeden dla całego planu (create_plan wstawia w jednej transakcji).
select is(
  (select count(*)::int from public.items where title in ('A', 'B', 'C', 'D') and planned_at is not null),
  4,
  'planned_at jest ustawiony dla wszystkich pozycji planu'
);

select is(
  (select count(distinct planned_at)::int from public.items where title in ('A', 'B', 'C', 'D')),
  1,
  'planned_at jest równy dla całego planu z create_plan'
);

-- active → done: done_at = now().
update public.items set status = 'done' where title = 'A';

select is(
  (select done_at from public.items where title = 'A'),
  now(),
  'active → done ustawia done_at na now()'
);

-- Wartość kontrolna z przeszłości przy wyłączonym triggerze (tylko w tej transakcji).
reset role;
alter table public.items disable trigger items_set_done_at;
update public.items set done_at = timestamptz '2001-01-01 00:00:00+00' where title = 'A';
alter table public.items enable trigger items_set_done_at;
set local role authenticated;

-- done → done: done_at bez zmian.
update public.items set status = 'done' where title = 'A';

select is(
  (select done_at from public.items where title = 'A'),
  timestamptz '2001-01-01 00:00:00+00',
  'done → done zachowuje done_at'
);

-- Ręczna zmiana done_at przy done: wraca wartość sprzed zmiany.
update public.items set done_at = timestamptz '2000-01-01 00:00:00+00' where title = 'A';

select is(
  (select done_at from public.items where title = 'A'),
  timestamptz '2001-01-01 00:00:00+00',
  'ręczna zmiana done_at przy done jest nadpisana poprzednią wartością'
);

-- done → active: done_at = null.
update public.items set status = 'active' where title = 'A';

select is(
  (select done_at from public.items where title = 'A'),
  null::timestamptz,
  'done → active czyści done_at'
);

-- Ręczna zmiana done_at przy active: null.
update public.items set done_at = timestamptz '2000-01-01 00:00:00+00' where title = 'A';

select is(
  (select done_at from public.items where title = 'A'),
  null::timestamptz,
  'ręczna zmiana done_at przy active jest nadpisana na null'
);

-- INSERT: status done z własnym done_at → now(); status active z własnym done_at → null.
insert into public.items (dump_id, bucket, status, title, next_action, source_text, day_key, position, done_at)
select d.id, 'later', 'done', 'E', 'e', 'Zrzut', date '2026-12-04', 4, timestamptz '2000-01-01 00:00:00+00'
from public.dumps as d
where d.user_id = 'a1000000-0000-4000-8000-000000000001';

insert into public.items (dump_id, bucket, status, title, next_action, source_text, day_key, position, done_at)
select d.id, 'later', 'active', 'F', 'f', 'Zrzut', date '2026-12-04', 5, timestamptz '2000-01-01 00:00:00+00'
from public.dumps as d
where d.user_id = 'a1000000-0000-4000-8000-000000000001';

select is(
  (select done_at from public.items where title = 'E'),
  now(),
  'INSERT ze statusem done ustawia done_at na now(), a nie wartość z klienta'
);

select is(
  (select done_at from public.items where title = 'F'),
  null::timestamptz,
  'INSERT ze statusem active ustawia done_at na null'
);

-- F1: kształt zapytania z items-store.ts (filtr statusu źródłowego). B staje się dismissed.
update public.items set status = 'dismissed' where title = 'B';

select results_eq(
  $$ with u as (
       update public.items set status = 'active'
       where id = (select id from public.items where title = 'B') and status in ('active', 'done')
       returning 1
     )
     select count(*)::int from u $$,
  $$ values (0) $$,
  'F1: przełączenie nie wskrzesza pozycji dismissed (0 wierszy)'
);

-- Strażnik (lekcja nr 7): to samo zapytanie na pozycji active zmienia 1 wiersz.
select results_eq(
  $$ with u as (
       update public.items set status = 'active'
       where id = (select id from public.items where title = 'C') and status in ('active', 'done')
       returning 1
     )
     select count(*)::int from u $$,
  $$ values (1) $$,
  'strażnik F1: to samo zapytanie na pozycji active zmienia 1 wiersz'
);

select is(
  (select status from public.items where title = 'B'),
  'dismissed',
  'pozycja dismissed pozostaje dismissed'
);

select * from finish();

rollback;
