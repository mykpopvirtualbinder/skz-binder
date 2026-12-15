-- Featured ISO (In Search Of) photocard for Wanted poster / yearbook / wrapped.
alter table public.profiles
  add column if not exists iso_item_id bigint;

comment on column public.profiles.iso_item_id is
  'Item id of the user featured ISO for the western WANTED poster (yearbook + wrapped).';

create index if not exists profiles_iso_item_id_idx
  on public.profiles (iso_item_id)
  where iso_item_id is not null;
