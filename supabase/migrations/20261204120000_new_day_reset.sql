-- S-05 (new-day-reset, FR-012): dwie kolumny na items.
-- done_at: ślad audytowy odhaczenia (decyzja 4). Ustawia go wyłącznie baza (trigger), nie klient;
--   w UI i API się nie pojawia (reguła 2). Istniejące zrobione pozycje zostają z done_at = null.
-- planned_at: chwila wejścia pozycji do planu dnia. Tożsamość planu dnia = grupa (day_key, dump_id),
--   najnowsza to ta z największym planned_at (faza 2 i 3). create_plan bez zmian: wstawia pozycje
--   w jednej transakcji, więc default now() daje całemu planowi ten sam planned_at.
-- Migracja addytywna (expand), zgodna z kodem już wdrożonym. Migracja na produkcji przed merge'em (lekcja nr 8).
-- RLS na items bez zmian.

alter table public.items add column done_at timestamptz;

-- INSERT: status done → now(), inaczej null. UPDATE: przejście na done z innego statusu → now();
-- done → done zachowuje poprzednią wartość; każdy inny status → null. Wartość podana przez klienta
-- jest zawsze nadpisywana. security invoker i pusty search_path jak w dumps_set_updated_at.
create function public.items_set_done_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = 'done' then
    if tg_op = 'UPDATE' and old.status = 'done' then
      new.done_at := now(); -- BREAK-CHECK
    else
      new.done_at := now();
    end if;
  else
    new.done_at := null;
  end if;
  return new;
end;
$$;

revoke execute on function public.items_set_done_at() from public, anon;

create trigger items_set_done_at
  before insert or update on public.items
  for each row
  execute function public.items_set_done_at();

-- planned_at w czterech krokach: samo „add column … not null default now()” dałoby wszystkim starym
-- wierszom czas migracji. Backfill = created_at zachowuje dotychczasową kolejność planów.
alter table public.items add column planned_at timestamptz;

update public.items set planned_at = created_at;

alter table public.items alter column planned_at set default now();

alter table public.items alter column planned_at set not null;
