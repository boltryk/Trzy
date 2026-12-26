-- S-12 (FR-021): plan dnia łączy sprawy z różnych zrzutów.
-- Było: plan = najnowsza grupa (day_key, dump_id), więc drugi zrzut wypierał cały plan.
-- Jest: plan dnia D = pozycje z day_key = D, bucket = 'today' i statusem active albo done, w kolejności
--   position, created_at, id. Zrzut nie ma znaczenia. Lustro: dayPlan w src/lib/today-plan.ts.
-- „Odłożona” pozycja ma bucket = 'later', a day_key bez zmian.
--
-- Migracja jest zgodna z kodem już wdrożonym: create_plan i take_for_today mają te same sygnatury i dla starego
-- kodu ten sam wynik. Na produkcji przed merge'em (lekcja nr 8). RLS bez zmian.

-- Transakcja obejmuje dane i funkcje: bez niej „Biorę to” między krokami mogłoby zostawić dwa plany naraz.
begin;

-- Bez nowych zapisów w items do końca migracji; odczyt działa dalej.
lock table public.items in share row exclusive mode;

-- 1. Sprawy z planów zastąpionych późniejszym zrzutem są już dziś widoczne w „Później” (isLater);
--    teraz mówi o tym też bucket. Kolejność grup to dotychczasowe planOrder.
with newest as (
  select distinct on (it.user_id, it.day_key) it.user_id, it.day_key, it.dump_id
  from public.items as it
  order by it.user_id, it.day_key, it.planned_at desc, it.created_at desc, it.dump_id
)
update public.items as it
set bucket = 'later'
from newest
where it.user_id = newest.user_id
  and it.day_key = newest.day_key
  and it.dump_id <> newest.dump_id
  and it.bucket = 'today';

-- 2. Blokada planu użytkownika do końca transakcji: dwa urządzenia zapisują po kolei, a nie naraz.
--    Bez niej obie transakcje policzyłyby wolne miejsca przed zapisem drugiej i weszłyby cztery sprawy.
create function public.lock_my_plan()
returns void
language sql
security invoker
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('plan:' || auth.uid()::text, 0));
$$;

revoke execute on function public.lock_my_plan() from public, anon;
grant execute on function public.lock_my_plan() to authenticated;

