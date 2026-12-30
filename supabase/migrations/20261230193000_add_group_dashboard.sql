-- Shared group "Dashboard" posts (new in the 30 Dec 2026 app version).
-- Additive only: existing groups keep working and start with an empty list.
alter table public.groups
  add column if not exists dash jsonb not null default '[]'::jsonb;

grant update (dash) on public.groups to authenticated;
