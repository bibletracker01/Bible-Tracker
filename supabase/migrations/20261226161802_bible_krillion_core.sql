
create schema if not exists private;

create table if not exists public.krillion_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
insert into public.krillion_admins(user_id)
select id from public.profiles
where id='3bca70da-1a82-4b5b-b693-1f28cef673b1'::uuid
on conflict do nothing;

create table if not exists public.krillion_questions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  prompt text not null,
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  category text not null,
  explanation text not null default '',
  scripture_refs text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  published_at timestamptz
);
create table if not exists public.krillion_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.krillion_questions(id) on delete cascade,
  answer_text text not null,
  aliases text[] not null default '{}',
  answer_refs text[] not null default '{}',
  initial_points integer not null default 30 check (initial_points in (10,30,50,70,100)),
  current_points integer not null default 30 check (current_points in (10,30,50,70,100)),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists krillion_answers_question_idx on public.krillion_answers(question_id);
create index if not exists krillion_questions_public_idx on public.krillion_questions(status,difficulty,category);

create table if not exists public.krillion_answer_observations (
  question_id uuid not null references public.krillion_questions(id) on delete cascade,
  answer_id uuid not null references public.krillion_answers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  first_seen_at timestamptz not null default now(),
  primary key(question_id,answer_id,user_id)
);
create table if not exists public.krillion_answer_suggestions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.krillion_questions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  submitted_text text not null,
  normalized_text text not null,
  status text not null default 'pending' check(status in ('pending','accepted','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(question_id,user_id,normalized_text)
);

create table if not exists public.krillion_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  invite_code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.krillion_group_members (
  group_id uuid not null references public.krillion_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check(role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key(group_id,user_id)
);

create table if not exists public.krillion_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  host_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid references public.krillion_groups(id) on delete set null,
  mode text not null check(mode in ('krillion','blitz','team')),
  difficulty text not null default 'all' check(difficulty in ('all','easy','medium','hard')),
  rounds_count integer not null default 5 check(rounds_count between 1 and 20),
  time_limit_seconds integer not null default 180 check(time_limit_seconds between 30 and 600),
  current_round integer not null default 0,
  status text not null default 'waiting' check(status in ('waiting','active','finished','cancelled')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz
);
create table if not exists public.krillion_room_players (
  room_id uuid not null references public.krillion_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Hráč',
  score integer not null default 0,
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id)
);
create table if not exists public.krillion_rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.krillion_rooms(id) on delete cascade,
  round_number integer not null,
  question_id uuid not null references public.krillion_questions(id),
  status text not null default 'active' check(status in ('active','finished')),
  duration_seconds integer not null default 180,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  unique(room_id,round_number)
);
create table if not exists public.krillion_round_answer_scores (
  round_id uuid not null references public.krillion_rounds(id) on delete cascade,
  answer_id uuid not null references public.krillion_answers(id) on delete cascade,
  points integer not null check(points in (10,30,50,70,100)),
  primary key(round_id,answer_id)
);
create table if not exists public.krillion_submissions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.krillion_rooms(id) on delete cascade,
  round_id uuid not null references public.krillion_rounds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer_id uuid references public.krillion_answers(id) on delete set null,
  submitted_text text not null,
  normalized_answer text not null,
  is_correct boolean not null default false,
  points integer not null default 0,
  created_at timestamptz not null default now(),
  unique(round_id,user_id,normalized_answer)
);
create index if not exists krillion_submissions_round_idx on public.krillion_submissions(round_id,created_at);
create index if not exists krillion_rooms_code_idx on public.krillion_rooms(room_code);

create or replace function public.krillion_normalize_text(p_text text)
returns text language sql immutable set search_path=public,pg_temp
as $$ select trim(regexp_replace(lower(coalesce(p_text,'')), '[^[:alnum:]]+', ' ', 'g')); $$;

create or replace function private.krillion_is_admin()
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$ select auth.uid() is not null and exists(select 1 from public.krillion_admins a where a.user_id=auth.uid()); $$;

