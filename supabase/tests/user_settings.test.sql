-- B3 (day-start-setting): RLS, zakres godzin i kaskada tabeli user_settings.
-- Uruchamia `supabase test db` w jobie smoke (tylko CI). Jedna transakcja z rollbackiem.
-- Zapytania idą jako rola authenticated z claims użytkownika, czyli przez RLS, jak w settings-store.ts.

begin;

create extension if not exists pgtap with schema extensions;

set local search_path = public, extensions;

select plan(11);

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('b3000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'pgtap-settings-a@example.test', now(), now()),
  ('b3000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'pgtap-settings-b@example.test', now(), now());

-- Użytkownik A zapisuje i zmienia swoje ustawienie.
set local role authenticated;
set local request.jwt.claims to '{"sub": "b3000000-0000-4000-8000-000000000001", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.user_settings (user_id, day_start, not_before)
     values ('b3000000-0000-4000-8000-000000000001', 6, date '2026-12-25') $$,
  'A zapisuje swoje ustawienie'
);

select lives_ok(
  $$ insert into public.user_settings (user_id, day_start, not_before)
     values ('b3000000-0000-4000-8000-000000000001', 0, date '2026-12-26')
     on conflict (user_id) do update set day_start = excluded.day_start, not_before = excluded.not_before $$,
  'ponowny zapis (upsert, jak w settings-store.ts) zmienia ten sam wiersz; 0:00 jest dozwolone'
);

select results_eq(
  $$ select day_start::int, not_before from public.user_settings $$,
  $$ values (0, date '2026-12-26') $$,
  'A widzi jeden wiersz z nową godziną'
);

select throws_ok(
  $$ update public.user_settings set day_start = 9 $$,
  '23514',
  null,
  'godzina późniejsza niż 8:00 jest odrzucana'
);

select throws_ok(
  $$ update public.user_settings set day_start = -1 $$,
  '23514',
  null,
  'godzina ujemna jest odrzucana'
);

select throws_ok(
  $$ insert into public.user_settings (user_id, day_start, not_before)
     values ('b3000000-0000-4000-8000-000000000002', 6, date '2026-12-25') $$,
  '42501',
  null,
  'A nie zapisze ustawienia za B'
);

-- Użytkownik B nie widzi i nie zmienia ustawienia A.
set local request.jwt.claims to '{"sub": "b3000000-0000-4000-8000-000000000002", "role": "authenticated"}';

select is_empty($$ select 1 from public.user_settings $$, 'B nie widzi ustawienia A');

select is_empty(
  $$ update public.user_settings set day_start = 8 returning 1 $$,
  'B nie zmienia ustawienia A'
);

-- Bez logowania nie ma dostępu wcale.
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select throws_ok($$ select 1 from public.user_settings $$, '42501', null, 'anon nie ma dostępu do tabeli');

-- „Usuń wszystkie dane” A (delete_my_account) kasuje ustawienie kaskadą.
set local role authenticated;
set local request.jwt.claims to '{"sub": "b3000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select lives_ok($$ select public.delete_my_account() $$, 'A usuwa wszystkie dane');

reset role;
select is_empty(
  $$ select 1 from public.user_settings where user_id = 'b3000000-0000-4000-8000-000000000001' $$,
  'ustawienie A zniknęło razem z kontem'
);

select * from finish();

rollback;
