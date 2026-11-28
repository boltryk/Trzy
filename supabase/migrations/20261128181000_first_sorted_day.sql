-- S-01 first-sorted-day: zrzuty, pozycje planu i metadane uporządkowań.
-- Każda tabela jest widoczna wyłącznie dla właściciela (FR-002, RLS user_id = auth.uid()).
-- (select auth.uid()) zamiast auth.uid(): Postgres liczy wartość raz na zapytanie, nie dla każdego wiersza.

-- Zrzut: surowy tekst użytkownika (limit 5000 znaków, NFR limitu zrzutu).
create table public.dumps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 5000),
  created_at timestamptz not null default now(),
  -- cel złożonego klucza obcego z items: pozycja i jej zrzut mają tego samego właściciela
  unique (id, user_id)
);

-- Pozycja planu: type oddzielony od bucket, day_key z granicą dnia 4:00 Europe/Warsaw.
create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dump_id uuid not null,
  type text not null default 'task' check (type in ('task')),
  bucket text not null check (bucket in ('today', 'later')),
  status text not null default 'active' check (status in ('active', 'done', 'dismissed', 'archived')),
  title text not null,
  next_action text not null,
  source_text text not null,
  due_date date,
  is_hard boolean not null default false,
  pick_count int not null default 0,
  day_key date not null,
  position int not null,
  created_at timestamptz not null default now(),
  -- klucz obcy omija RLS, więc złożony klucz pilnuje, żeby nie dopiąć pozycji do cudzego zrzutu
  foreign key (dump_id, user_id) references public.dumps (id, user_id) on delete cascade
);

create index items_user_day_idx on public.items (user_id, day_key);

-- Metadane uporządkowania: licznik dziennego limitu i sygnał jakości. Bez treści zrzutu i propozycji (reguła 6).
create table public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day_key date not null,
  provider text not null,
  model text,
  latency_ms int,
  outcome text not null check (outcome in ('ok', 'rejected', 'error')),
  rejected_count int not null default 0,
  created_at timestamptz not null default now()
);

create index ai_runs_user_day_idx on public.ai_runs (user_id, day_key);

-- RLS: select i delete filtrują istniejące wiersze (using), insert sprawdza nowy wiersz (with check),
-- update robi jedno i drugie, żeby nie dało się przepisać wiersza na innego użytkownika.
alter table public.dumps enable row level security;
alter table public.items enable row level security;
alter table public.ai_runs enable row level security;

create policy dumps_select_own on public.dumps for select to authenticated
  using (user_id = (select auth.uid()));
create policy dumps_insert_own on public.dumps for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy dumps_update_own on public.dumps for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dumps_delete_own on public.dumps for delete to authenticated
  using (user_id = (select auth.uid()));

create policy items_select_own on public.items for select to authenticated
  using (user_id = (select auth.uid()));
create policy items_insert_own on public.items for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy items_update_own on public.items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy items_delete_own on public.items for delete to authenticated
  using (user_id = (select auth.uid()));

-- ai_runs jest licznikiem dziennego limitu, więc tylko do dopisywania: bez update i delete
-- użytkownik nie skasuje ani nie przestawi własnych wierszy, żeby obejść limit (przegląd fazy 1, F1).
-- Usuwanie danych (S-08) idzie kaskadą z auth.users albo osobną funkcją.
create policy ai_runs_select_own on public.ai_runs for select to authenticated
  using (user_id = (select auth.uid()));
create policy ai_runs_insert_own on public.ai_runs for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Zapis zatwierdzonego planu („Biorę to”): zrzut i wszystkie pozycje razem albo wcale.
-- security invoker: funkcja działa z uprawnieniami wołającego, więc RLS dalej obowiązuje.
-- user_id zawsze z auth.uid(), nigdy z parametru. Zwraca id zrzutu.
create function public.create_plan(p_content text, p_day_key date, p_items jsonb)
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

revoke execute on function public.create_plan(text, date, jsonb) from public, anon;
grant execute on function public.create_plan(text, date, jsonb) to authenticated;
