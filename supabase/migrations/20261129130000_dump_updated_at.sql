-- S-07 (dump-history): ślad edycji zrzutu. Datę ustawia baza (trigger), nie klient — przeglądarka
-- ani bezpośrednie wywołanie PostgREST nie mogą jej ukryć ani podrobić. RLS na dumps bez zmian.

alter table public.dumps add column updated_at timestamptz;

-- Ustawia updated_at tylko przy zmianie treści; każda inna próba zmiany updated_at jest nadpisywana.
-- security invoker i pusty search_path jak w create_plan.
create function public.dumps_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.content is distinct from old.content then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;

revoke execute on function public.dumps_set_updated_at() from public, anon;

create trigger dumps_set_updated_at
  before update on public.dumps
  for each row
  execute function public.dumps_set_updated_at();
