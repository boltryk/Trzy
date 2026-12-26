-- S-12 (FR-021): funkcja change_plan i nowa definicja planu dnia (sprawy z różnych zrzutów).
-- Uruchamia `supabase test db` w jobie smoke (tylko CI). Jedna transakcja zakończona rollbackiem.
--
-- Uwagi do czytania:
-- - Dzień testu D = 2026-12-26. Użytkownik 1: plan z dwóch zrzutów (A aktywna, B zrobiona) i „Później” (L).
--   Użytkownik 2: jedna pozycja na dziś, której użytkownik 1 nie może ruszyć.
-- - Dwóch równoległych zapisów pgTAP w jednej transakcji nie sprawdzi; odmowę przy nieaktualnym planie tak.
-- - throws_ok z jawnym errmsg null::text: sprawdzamy sam kod błędu.

begin;

create extension if not exists pgtap with schema extensions;

set local search_path = public, extensions;

select plan(27);

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('a3000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'pgtap-change-1@example.test', now(), now()),
  ('a3000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'pgtap-change-2@example.test', now(), now());

set local role authenticated;

set local request.jwt.claims to '{"sub": "a3000000-0000-4000-8000-000000000002", "role": "authenticated"}';

insert into public.dumps (id, content) values ('d3000000-0000-4000-8000-000000000009', 'Zrzut U2');
insert into public.items (id, dump_id, bucket, status, title, next_action, source_text, day_key, position)
values ('b3000000-0000-4000-8000-000000000009', 'd3000000-0000-4000-8000-000000000009', 'today', 'active',
        'Obca', 'o', 'Zrzut', date '2026-12-26', 0);

set local request.jwt.claims to '{"sub": "a3000000-0000-4000-8000-000000000001", "role": "authenticated"}';

insert into public.dumps (id, content)
values
  ('d3000000-0000-4000-8000-000000000001', 'Zrzut rano'),
  ('d3000000-0000-4000-8000-000000000002', 'Zrzut później');
insert into public.items (id, dump_id, bucket, status, title, next_action, source_text, day_key, position, planned_at)
values
  ('b3000000-0000-4000-8000-00000000000a', 'd3000000-0000-4000-8000-000000000001', 'today', 'active',
   'A', 'a', 'Zrzut', date '2026-12-26', 0, timestamptz '2020-01-01 08:00:00+00'),
  ('b3000000-0000-4000-8000-00000000000b', 'd3000000-0000-4000-8000-000000000002', 'today', 'done',
   'B', 'b', 'Zrzut', date '2026-12-26', 1, timestamptz '2020-01-01 09:00:00+00'),
  ('b3000000-0000-4000-8000-00000000000c', 'd3000000-0000-4000-8000-000000000001', 'later', 'active',
   'L', 'l', 'Zrzut', date '2026-12-20', 0, timestamptz '2020-01-01 08:00:00+00'),
  ('b3000000-0000-4000-8000-00000000000d', 'd3000000-0000-4000-8000-000000000001', 'later', 'dismissed',
   'X', 'x', 'Zrzut', date '2026-12-26', 1, timestamptz '2020-01-01 08:00:00+00');

create temporary view plan_now as
  select title, position from public.items
  where day_key = date '2026-12-26' and bucket = 'today' and status in ('active', 'done');

-- Strażnik danych: plan składa się z pozycji dwóch zrzutów.
select results_eq(
  $$ select title from plan_now order by position $$,
  array['A', 'B'],
  'strażnik: plan ma sprawy z dwóch zrzutów'
);

-- 22023: zły kształt i reguła 1 dla całego dnia.
select throws_ok(
  $$ select public.change_plan(date '2026-12-26', '{}'::uuid[], '{}'::jsonb) $$,
  '22023'::char(5), null::text, 'plan docelowy nie jest tablicą → 22023'
);

select throws_ok(
  $$ select public.change_plan(date '2026-12-26', '{}'::uuid[], '[]'::jsonb, 'Sam zrzut') $$,
  '22023'::char(5), null::text, 'zrzut bez pozycji → 22023'
);

select throws_ok(
  $$ select public.change_plan(date '2026-12-26', '{}'::uuid[], '[]'::jsonb, 'Zrzut', '[]'::jsonb) $$,
  '22023'::char(5), null::text, 'pusta tablica nowych pozycji → 22023'
);

select throws_ok(
  $$ select public.change_plan(
       date '2026-12-26',
       array['b3000000-0000-4000-8000-00000000000a', 'b3000000-0000-4000-8000-00000000000b']::uuid[],
       '[{"id": "b3000000-0000-4000-8000-00000000000a", "position": 0},
         {"id": "b3000000-0000-4000-8000-00000000000a", "position": 1}]'::jsonb) $$,
  '22023'::char(5), null::text, 'powtórzone id → 22023'
);

select throws_ok(
  $$ select public.change_plan(
       date '2026-12-26',
       array['b3000000-0000-4000-8000-00000000000a', 'b3000000-0000-4000-8000-00000000000b']::uuid[],
       '[{"id": "b3000000-0000-4000-8000-00000000000a", "position": 0},
         {"id": "b3000000-0000-4000-8000-00000000000b", "position": 1}]'::jsonb,
       'Dwie nowe',
       '[{"bucket": "today", "title": "N1", "next_action": "n", "source_text": "nowe", "position": 2},
         {"bucket": "today", "title": "N2", "next_action": "n", "source_text": "nowe", "position": 3}]'::jsonb) $$,
  '22023'::char(5), null::text, 'dwie z planu i dwie nowe na dziś → 22023 (reguła 1)'
);

-- 55000: plan, który widział użytkownik, to nie ten z bazy.
select throws_ok(
  $$ select public.change_plan(
       date '2026-12-26',
       array['b3000000-0000-4000-8000-00000000000a']::uuid[],
       '[{"id": "b3000000-0000-4000-8000-00000000000a", "position": 0}]'::jsonb) $$,
  '55000'::char(5), null::text, 'ekran nie widział jednej sprawy z planu → 55000'
);

select throws_ok(
  $$ select public.change_plan(date '2026-12-27',
       array['b3000000-0000-4000-8000-00000000000a', 'b3000000-0000-4000-8000-00000000000b']::uuid[],
       '[]'::jsonb) $$,
  '55000'::char(5), null::text, 'ten sam plan, ale zaczął się nowy dzień → 55000'
);

-- P0002: cudza i odrzucona.
select throws_ok(
  $$ select public.change_plan(
       date '2026-12-26',
       array['b3000000-0000-4000-8000-00000000000a', 'b3000000-0000-4000-8000-00000000000b']::uuid[],
       '[{"id": "b3000000-0000-4000-8000-000000000009", "position": 0}]'::jsonb) $$,
  'P0002'::char(5), null::text, 'cudza pozycja → P0002'
);

select throws_ok(
  $$ select public.change_plan(
       date '2026-12-26',
       array['b3000000-0000-4000-8000-00000000000a', 'b3000000-0000-4000-8000-00000000000b']::uuid[],
       '[{"id": "b3000000-0000-4000-8000-00000000000d", "position": 0}]'::jsonb) $$,
  'P0002'::char(5), null::text, 'pozycja w innym statusie niż active/done → P0002'
);

select results_eq(
  $$ select title from plan_now order by position $$,
  array['A', 'B'],
  'po odmowach plan jest bez zmian'
);

select is((select count(*)::int from public.dumps), 2, 'po odmowach nie ma nowego zrzutu');

-- Dokładanie: A i B zostają, dochodzi nowa i jedna na później.
select isnt(
  public.change_plan(
    date '2026-12-26',
    array['b3000000-0000-4000-8000-00000000000b', 'b3000000-0000-4000-8000-00000000000a']::uuid[],
    '[{"id": "b3000000-0000-4000-8000-00000000000a", "position": 0},
      {"id": "b3000000-0000-4000-8000-00000000000b", "position": 1}]'::jsonb,
    'Kawa, książki',
    '[{"bucket": "today", "title": "Kawa", "next_action": "k", "source_text": "Kawa", "position": 2},
      {"bucket": "later", "title": "Książki", "next_action": "k", "source_text": "książki", "position": 0}]'::jsonb
  ),
  null::uuid,
  'dokładanie z nowego zrzutu zwraca jego id (kolejność p_seen nie ma znaczenia)'
);

