-- S-05 (new-day-reset), faza 3: funkcja take_for_today („Weź na dziś”).
-- Uruchamia `supabase test db` w jobie smoke (tylko CI). Jedna transakcja zakończona rollbackiem.
--
-- Uwagi do czytania:
-- - Dane wstawiamy wprost (stałe id, created_at i planned_at z 2020 r.), a nie przez create_plan:
--   now() jest stałe w transakcji, więc plany z create_plan miałyby ten sam planned_at i kolejność
--   „najnowszy plan” zależałaby od losowego dump_id. Wstawienia idą jako zalogowany użytkownik (RLS).
-- - Dzień testu D = 2026-12-10. Użytkownik 1: stary plan (D-3) i ostatni plan sprzed dnia (D-1).
--   Użytkownik 2: plan z D-1 i plan dnia D tylko z pozycją „later” (najnowszy plan bez pozycji today).
-- - throws_ok z jawnym errmsg null::text: sprawdzamy sam kod błędu.

begin;

create extension if not exists pgtap with schema extensions;

set local search_path = public, extensions;

select plan(19);

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  (
    'a2000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'pgtap-take-1@example.test',
    now(),
    now()
  ),
  (
    'a2000000-0000-4000-8000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'pgtap-take-2@example.test',
    now(),
    now()
  );

set local role authenticated;

-- Użytkownik 2: ostatni plan sprzed dnia (D-1) z dwiema pozycjami i plan dnia D tylko z „later”.
set local request.jwt.claims to '{"sub": "a2000000-0000-4000-8000-000000000002", "role": "authenticated"}';

insert into public.dumps (id, content, created_at)
values
  ('d2000000-0000-4000-8000-000000000009', 'Zrzut U2 wczoraj', timestamptz '2020-01-09 08:00:00+00'),
  ('d2000000-0000-4000-8000-000000000008', 'Zrzut U2 dziś', timestamptz '2020-01-10 08:00:00+00');

insert into public.items (id, dump_id, bucket, status, title, next_action, source_text, day_key, position, created_at, planned_at)
values
  ('b2000000-0000-4000-8000-000000000091', 'd2000000-0000-4000-8000-000000000009', 'today', 'active',
   'Obcy', 'o', 'Zrzut', date '2026-12-09', 0, timestamptz '2020-01-09 08:00:00+00', timestamptz '2020-01-09 08:00:00+00'),
  ('b2000000-0000-4000-8000-000000000092', 'd2000000-0000-4000-8000-000000000009', 'today', 'active',
   'Obcy 2', 'o', 'Zrzut', date '2026-12-09', 1, timestamptz '2020-01-09 08:00:00+00', timestamptz '2020-01-09 08:00:00+00'),
  ('b2000000-0000-4000-8000-000000000081', 'd2000000-0000-4000-8000-000000000008', 'later', 'active',
   'Tylko później', 'p', 'Zrzut', date '2026-12-10', 0, timestamptz '2020-01-10 08:00:00+00', timestamptz '2020-01-10 08:00:00+00');

-- Użytkownik 1: stary plan (D-3) i ostatni plan sprzed dnia (D-1): K1, K2, K3 aktywne, Z zrobiona, L „later”.
set local request.jwt.claims to '{"sub": "a2000000-0000-4000-8000-000000000001", "role": "authenticated"}';

insert into public.dumps (id, content, created_at)
values
  ('d2000000-0000-4000-8000-000000000001', 'Zrzut U1 stary', timestamptz '2020-01-07 08:00:00+00'),
  ('d2000000-0000-4000-8000-000000000002', 'Zrzut U1 wczoraj', timestamptz '2020-01-09 08:00:00+00');

