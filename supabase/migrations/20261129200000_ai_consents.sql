-- S-09 (FR-015): zgoda na wysyłanie zrzutu do modelu AI. Jeden wiersz na użytkownika z wersją treści,
-- na którą się zgodził; brak wiersza albo inna wersja niż CONSENT_VERSION w kodzie = brak zgody.
-- Wycofanie zgody usuwa wiersz. Usunięcie konta usuwa go kaskadą; „Usuń wszystkie dane” (S-08) musi go objąć.
create table public.ai_consents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  version integer not null check (version > 0),
  -- Ustawiane jawnie przy każdej zgodzie (także ponownej po zmianie wersji, czyli UPDATE w upsercie):
  -- default działa tylko przy INSERT (przegląd planu, F1).
  accepted_at timestamptz not null default now()
);

alter table public.ai_consents enable row level security;

create policy ai_consents_select_own on public.ai_consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy ai_consents_insert_own on public.ai_consents for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy ai_consents_update_own on public.ai_consents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ai_consents_delete_own on public.ai_consents for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.ai_consents from anon;