select results_eq(
  $$ select title from plan_now order by position $$,
  array['A', 'B', 'Kawa'],
  'nowa sprawa dołącza, reszta stoi na miejscu'
);

select is(
  (select planned_at from public.items where title = 'A'),
  timestamptz '2020-01-01 08:00:00+00',
  'sprawa, która była w planie, zachowuje planned_at'
);

select is((select bucket from public.items where title = 'Książki'), 'later', 'reszta zrzutu jest w „Później”');

-- Zamiana ze sprawą z „Później”: B schodzi, L wchodzi na jej miejsce.
select is(
  public.change_plan(
    date '2026-12-26',
    array(select it.id from public.items as it join plan_now as p using (title)),
    (select jsonb_agg(jsonb_build_object('id', it.id, 'position', case it.title when 'L' then 1 else it.position end))
     from public.items as it where it.title in ('A', 'Kawa', 'L'))
  ),
  null::uuid,
  'zmiana bez zrzutu zwraca null'
);

select results_eq(
  $$ select title from plan_now order by position $$,
  array['A', 'L', 'Kawa'],
  'zamiana: L jest na miejscu B'
);

select results_eq(
  $$ select bucket, status, day_key from public.items where title = 'B' $$,
  $$ values ('later'::text, 'done'::text, date '2026-12-26') $$,
  'zrobiona sprawa schodzi z listy i dalej jest zrobiona'
);