insert into public.items (id, dump_id, bucket, status, title, next_action, source_text, day_key, position, created_at, planned_at)
values
  ('b2000000-0000-4000-8000-000000000011', 'd2000000-0000-4000-8000-000000000001', 'today', 'active',
   'Stary', 's', 'Zrzut', date '2026-12-07', 0, timestamptz '2020-01-07 08:00:00+00', timestamptz '2020-01-07 08:00:00+00'),
  ('b2000000-0000-4000-8000-000000000021', 'd2000000-0000-4000-8000-000000000002', 'today', 'active',
   'K1', 'k', 'Zrzut', date '2026-12-09', 0, timestamptz '2020-01-09 08:00:00+00', timestamptz '2020-01-09 08:00:00+00'),
  ('b2000000-0000-4000-8000-000000000022', 'd2000000-0000-4000-8000-000000000002', 'today', 'active',
   'K2', 'k', 'Zrzut', date '2026-12-09', 1, timestamptz '2020-01-09 08:00:00+00', timestamptz '2020-01-09 08:00:00+00'),
  ('b2000000-0000-4000-8000-000000000023', 'd2000000-0000-4000-8000-000000000002', 'today', 'active',
   'K3', 'k', 'Zrzut', date '2026-12-09', 2, timestamptz '2020-01-09 08:00:00+00', timestamptz '2020-01-09 08:00:00+00'),
  ('b2000000-0000-4000-8000-000000000024', 'd2000000-0000-4000-8000-000000000002', 'today', 'done',
   'Z', 'z', 'Zrzut', date '2026-12-09', 3, timestamptz '2020-01-09 08:00:00+00', timestamptz '2020-01-09 08:00:00+00'),
  ('b2000000-0000-4000-8000-000000000025', 'd2000000-0000-4000-8000-000000000002', 'later', 'active',
   'L', 'l', 'Zrzut', date '2026-12-09', 4, timestamptz '2020-01-09 08:00:00+00', timestamptz '2020-01-09 08:00:00+00');

-- Strażnik danych: RLS pokazuje użytkownikowi 1 tylko jego 6 pozycji.
select is(
  (select count(*)::int from public.items),
  6,
  'użytkownik 1 widzi tylko swoje pozycje'
);

-- 22023: 4 id, duplikat, pusta lista.
select throws_ok(
  $$ select public.take_for_today(array[
       'b2000000-0000-4000-8000-000000000021', 'b2000000-0000-4000-8000-000000000022',
       'b2000000-0000-4000-8000-000000000023', 'b2000000-0000-4000-8000-000000000025'
     ]::uuid[], date '2026-12-10') $$,
  '22023'::char(5),
  null::text,
  '4 id → 22023 (reguła 1)'
);

select throws_ok(
  $$ select public.take_for_today(array[
       'b2000000-0000-4000-8000-000000000021', 'b2000000-0000-4000-8000-000000000021'
     ]::uuid[], date '2026-12-10') $$,
  '22023'::char(5),
  null::text,
  'powtórzone id → 22023'
);

select throws_ok(
  $$ select public.take_for_today('{}'::uuid[], date '2026-12-10') $$,
  '22023'::char(5),
  null::text,
  'pusta lista → 22023'
);

-- P0002: zrobiona, „later”, ze starszego planu, cudza.
select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000024']::uuid[], date '2026-12-10') $$,
  'P0002'::char(5),
  null::text,
  'pozycja zrobiona → P0002'
);

select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000025']::uuid[], date '2026-12-10') $$,
  'P0002'::char(5),
  null::text,
  'pozycja z „later” → P0002'
);

select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000011']::uuid[], date '2026-12-10') $$,
  'P0002'::char(5),
  null::text,
  'pozycja ze starszego (nie ostatniego) planu → P0002'
);

select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000091']::uuid[], date '2026-12-10') $$,
  'P0002'::char(5),
  null::text,
  'id innego użytkownika → P0002'
);

-- Sukces: 2 z 3 kandydatów.
select is(
  public.take_for_today(
    array['b2000000-0000-4000-8000-000000000021', 'b2000000-0000-4000-8000-000000000022']::uuid[],
    date '2026-12-10'
  ),
  2,
  'Weź na dziś: 2 z 3 kandydatów → zwraca 2'
);