-- 3. Zmiana planu dnia. Wołający podaje plan, który widział (p_seen), i plan docelowy (p_plan), a baza:
--    odmawia, gdy plan w międzyczasie się zmienił; pilnuje limitu 3 dla całego dnia (reguła 1);
--    odkłada do „Później” to, czego nie ma w planie docelowym; dopisuje zrzut z nowymi pozycjami (gdy jest).
--    Wszystko albo nic. Reguły 7 (potwierdzenie terminu) pilnuje serwer aplikacji, zanim zawoła tę funkcję.
--    p_plan: [{"id": uuid, "position": int}] – istniejące pozycje: z planu albo skądinąd (np. z „Później”).
--    p_items: nowe pozycje z p_content, jak w create_plan. Zwraca id zrzutu albo null.
-- Kody błędów (mapowanie w src/lib/plan-service.ts):
--   42501 brak zalogowanego użytkownika, 22023 złe dane albo więcej niż 3 na dziś,
--   P0002 pozycja nie istnieje, jest cudza albo ma inny status, 55000 plan zmienił się od odczytu.
create function public.change_plan(
  p_day_key date,
  p_seen uuid[],
  p_plan jsonb,
  p_content text default null,
  p_items jsonb default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_current uuid[];
  v_seen uuid[];
  v_target uuid[];
  v_dump_id uuid;
begin
  if v_user_id is null then
    raise exception 'change_plan wymaga zalogowanego użytkownika' using errcode = '42501';
  end if;

  if p_day_key is null or p_seen is null or p_plan is null or jsonb_typeof(p_plan) <> 'array' then
    raise exception 'change_plan wymaga dnia, widzianego planu i planu docelowego' using errcode = '22023';
  end if;
  if (p_content is null) <> (p_items is null) then
    raise exception 'change_plan: zrzut i jego pozycje idą razem' using errcode = '22023';
  end if;
  if p_items is not null and (jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0) then
    raise exception 'change_plan wymaga niepustej tablicy pozycji' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct t.id order by t.id), '{}') into v_target
  from jsonb_to_recordset(p_plan) as t (id uuid, position int)
  where t.id is not null and t.position is not null;
  if cardinality(v_target) <> jsonb_array_length(p_plan) then
    raise exception 'change_plan: pozycje planu bez powtórzeń, z id i miejscem' using errcode = '22023';
  end if;

  -- Reguła 1 dla całego dnia, a nie dla jednego zrzutu.
  if cardinality(v_target) + (
    select count(*)
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as e
    where e ->> 'bucket' = 'today'
  ) > 3 then
    raise exception 'change_plan przyjmuje najwyżej 3 pozycje na dziś' using errcode = '22023';
  end if;

  perform public.lock_my_plan();

  -- Plan, który widział użytkownik, musi być tym, który jest w bazie (te same 3 pozycje co dayPlan).
  select coalesce(array_agg(c.id order by c.id), '{}') into v_current
  from (
    select it.id
    from public.items as it
    where it.user_id = v_user_id
      and it.day_key = p_day_key
      and it.bucket = 'today'
      and it.status in ('active', 'done')
    order by it.position, it.created_at, it.id
    limit 3
  ) as c;
  select coalesce(array_agg(distinct s order by s), '{}') into v_seen from unnest(p_seen) as s;
  if v_current <> v_seen then
    raise exception 'change_plan: plan zmienił się od odczytu' using errcode = '55000';
  end if;

  -- Każda pozycja planu docelowego jest własna i ma status, który widać na stronie.
  if (
    select count(*)
    from public.items as it
    where it.id = any (v_target) and it.user_id = v_user_id and it.status in ('active', 'done')
  ) <> cardinality(v_target) then
    raise exception 'change_plan: nie ma takiej pozycji' using errcode = 'P0002';
  end if;

  update public.items as it
  set bucket = 'later'
  where it.user_id = v_user_id
    and it.day_key = p_day_key
    and it.bucket = 'today'
    and it.id <> all (v_target);

  -- pick_count liczy dni, w których sprawa była brana na dziś, więc cofnięcie tego samego dnia go nie podbija.
  update public.items as it
  set bucket = 'today',
      day_key = p_day_key,
      position = t.position,
      planned_at = case when it.id = any (v_current) then it.planned_at else now() end,
      pick_count = it.pick_count + case when it.day_key = p_day_key then 0 else 1 end
  from jsonb_to_recordset(p_plan) as t (id uuid, position int)
  where it.id = t.id and it.user_id = v_user_id;

  if p_items is null then
    return null;
  end if;

  insert into public.dumps (user_id, content)
  values (v_user_id, p_content)
  returning id into v_dump_id;

  insert into public.items (
    user_id, dump_id, bucket, title, next_action, source_text,
    due_date, is_hard, day_key, position
  )
  select
    v_user_id, v_dump_id, i.bucket, i.title, i.next_action, i.source_text,
    i.due_date, coalesce(i.is_hard, false), p_day_key, i.position
  from jsonb_to_recordset(p_items) as i (
    bucket text, title text, next_action text, source_text text,
    due_date date, is_hard boolean, position int
  );

  return v_dump_id;
end;
$$;

revoke execute on function public.change_plan(date, uuid[], jsonb, text, jsonb) from public, anon;
grant execute on function public.change_plan(date, uuid[], jsonb, text, jsonb) to authenticated;