select is((select pick_count from public.items where title = 'L'), 1, 'wzięta z innego dnia: pick_count + 1');

select is((select count(*)::int from public.dumps), 3, 'zmiana bez zrzutu nie dodaje zrzutu');

-- Odłożenie całego planu.
select lives_ok(
  $$ select public.change_plan(
       date '2026-12-26', array(select it.id from public.items as it join plan_now as p using (title)), '[]'::jsonb) $$,
  'pusty plan docelowy: wszystko odłożone'
);

select is((select count(*)::int from plan_now), 0, 'plan jest pusty');

-- create_plan (kod sprzed S-12) dalej zastępuje plan dnia.
select public.create_plan('Pierwszy', date '2026-12-26',
  '[{"bucket": "today", "title": "P1", "next_action": "p", "source_text": "Pierwszy", "position": 0}]'::jsonb);
select public.create_plan('Drugi', date '2026-12-26',
  '[{"bucket": "today", "title": "P2", "next_action": "p", "source_text": "Drugi", "position": 0}]'::jsonb);

select results_eq(
  $$ select title from plan_now order by position $$,
  array['P2'],
  'create_plan: drugi plan zastępuje pierwszy'
);

select is((select bucket from public.items where title = 'P1'), 'later', 'create_plan: poprzednia sprawa jest w „Później”');

-- 42501: brak użytkownika w claims.
set local request.jwt.claims to '{"role": "authenticated"}';

select throws_ok(
  $$ select public.change_plan(date '2026-12-26', '{}'::uuid[], '[]'::jsonb) $$,
  '42501'::char(5), null::text, 'brak zalogowanego użytkownika → 42501'
);

-- Strażnik izolacji: pozycja użytkownika 2 jest nietknięta.
set local request.jwt.claims to '{"sub": "a3000000-0000-4000-8000-000000000002", "role": "authenticated"}';

select results_eq(
  $$ select title, bucket from public.items $$,
  $$ values ('Obca'::text, 'today'::text) $$,
  'pozycja innego użytkownika bez zmian'
);

select * from finish();

rollback;
