-- S-08 (FR-014): „Usuń wszystkie dane”. Zalogowany użytkownik usuwa własne konto, a kaskady
-- (user_id → auth.users on delete cascade) czyszczą dumps, items, ai_runs i ai_consents w jednej transakcji.
-- security definer, bo kluczem użytkownika nie da się tego zrobić inaczej: RLS nie pozwala usunąć
-- wiersza z auth.users, a ai_runs celowo nie ma polityki delete (licznik 20/dzień). service_role jest zakazany.
-- Bezpieczne, bo id pochodzi wyłącznie z auth.uid() (bez parametrów, nikt nie wskaże cudzego konta),
-- search_path = '' (pełne nazwy, bez podmiany obiektów) i wywołać może tylko rola authenticated.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'delete_my_account wymaga zalogowanego użytkownika' using errcode = '42501';
  end if;

  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
