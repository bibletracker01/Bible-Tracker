-- Align Bible Tracker groups with the Supabase adapter and enforce safe group sharing.
-- Applied to project zvlfbygqpuatvvejrpwq on 2026-12-26.

alter table public.groups
  add column if not exists exp timestamptz,
  add column if not exists since date,
  add column if not exists plan jsonb,
  add column if not exists quiz jsonb,
  add column if not exists quiz_log jsonb not null default '[]'::jsonb,
  add column if not exists prayers jsonb not null default '[]'::jsonb;

alter table public.group_members
  add column if not exists name text;

create or replace function public.add_group_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_name text;
begin
  select coalesce(nullif(p.display_name, ''), nullif(p.username, ''), '—')
    into v_name
  from public.profiles p
  where p.id = new.owner_id;

  insert into public.group_members (group_id, user_id, name)
  values (new.id, new.owner_id, coalesce(v_name, '—'))
  on conflict (group_id, user_id)
  do update set name = case
    when public.group_members.name is null or public.group_members.name = '—'
      then excluded.name
    else public.group_members.name
  end;
  return new;
end;
$function$;

create or replace function public.join_group(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_group_id uuid;
  v_user_id uuid;
  v_name text;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then raise exception 'Musíš byť prihlásený.'; end if;

  select g.id into v_group_id
  from public.groups g
  where upper(g.invite_code) = upper(trim(p_invite_code))
    and (g.exp is null or g.exp > now());

  if v_group_id is null then
    raise exception 'Neplatný alebo expirovaný pozývací kód.';
  end if;

  select coalesce(nullif(p.display_name, ''), nullif(p.username, ''), '—')
    into v_name
  from public.profiles p
  where p.id = v_user_id;

  insert into public.group_members (group_id, user_id, name)
  values (v_group_id, v_user_id, coalesce(v_name, '—'))
  on conflict (group_id, user_id)
  do update set name = excluded.name;

  return v_group_id;
end;
$function$;

create or replace function public.leave_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_owner uuid;
  v_next_owner uuid;
begin
  if v_uid is null then raise exception 'Musíš byť prihlásený.'; end if;

  select g.owner_id into v_owner
  from public.groups g
  where g.id = p_group_id
  for update;

  if not found then raise exception 'Skupina neexistuje.'; end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_uid
  ) then
    raise exception 'Nie si členom tejto skupiny.';
  end if;

  if v_owner = v_uid then
    select gm.user_id into v_next_owner
    from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id <> v_uid
    order by gm.joined_at, gm.user_id
    limit 1
    for update;

    if v_next_owner is null then
      delete from public.groups where id = p_group_id;
    else
      update public.groups set owner_id = v_next_owner where id = p_group_id;
      delete from public.group_members
      where group_id = p_group_id and user_id = v_uid;
    end if;
  else
    delete from public.group_members
    where group_id = p_group_id and user_id = v_uid;
  end if;
end;
$function$;

create or replace function public.rename_group(p_group_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_name text := nullif(trim(p_name), '');
begin
  if v_uid is null then raise exception 'Musíš byť prihlásený.'; end if;
  if v_name is null or length(v_name) > 40 then
    raise exception 'Názov skupiny musí mať 1 až 40 znakov.';
  end if;

  update public.groups
    set name = v_name
    where id = p_group_id and owner_id = v_uid;

  if not found then
    raise exception 'Skupinu môže premenovať iba jej vlastník.';
  end if;
end;
$function$;

revoke all on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;

revoke all on function public.leave_group(uuid) from public, anon;
grant execute on function public.leave_group(uuid) to authenticated;

revoke all on function public.rename_group(uuid,text) from public, anon;
grant execute on function public.rename_group(uuid,text) to authenticated;

drop policy if exists "Group members can update shared group data" on public.groups;
create policy "Group members can update shared group data"
  on public.groups for update to authenticated
  using (private.is_group_member(id))
  with check (private.is_group_member(id));
drop policy if exists "Owners can update groups" on public.groups;

drop policy if exists "Users can update their own group membership name" on public.group_members;
create policy "Users can update their own group membership name"
  on public.group_members for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can read own Bible Tracker summary" on public.summaries;
drop policy if exists "Users can read own and group member summaries" on public.summaries;
drop policy if exists "Group members can read fellow member summaries" on public.summaries;
create policy "Users can read own and group member summaries"
  on public.summaries for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.group_members mine
      join public.group_members theirs on theirs.group_id = mine.group_id
      where mine.user_id = (select auth.uid())
        and theirs.user_id = summaries.user_id
    )
  );

revoke update on public.groups from authenticated;
grant update (exp, since, plan, quiz, quiz_log, prayers)
  on public.groups to authenticated;
grant update (name) on public.group_members to authenticated;