create or replace function private.krillion_is_group_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$ select auth.uid() is not null and exists(select 1 from public.krillion_group_members gm where gm.group_id=p_group_id and gm.user_id=auth.uid()); $$;

create or replace function private.krillion_is_room_member(p_room_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$
  select auth.uid() is not null and exists(
    select 1 from public.krillion_rooms r
    left join public.krillion_room_players rp on rp.room_id=r.id and rp.user_id=auth.uid()
    where r.id=p_room_id and (r.host_id=auth.uid() or rp.user_id is not null)
  );
$$;

create or replace function public.krillion_recalculate_answer_points(p_question_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp
as $$
begin
  with answer_base as (
    select a.id,count(o.user_id)::numeric as observed_count,
      case a.initial_points when 10 then 0.80 when 30 then 0.62 when 50 then 0.42 when 70 then 0.22 else 0.08 end::numeric as prior_share
    from public.krillion_answers a
    left join public.krillion_answer_observations o on o.answer_id=a.id and o.question_id=a.question_id
    where a.question_id=p_question_id and a.is_active
    group by a.id,a.initial_points
  ),
  ranked as (
    select id,cume_dist() over(order by (observed_count+20*prior_share) desc) as cumulative_share
    from answer_base
  )
  update public.krillion_answers a
  set current_points=case
    when r.cumulative_share<=0.30 then 10
    when r.cumulative_share<=0.58 then 30
    when r.cumulative_share<=0.76 then 50
    when r.cumulative_share<=0.91 then 70
    else 100 end
  from ranked r where a.id=r.id;
end;
$$;

create or replace function public.krillion_create_group(p_name text,p_description text default '')
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare v_id uuid; v_code text; v_name text;
begin
  if auth.uid() is null then raise exception 'Pri vytváraní skupiny sa musíš prihlásiť.'; end if;
  if length(trim(coalesce(p_name,'')))<3 then raise exception 'Názov skupiny musí mať aspoň 3 znaky.'; end if;
  v_name:=left(trim(p_name),60);
  loop
    v_code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    exit when not exists(select 1 from public.krillion_groups where invite_code=v_code);
  end loop;
  insert into public.krillion_groups(name,description,invite_code,owner_id)
  values(v_name,left(coalesce(p_description,''),240),v_code,auth.uid()) returning id into v_id;
  insert into public.krillion_group_members(group_id,user_id,role) values(v_id,auth.uid(),'owner');
  return jsonb_build_object('id',v_id,'name',v_name,'invite_code',v_code);
end;
$$;

create or replace function public.krillion_join_group(p_code text)
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare v_group public.krillion_groups%rowtype;
begin
  if auth.uid() is null then raise exception 'Najprv sa prihlás.'; end if;
  select * into v_group from public.krillion_groups where invite_code=upper(trim(p_code));
  if not found then raise exception 'Skupina s týmto kódom neexistuje.'; end if;
  insert into public.krillion_group_members(group_id,user_id,role) values(v_group.id,auth.uid(),'member')
  on conflict(group_id,user_id) do nothing;
  return jsonb_build_object('id',v_group.id,'name',v_group.name,'invite_code',v_group.invite_code);
end;
$$;

create or replace function public.krillion_create_room(p_mode text default 'krillion',p_difficulty text default 'all',p_rounds integer default 5,p_group_id uuid default null,p_time_limit_seconds integer default 180)
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare v_id uuid; v_code text; v_name text;
begin
  if auth.uid() is null then raise exception 'Najprv sa prihlás.'; end if;
  if p_mode not in ('krillion','blitz','team') then raise exception 'Neznámy herný režim.'; end if;
  if p_difficulty not in ('all','easy','medium','hard') then raise exception 'Neznáma náročnosť.'; end if;
  if p_rounds<1 or p_rounds>20 then raise exception 'Počet kôl musí byť 1 až 20.'; end if;
  if p_group_id is not null and not private.krillion_is_group_member(p_group_id) then raise exception 'Nie si členom vybranej skupiny.'; end if;
  if p_mode='blitz' and (p_time_limit_seconds<30 or p_time_limit_seconds>600) then raise exception 'Časový limit musí byť 30 až 600 sekúnd.'; end if;
  loop
    v_code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    exit when not exists(select 1 from public.krillion_rooms where room_code=v_code);
  end loop;
  select coalesce(nullif(p.display_name,''),'Hráč') into v_name from public.profiles p where p.id=auth.uid();
  v_name:=coalesce(v_name,'Hráč');
  insert into public.krillion_rooms(room_code,host_id,group_id,mode,difficulty,rounds_count,time_limit_seconds)
  values(v_code,auth.uid(),p_group_id,p_mode,p_difficulty,p_rounds,case when p_mode='blitz' then p_time_limit_seconds else 180 end)
  returning id into v_id;
  insert into public.krillion_room_players(room_id,user_id,display_name) values(v_id,auth.uid(),left(v_name,40));
  return jsonb_build_object('id',v_id,'room_code',v_code,'mode',p_mode,'difficulty',p_difficulty);
end;
$$;

create or replace function public.krillion_join_room(p_code text)
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare v_room public.krillion_rooms%rowtype; v_name text;
begin
  if auth.uid() is null then raise exception 'Najprv sa prihlás.'; end if;
  select * into v_room from public.krillion_rooms where room_code=upper(trim(p_code));
  if not found then raise exception 'Miestnosť s týmto kódom neexistuje.'; end if;
  if v_room.status<>'waiting' then raise exception 'Do tejto hry sa už nedá pripojiť.'; end if;
  if v_room.group_id is not null and not private.krillion_is_group_member(v_room.group_id) then raise exception 'Táto miestnosť je určená iba pre členov skupiny.'; end if;
  select coalesce(nullif(p.display_name,''),'Hráč') into v_name from public.profiles p where p.id=auth.uid();
  insert into public.krillion_room_players(room_id,user_id,display_name)
  values(v_room.id,auth.uid(),left(coalesce(v_name,'Hráč'),40))
  on conflict(room_id,user_id) do nothing;
  return jsonb_build_object('id',v_room.id,'room_code',v_room.room_code,'mode',v_room.mode,'status',v_room.status);
end;
$$;

create or replace function public.krillion_start_round(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare v_room public.krillion_rooms%rowtype; v_question public.krillion_questions%rowtype; v_round_id uuid; v_next integer;
begin
  if auth.uid() is null then raise exception 'Najprv sa prihlás.'; end if;
  select * into v_room from public.krillion_rooms where id=p_room_id for update;
  if not found then raise exception 'Miestnosť neexistuje.'; end if;
  if v_room.host_id<>auth.uid() then raise exception 'Ďalšie kolo môže spustiť iba moderátor hry.'; end if;
  if v_room.status not in ('waiting','active') then raise exception 'Hra už nie je aktívna.'; end if;
  if exists(select 1 from public.krillion_rounds r where r.room_id=p_room_id and r.status='active') then raise exception 'Aktuálne kolo ešte nie je ukončené.'; end if;
  v_next:=v_room.current_round+1;
  if v_next>v_room.rounds_count then
    update public.krillion_rooms set status='finished',ended_at=now() where id=p_room_id;
    return jsonb_build_object('finished',true);
  end if;
  select * into v_question from public.krillion_questions q
  where q.status='published' and (v_room.difficulty='all' or q.difficulty=v_room.difficulty)
    and not exists(select 1 from public.krillion_rounds old where old.room_id=p_room_id and old.question_id=q.id)
  order by random() limit 1;
  if not found then
    select * into v_question from public.krillion_questions q
    where q.status='published' and (v_room.difficulty='all' or q.difficulty=v_room.difficulty)
    order by random() limit 1;
  end if;
  if not found then raise exception 'Pre zvolenú náročnosť zatiaľ nie sú schválené otázky.'; end if;
  insert into public.krillion_rounds(room_id,round_number,question_id,duration_seconds)
  values(p_room_id,v_next,v_question.id,v_room.time_limit_seconds) returning id into v_round_id;
  insert into public.krillion_round_answer_scores(round_id,answer_id,points)
  select v_round_id,a.id,a.current_points from public.krillion_answers a
  where a.question_id=v_question.id and a.is_active;
  update public.krillion_rooms set status='active',current_round=v_next,started_at=coalesce(started_at,now()) where id=p_room_id;
  return jsonb_build_object('finished',false,'round_id',v_round_id,'round_number',v_next,
    'question',jsonb_build_object('id',v_question.id,'prompt',v_question.prompt,'difficulty',v_question.difficulty,'category',v_question.category,'explanation',v_question.explanation,'scripture_refs',v_question.scripture_refs),
    'started_at',now(),'duration_seconds',v_room.time_limit_seconds,'mode',v_room.mode);
end;
$$;

create or replace function public.krillion_submit_answer(p_round_id uuid,p_raw_answer text)
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_round public.krillion_rounds%rowtype;
  v_room public.krillion_rooms%rowtype;
  v_answer public.krillion_answers%rowtype;
  v_points integer;
  v_norm text;
  v_name text;
  v_inserted integer;
  v_total integer;
begin
  if v_user is null then raise exception 'Najprv sa prihlás.'; end if;
  if length(trim(coalesce(p_raw_answer,'')))<2 then raise exception 'Napíš odpoveď.'; end if;
  if length(trim(p_raw_answer))>120 then raise exception 'Odpoveď je príliš dlhá.'; end if;
  select * into v_round from public.krillion_rounds where id=p_round_id for update;
  if not found then raise exception 'Kolo neexistuje.'; end if;
  select * into v_room from public.krillion_rooms where id=v_round.room_id;
  if not private.krillion_is_room_member(v_round.room_id) then raise exception 'Nie si členom tejto hry.'; end if;
  if v_round.status<>'active' then raise exception 'Toto kolo už skončilo.'; end if;
  if now()>v_round.started_at+make_interval(secs=>v_round.duration_seconds) then raise exception 'Čas kola už vypršal.'; end if;
  if v_room.mode<>'blitz' and exists(select 1 from public.krillion_submissions s where s.round_id=p_round_id and s.user_id=v_user) then
    return jsonb_build_object('accepted',false,'already_submitted',true,'message','V tomto kole si už odpovedal.');
  end if;
  v_norm:=public.krillion_normalize_text(p_raw_answer);
  if length(v_norm)<2 then raise exception 'Odpoveď je príliš krátka.'; end if;
  select * into v_answer from public.krillion_answers a
  where a.question_id=v_round.question_id and a.is_active and (
    public.krillion_normalize_text(a.answer_text)=v_norm
    or exists(select 1 from unnest(a.aliases) alias where public.krillion_normalize_text(alias)=v_norm)
  ) limit 1;
  if not found then
    insert into public.krillion_answer_suggestions(question_id,user_id,submitted_text,normalized_text)
    values(v_round.question_id,v_user,left(trim(p_raw_answer),120),v_norm)
    on conflict(question_id,user_id,normalized_text) do nothing;
    return jsonb_build_object('accepted',false,'needs_review',true,'message','Odpoveď bola odoslaná na kontrolu.');
  end if;
  if exists(select 1 from public.krillion_submissions s where s.round_id=p_round_id and s.user_id=v_user and s.answer_id=v_answer.id) then
    return jsonb_build_object('accepted',false,'duplicate',true,'message','Túto odpoveď si už uviedol.');
  end if;
  select points into v_points from public.krillion_round_answer_scores where round_id=p_round_id and answer_id=v_answer.id;
  v_points:=coalesce(v_points,v_answer.current_points);
  v_norm:=public.krillion_normalize_text(v_answer.answer_text);
  insert into public.krillion_submissions(room_id,round_id,user_id,answer_id,submitted_text,normalized_answer,is_correct,points)
  values(v_room.id,p_round_id,v_user,v_answer.id,left(trim(p_raw_answer),120),v_norm,true,v_points)
  on conflict(round_id,user_id,normalized_answer) do nothing;
  get diagnostics v_inserted=row_count;
  if v_inserted=0 then return jsonb_build_object('accepted',false,'duplicate',true,'message','Túto odpoveď si už uviedol.'); end if;
  update public.krillion_room_players set score=score+v_points where room_id=v_room.id and user_id=v_user returning score into v_total;
  insert into public.krillion_answer_observations(question_id,answer_id,user_id)
  values(v_round.question_id,v_answer.id,v_user)
  on conflict(question_id,answer_id,user_id) do nothing;
  if found then perform public.krillion_recalculate_answer_points(v_round.question_id); end if;
  return jsonb_build_object('accepted',true,'points',v_points,'answer',v_answer.answer_text,'total_score',coalesce(v_total,0));
end;
$$;

create or replace function public.krillion_finish_round(p_round_id uuid)
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare v_room_id uuid; v_host uuid; v_round_number integer;
begin
  if auth.uid() is null then raise exception 'Najprv sa prihlás.'; end if;
  select r.room_id,r.round_number,rm.host_id into v_room_id,v_round_number,v_host
  from public.krillion_rounds r join public.krillion_rooms rm on rm.id=r.room_id where r.id=p_round_id;
  if v_room_id is null then raise exception 'Kolo neexistuje.'; end if;
  if v_host<>auth.uid() then raise exception 'Kolo môže ukončiť iba moderátor.'; end if;
  update public.krillion_rounds set status='finished',ended_at=now() where id=p_round_id and status='active';
  if v_round_number >= (select rounds_count from public.krillion_rooms where id=v_room_id) then
    update public.krillion_rooms set status='finished',ended_at=now() where id=v_room_id;
  else
    update public.krillion_rooms set status='waiting' where id=v_room_id;
  end if;
  return jsonb_build_object('finished',true,'room_id',v_room_id);
end;
$$;

create or replace function public.krillion_get_room(p_code text)
returns jsonb language plpgsql security definer set search_path=public,private,pg_temp
as $$
declare v_room public.krillion_rooms%rowtype;
begin
  if auth.uid() is null then raise exception 'Najprv sa prihlás.'; end if;
  select * into v_room from public.krillion_rooms where room_code=upper(trim(p_code));
  if not found then raise exception 'Miestnosť sa nenašla.'; end if;
  if v_room.group_id is not null and not private.krillion_is_group_member(v_room.group_id) then raise exception 'Táto hra patrí do súkromnej skupiny.'; end if;
  if not private.krillion_is_room_member(v_room.id) and v_room.status<>'waiting' then raise exception 'Hra už prebieha.'; end if;
  return jsonb_build_object('id',v_room.id,'room_code',v_room.room_code,'mode',v_room.mode,'difficulty',v_room.difficulty,'rounds_count',v_room.rounds_count,'current_round',v_room.current_round,'status',v_room.status,'time_limit_seconds',v_room.time_limit_seconds,'host_id',v_room.host_id);
end;
$$;

alter table public.krillion_admins enable row level security;
alter table public.krillion_questions enable row level security;
alter table public.krillion_answers enable row level security;
alter table public.krillion_answer_observations enable row level security;
alter table public.krillion_answer_suggestions enable row level security;
alter table public.krillion_groups enable row level security;
alter table public.krillion_group_members enable row level security;
alter table public.krillion_rooms enable row level security;
alter table public.krillion_room_players enable row level security;
alter table public.krillion_rounds enable row level security;
alter table public.krillion_round_answer_scores enable row level security;
alter table public.krillion_submissions enable row level security;

grant usage on schema private to authenticated;
grant execute on function private.krillion_is_admin() to authenticated;
grant execute on function private.krillion_is_group_member(uuid) to authenticated;
grant execute on function private.krillion_is_room_member(uuid) to authenticated;

grant select,insert,update,delete on public.krillion_questions,public.krillion_answers to authenticated;
grant select on public.krillion_admins,public.krillion_groups,public.krillion_group_members,public.krillion_rooms,public.krillion_room_players,public.krillion_rounds,public.krillion_submissions,public.krillion_answer_suggestions to authenticated;
grant insert,update on public.krillion_answer_suggestions to authenticated;

create policy "krillion_admin_read_self" on public.krillion_admins
for select to authenticated using(user_id=(select auth.uid()));
create policy "krillion_questions_read_published" on public.krillion_questions
for select to authenticated using(status='published' or private.krillion_is_admin());
create policy "krillion_questions_admin_insert" on public.krillion_questions
for insert to authenticated with check(private.krillion_is_admin());
create policy "krillion_questions_admin_update" on public.krillion_questions
for update to authenticated using(private.krillion_is_admin()) with check(private.krillion_is_admin());
create policy "krillion_questions_admin_delete" on public.krillion_questions
for delete to authenticated using(private.krillion_is_admin());
create policy "krillion_answers_admin_all" on public.krillion_answers
for all to authenticated using(private.krillion_is_admin()) with check(private.krillion_is_admin());
create policy "krillion_groups_read_member" on public.krillion_groups
for select to authenticated using(private.krillion_is_group_member(id));
create policy "krillion_group_members_read_group" on public.krillion_group_members
for select to authenticated using(private.krillion_is_group_member(group_id));
create policy "krillion_rooms_read_members" on public.krillion_rooms
for select to authenticated using(private.krillion_is_room_member(id));
create policy "krillion_room_players_read_members" on public.krillion_room_players
for select to authenticated using(private.krillion_is_room_member(room_id));
create policy "krillion_rounds_read_members" on public.krillion_rounds
for select to authenticated using(private.krillion_is_room_member(room_id));
create policy "krillion_submissions_read_owner_or_finished" on public.krillion_submissions
for select to authenticated using(
  user_id=(select auth.uid())
  or exists(select 1 from public.krillion_rounds r where r.id=round_id and r.status='finished' and private.krillion_is_room_member(r.room_id))
);
create policy "krillion_suggestions_read_owner_or_admin" on public.krillion_answer_suggestions
for select to authenticated using(user_id=(select auth.uid()) or private.krillion_is_admin());
create policy "krillion_suggestions_insert_own" on public.krillion_answer_suggestions
for insert to authenticated with check(user_id=(select auth.uid()));
create policy "krillion_suggestions_admin_update" on public.krillion_answer_suggestions
for update to authenticated using(private.krillion_is_admin()) with check(private.krillion_is_admin());

revoke all on function public.krillion_normalize_text(text) from public,anon;
grant execute on function public.krillion_normalize_text(text) to authenticated;
revoke all on function public.krillion_recalculate_answer_points(uuid) from public,anon,authenticated;
revoke all on function public.krillion_create_group(text,text) from public,anon;
revoke all on function public.krillion_join_group(text) from public,anon;
revoke all on function public.krillion_create_room(text,text,integer,uuid,integer) from public,anon;
revoke all on function public.krillion_join_room(text) from public,anon;
revoke all on function public.krillion_start_round(uuid) from public,anon;
revoke all on function public.krillion_submit_answer(uuid,text) from public,anon;
revoke all on function public.krillion_finish_round(uuid) from public,anon;
revoke all on function public.krillion_get_room(text) from public,anon;
grant execute on function public.krillion_create_group(text,text) to authenticated;
grant execute on function public.krillion_join_group(text) to authenticated;
grant execute on function public.krillion_create_room(text,text,integer,uuid,integer) to authenticated;
grant execute on function public.krillion_join_room(text) to authenticated;
grant execute on function public.krillion_start_round(uuid) to authenticated;
grant execute on function public.krillion_submit_answer(uuid,text) to authenticated;
grant execute on function public.krillion_finish_round(uuid) to authenticated;
grant execute on function public.krillion_get_room(text) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['krillion_rooms','krillion_room_players','krillion_rounds','krillion_submissions'] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;
