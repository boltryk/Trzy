-- B3 / S-11 (FR-012): ustawienia użytkownika, na razie jedno: o której zaczyna się dzień.
-- Jeden wiersz na użytkownika; brak wiersza = domyślna 4:00 (DEFAULT_CLOCK w src/lib/day.ts), więc
-- migracja nie zmienia niczego dotychczasowym użytkownikom. „Usuń wszystkie dane” kasuje go kaskadą.
create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Pełna godzina czasu Europe/Warsaw. Najpóźniej 8:00: przy późniejszej granicy termin z dzisiejszą datą
  -- byłby rano liczony jako jutrzejszy (reguła 7).
  day_start smallint not null check (day_start between 0 and 8),
  -- Dzień trwający w chwili ostatniej zmiany godziny. Dzień nie wraca przed tę datę, więc przesunięcie
  -- granicy na później nie chowa planu, który już trwa.
  not_before date not null
);

alter table public.user_settings enable row level security;

create policy user_settings_select_own on public.user_settings for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_settings_insert_own on public.user_settings for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy user_settings_update_own on public.user_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Bez DELETE: ustawienie się zmienia, a nie usuwa; znika razem z kontem.
revoke all on public.user_settings from anon, authenticated;
grant select, insert, update on public.user_settings to authenticated;
