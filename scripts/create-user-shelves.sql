-- Estanterías Mistbook (binders + álbumes).
-- Ejecutar en Supabase → SQL Editor.

create table if not exists public.user_shelves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('binders', 'albums')),
  title text not null default '',
  sort_index integer not null default 0,
  layout jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_shelves_user_kind_idx
  on public.user_shelves (user_id, kind, sort_index);

alter table public.user_shelves enable row level security;

drop policy if exists "user_shelves_select_own" on public.user_shelves;
create policy "user_shelves_select_own"
  on public.user_shelves
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "user_shelves_insert_own" on public.user_shelves;
create policy "user_shelves_insert_own"
  on public.user_shelves
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "user_shelves_update_own" on public.user_shelves;
create policy "user_shelves_update_own"
  on public.user_shelves
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "user_shelves_delete_own" on public.user_shelves;
create policy "user_shelves_delete_own"
  on public.user_shelves
  for delete
  to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete
  on public.user_shelves
  to authenticated;

grant select, insert, update, delete
  on public.user_shelves
  to service_role;

alter table public.profiles
  add column if not exists extra_shelves_binders integer not null default 0;

alter table public.profiles
  add column if not exists extra_shelves_albums integer not null default 0;

-- Refrescar caché de PostgREST para que desaparezca PGRST205
notify pgrst, 'reload schema';
