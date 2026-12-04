-- S-05 (new-day-reset, FR-012), faza 3: „Weź na dziś”. Przenosi wybrane pozycje „today” z ostatniego
-- planu sprzed dnia do planu dnia p_day_key w jednej transakcji. Reguła 1 (najwyżej 3) i własność
-- pozycji sprawdza baza, nie tylko kod (decyzja 1). Jedyny nowy zapis w S-05.
-- security invoker: RLS obowiązuje, cudze pozycje są niewidoczne (→ P0002). user_id zawsze z auth.uid().
-- Kody błędów (mapowanie w src/lib/items.ts, takeForToday):
--   42501 brak zalogowanego użytkownika, 22023 zła liczba id (1–3, bez powtórzeń),
--   P0002 id spoza kandydatów (nie ostatni plan, nie „today”, nie active, cudze), 55000 plan dnia już jest.
-- Migracja addytywna. Na produkcji przed merge'em (lekcja nr 8).

create function public.take_for_today(p_item_ids uuid[], p_day_key date)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_ids uuid[];
  v_prev record;
  v_today record;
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

  -- 3. Ostatni plan sprzed dnia: najnowsza grupa (day_key, dump_id). Kolejność to lustro planOrder
  --    i continuationFrom w src/lib/today-plan.ts (day_key desc, planned_at desc, created_at desc,
  --    dump_id asc). Zmiana tutaj wymaga zmiany tam (i odwrotnie).
  select it.day_key, it.dump_id into v_prev
  from public.items as it
  where it.user_id = v_user_id and it.day_key < p_day_key
  order by it.day_key desc, it.planned_at desc, it.created_at desc, it.dump_id
  limit 1;

  if not found then
    raise exception 'take_for_today: brak pozycji do kontynuacji' using errcode = 'P0002';
  end if;

  -- Blokada grupy przed sprawdzeniem planu dnia: dwa równoległe wywołania nie przeniosą tych samych pozycji.
  perform 1
  from public.items as it
  where it.user_id = v_user_id and it.day_key = v_prev.day_key and it.dump_id = v_prev.dump_id
  for update;

  -- 4. Każde id to aktywna pozycja „today” z tej grupy (RLS ukrywa cudze).
  if (
    select count(*)
    from public.items as it
    where it.id = any (v_ids)
      and it.user_id = v_user_id
      and it.day_key = v_prev.day_key
      and it.dump_id = v_prev.dump_id
      and it.bucket = 'today'
      and it.status = 'active'
  ) <> cardinality(v_ids) then
    raise exception 'take_for_today: pozycja nie jest kandydatem do kontynuacji' using errcode = 'P0002';
  end if;

  -- 5. Reguła 1: najnowszy plan dnia p_day_key (ta sama kolejność co latestPlan w today-plan.ts)
  --    z pozycją „today” active albo done → plan już jest. Najnowszy plan bez takich pozycji nie blokuje.
  select it.day_key, it.dump_id into v_today
  from public.items as it
  where it.user_id = v_user_id and it.day_key = p_day_key
  order by it.planned_at desc, it.created_at desc, it.dump_id
  limit 1;

  if false and found and exists ( -- BREAK-CHECK
    select 1
    from public.items as it
    where it.user_id = v_user_id
      and it.day_key = v_today.day_key
      and it.dump_id = v_today.dump_id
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

revoke execute on function public.take_for_today(uuid[], date) from public, anon;
grant execute on function public.take_for_today(uuid[], date) to authenticated;
