
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_group_member(uuid) from public, anon;
grant execute on function private.is_group_member(uuid) to authenticated;

create or replace function public.add_group_owner()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.group_members (group_id, user_id)
  values (new.id, new.owner_id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.add_group_owner() from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, new.raw_user_meta_data ->> 'username',
          coalesce(new.raw_user_meta_data ->> 'display_name', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.join_group(p_invite_code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_group_id uuid;
  v_user_id uuid;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then raise exception 'Musíš byť prihlásený.'; end if;
  select g.id into v_group_id from public.groups g
    where upper(g.invite_code) = upper(trim(p_invite_code));
  if v_group_id is null then raise exception 'Neplatný pozývací kód.'; end if;
  insert into public.group_members (group_id, user_id)
    values (v_group_id, v_user_id) on conflict do nothing;
  return v_group_id;
end;
$$;
revoke all on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;

revoke all on table public.profiles, public.groups, public.group_members,
  public.reading_records, public.reading_sessions, public.daily_summaries,
  public.personal_notes from anon, authenticated;
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.groups to authenticated;
grant select on table public.group_members to authenticated;
grant select, insert, update, delete on table public.reading_records to authenticated;
grant select, insert, update, delete on table public.reading_sessions to authenticated;
grant select, insert, update, delete on table public.daily_summaries to authenticated;
grant select, insert, update, delete on table public.personal_notes to authenticated;

alter policy "Own daily summaries" on public.daily_summaries
  to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
alter policy "Members can view group membership" on public.group_members
  to authenticated using (
    user_id = (select auth.uid()) or private.is_group_member(group_id)
  );
alter policy "Members can read their groups" on public.groups
  to authenticated using (private.is_group_member(id));
alter policy "Owners can delete groups" on public.groups
  to authenticated using (owner_id = (select auth.uid()));
alter policy "Owners can update groups" on public.groups
  to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
alter policy "Users can create groups" on public.groups
  to authenticated with check (owner_id = (select auth.uid()));
alter policy "Own personal notes" on public.personal_notes
  to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists "Users can insert own profile" on public.profiles;
alter policy "Users can read own profile" on public.profiles
  to authenticated using (id = (select auth.uid()));
alter policy "Users can update own profile" on public.profiles
  to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
alter policy "Own reading records" on public.reading_records
  to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
alter policy "Own reading sessions" on public.reading_sessions
  to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create index if not exists groups_owner_id_idx on public.groups(owner_id);
create index if not exists group_members_user_id_idx on public.group_members(user_id);
create index if not exists personal_notes_user_id_idx on public.personal_notes(user_id);