select is(
  (
    select count(*)::int from public.items
    where title in ('K1', 'K2') and day_key = date '2026-12-10' and pick_count = 1 and planned_at > created_at
  ),
  2,
  'wzięte pozycje mają dzień D, pick_count = 1 i planned_at > created_at'
);

select is(
  (select day_key from public.items where title = 'K3'),
  date '2026-12-09',
  'trzecia pozycja zostaje na wczoraj'
);

-- 55000: dziś jest już plan z pozycją (K1, K2), a K3 dalej jest kandydatem z ostatniego planu.
select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000023']::uuid[], date '2026-12-10') $$,
  '55000'::char(5),
  null::text,
  'plan dnia z pozycją → 55000'
);

-- Ponowne wzięcie tego samego id: nie jest już w ostatnim planie sprzed dnia.
select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000021']::uuid[], date '2026-12-10') $$,
  'P0002'::char(5),
  null::text,
  'ponowne wzięcie tego samego id → P0002'
);

-- 42501: brak użytkownika w claims.
set local request.jwt.claims to '{"role": "authenticated"}';

select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000023']::uuid[], date '2026-12-10') $$,
  '42501'::char(5),
  null::text,
  'brak zalogowanego użytkownika → 42501'
);

-- Użytkownik 2. Strażnik do „cudzego id”: to samo id u właściciela przechodzi, a najnowszy plan dnia D
-- (tylko „later”) nie blokuje.
set local request.jwt.claims to '{"sub": "a2000000-0000-4000-8000-000000000002", "role": "authenticated"}';

select is(
  public.take_for_today(array['b2000000-0000-4000-8000-000000000091']::uuid[], date '2026-12-10'),
  1,
  'strażnik: właściciel bierze to samo id; plan dnia bez pozycji today nie blokuje'
);

select is(
  (select day_key from public.items where id = 'b2000000-0000-4000-8000-000000000091'),
  date '2026-12-10',
  'pozycja właściciela ma dzień D'
);

select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000091']::uuid[], date '2026-12-10') $$,
  'P0002'::char(5),
  null::text,
  'ponowne wzięcie u właściciela → P0002'
);

-- S-12: plan dnia łączy zrzuty. Najnowszy zrzut dnia D ma tylko „później”, a sprawa na dziś jest ze starszego.
insert into public.dumps (id, content, created_at)
values ('d2000000-0000-4000-8000-000000000007', 'Zrzut U2 najnowszy', timestamptz '2040-01-10 09:00:00+00');

insert into public.items (id, dump_id, bucket, status, title, next_action, source_text, day_key, position, created_at, planned_at)
values
  ('b2000000-0000-4000-8000-000000000071', 'd2000000-0000-4000-8000-000000000007', 'later', 'active',
   'Najnowsza później', 'p', 'Zrzut', date '2026-12-10', 0, timestamptz '2040-01-10 09:00:00+00', timestamptz '2040-01-10 09:00:00+00');

select throws_ok(
  $$ select public.take_for_today(array['b2000000-0000-4000-8000-000000000092']::uuid[], date '2026-12-10') $$,
  '55000'::char(5),
  null::text,
  'plan ze starszego zrzutu też blokuje (reguła 1 dla całego dnia)'
);

-- Dzień później kandydatami są sprawy z planu dnia D z obu zrzutów naraz.
update public.items set bucket = 'today', position = 1 where id = 'b2000000-0000-4000-8000-000000000071';

select is(
  public.take_for_today(
    array['b2000000-0000-4000-8000-000000000091', 'b2000000-0000-4000-8000-000000000071']::uuid[],
    date '2026-12-11'
  ),
  2,
  'kontynuacja bierze sprawy z dwóch zrzutów jednego dnia'
);

select * from finish();

rollback;