-- 4. create_plan: woła je tylko kod sprzed S-12. Dalej zastępuje plan dnia, ale teraz jawnie odkłada poprzedni.
--    Do usunięcia w osobnej migracji, gdy nowy kod będzie już na produkcji.
create or replace function public.create_plan(p_content text, p_day_key date, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_dump_id uuid;
begin
  if v_user_id is null then
    raise exception 'create_plan wymaga zalogowanego użytkownika' using errcode = '42501';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'create_plan wymaga niepustej tablicy pozycji' using errcode = '22023';
  end if;

  -- druga linia obrony reguły 1: walidator w kodzie obcina do 3, baza też nie przyjmie więcej (F2)
  if (select count(*) from jsonb_array_elements(p_items) as e where e ->> 'bucket' = 'today') > 3 then
    raise exception 'create_plan przyjmuje najwyżej 3 pozycje na dziś' using errcode = '22023';
  end if;

  perform public.lock_my_plan();

  update public.items as it
  set bucket = 'later'
  where it.user_id = v_user_id and it.day_key = p_day_key and it.bucket = 'today';

  insert into public.dumps (user_id, content)
  values (v_user_id, p_content)
  returning id into v_dump_id;

  insert into public.items (
    user_id, dump_id, bucket, title, next_action, source_text,
    due_date, is_hard, day_key, position
  )
  select
    v_user_id, v_dump_id, i.bucket, i.title, i.next_action, i.source_text,
    i.due_date, coalesce(i.is_hard, false), p_day_key, i.position
  from jsonb_to_recordset(p_items) as i (
    bucket text, title text, next_action text, source_text text,
    due_date date, is_hard boolean, position int
  );

  return v_dump_id;
end;
$$;

-- 5. take_for_today („Weź na dziś” z karty „Z wczoraj”): te same kody i zasady, nowa definicja planu.
create or replace function public.take_for_today(p_item_ids uuid[], p_day_key date)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_ids uuid[];
  v_prev_day date;
  v_moved int;
begin
  -- 1. Tylko zalogowany użytkownik.
  if v_user_id is null then
    raise exception 'take_for_today wymaga zalogowanego użytkownika' using errcode = '42501';
  end if;

  -- 2. Od 1 do 3 różnych id (reguła 1: najwyżej 3 pozycje w „Dzisiaj”).
  if p_item_ids is null or p_day_key is null then
    raise exception 'take_for_today wymaga listy id i dnia' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct i), '{}') into v_ids
  from unnest(p_item_ids) as i
  where i is not null;

  if cardinality(v_ids) <> cardinality(p_item_ids) or cardinality(v_ids) not between 1 and 3 then
    raise exception 'take_for_today przyjmuje od 1 do 3 różnych pozycji' using errcode = '22023';
  end if;

  perform public.lock_my_plan();

  -- 3. Ostatni dzień sprzed p_day_key, w którym cokolwiek jest. Lustro continuationFrom w today-plan.ts:
  --    zmiana tutaj wymaga zmiany tam (i odwrotnie).
  select max(it.day_key) into v_prev_day
  from public.items as it
  where it.user_id = v_user_id and it.day_key < p_day_key;

  -- 4. Każde id to aktywna pozycja „today” z tego dnia (RLS ukrywa cudze; brak dnia → zero pozycji).
  if (
    select count(*)
    from public.items as it
    where it.id = any (v_ids)
      and it.user_id = v_user_id
      and it.day_key = v_prev_day
      and it.bucket = 'today'
      and it.status = 'active'
  ) <> cardinality(v_ids) then
    raise exception 'take_for_today: pozycja nie jest kandydatem do kontynuacji' using errcode = 'P0002';
  end if;

  -- 5. Reguła 1: plan dnia już jest (choć jedna pozycja „today” active albo done).
  if exists (
    select 1
    from public.items as it
    where it.user_id = v_user_id
      and it.day_key = p_day_key
      and it.bucket = 'today'
      and it.status in ('active', 'done')
  ) then
    raise exception 'take_for_today: plan dnia już istnieje' using errcode = '55000';
  end if;

  -- 6. Przeniesienie: nowy dzień i chwila wejścia do planu; pick_count liczy kolejne wzięcia.
  update public.items as it
  set day_key = p_day_key,
      planned_at = now(),
      pick_count = it.pick_count + 1
  where it.id = any (v_ids) and it.user_id = v_user_id;

  get diagnostics v_moved = row_count;
  return v_moved;
end;
$$;

commit;
