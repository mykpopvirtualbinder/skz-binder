-- Cache de rareza: cuántos coleccionistas distintos tienen cada item.
-- Ejecutar en Supabase → SQL Editor.

create table if not exists public.item_holder_counts (
  item_id bigint primary key references public.items (id) on delete cascade,
  holder_count integer not null default 0 check (holder_count >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists item_holder_counts_holder_count_idx
  on public.item_holder_counts (holder_count);

alter table public.item_holder_counts enable row level security;

-- Lectura pública (solo el número; no revela quién).
drop policy if exists "item_holder_counts_select_all" on public.item_holder_counts;
create policy "item_holder_counts_select_all"
  on public.item_holder_counts
  for select
  to anon, authenticated
  using (true);

-- Escritura solo vía service_role (sin policies de write para anon/authenticated).

grant select on public.item_holder_counts to anon;
grant select on public.item_holder_counts to authenticated;
grant select, insert, update, delete on public.item_holder_counts to service_role;

notify pgrst, 'reload schema';
