-- Shared Gemini key: who used it how many times, an overview for the app's administrator and
-- the settings of the 70 % alert. No limits for people. Prompts and answers are never stored.
create table public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.ai_requests (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete cascade,
  device text,                    -- people without an account: one-way hash, new every month
  ok boolean not null,
  limited boolean not null default false  -- Google refused because of its own limit
);
create index ai_requests_at on public.ai_requests (at);
create index ai_requests_user on public.ai_requests (user_id);
create table public.ai_settings (
  id boolean primary key default true check (id),
  day_limit integer not null default 500 check (day_limit between 1 and 1000000),
  alert_day date,
  alert_sent smallint not null default 0  -- 1 = 70 %, 2 = 100 %, 4 = refused by Google
);
insert into public.ai_settings default values;
create table public.ai_alert_devices (
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (
    char_length(endpoint) <= 1000 and
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}=?$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}(==)?$'),
  primary key (user_id, endpoint)
);

alter table public.app_admins enable row level security;
alter table public.ai_requests enable row level security;
alter table public.ai_settings enable row level security;
alter table public.ai_alert_devices enable row level security;
revoke all on public.app_admins, public.ai_requests, public.ai_settings, public.ai_alert_devices from anon, authenticated;
grant select, insert, update, delete on public.app_admins, public.ai_requests, public.ai_settings, public.ai_alert_devices to service_role;
-- an administrator sees only the row that says so; nobody can add one through the API
grant select on public.app_admins to authenticated;
create policy "People can see whether they are admin" on public.app_admins
  for select to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.ai_alert_devices to authenticated;
create policy "Admins manage own alert devices" on public.ai_alert_devices
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));

-- Google counts a day from midnight Pacific time.
create function public.ai_day_start() returns timestamptz
language sql stable security invoker set search_path = '' as $$
  select date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles'
$$;
revoke all on function public.ai_day_start() from public, anon, authenticated;
grant execute on function public.ai_day_start() to service_role;

-- Records one request. Returns {level, used, limit} when the administrator should be told now
-- (1 = 70 %, 2 = 100 %, 3 = Google refused); each level at most once a day.
create function public.log_ai_request(p_user uuid, p_device text, p_ok boolean, p_limited boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare s public.ai_settings; used integer; lvl smallint; d date := (now() at time zone 'America/Los_Angeles')::date;
begin
  insert into public.ai_requests (user_id, device, ok, limited)
    values (p_user, case when p_user is null then p_device end, p_ok, p_limited);
  delete from public.ai_requests where at < now() - interval '90 days';
  select * into s from public.ai_settings for update;
  select count(*) into used from public.ai_requests r where r.at >= public.ai_day_start() and r.ok;
  if s.alert_day is distinct from d then s.alert_sent := 0; end if;
  lvl := case when p_limited and s.alert_sent & 4 = 0 then 3
    when used >= s.day_limit and s.alert_sent & 2 = 0 then 2
    when used::bigint * 10 >= s.day_limit::bigint * 7 and s.alert_sent & 3 = 0 then 1 end;
  if lvl is null then return null; end if;
  update public.ai_settings set alert_day = d, alert_sent = s.alert_sent | (case lvl when 3 then 4 else lvl end);
  return jsonb_build_object('level', lvl, 'used', used, 'limit', s.day_limit);
end $$;
revoke all on function public.log_ai_request(uuid, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.log_ai_request(uuid, text, boolean, boolean) to service_role;

-- Overview for the administrator; everybody else gets null.
create function public.ai_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today timestamptz := public.ai_day_start(); res jsonb;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())) then return null; end if;
  with r as (select * from public.ai_requests where at >= now() - interval '30 days' and ok),
  p as (
    select r.user_id, count(*) filter (where r.at >= today) d1, count(*) filter (where r.at >= now() - interval '7 days') d7,
      count(*) d30, max(r.at) last_at
    from r where r.user_id is not null group by r.user_id),
  a as (
    select r.device, count(*) filter (where r.at >= today) d1, count(*) filter (where r.at >= now() - interval '7 days') d7, count(*) d30, max(r.at) last_at
    from r where r.user_id is null group by r.device)
  select jsonb_build_object(
    'limit', (select day_limit from public.ai_settings),
    'resets', today + interval '1 day',
    'd1', (select count(*) from r where at >= today),
    'd7', (select count(*) from r where at >= now() - interval '7 days'),
    'd30', (select count(*) from r),
    'refused', (select count(*) from public.ai_requests where at >= today and limited),
    'people', coalesce((select jsonb_agg(jsonb_build_object(
        'name', left(coalesce(nullif(trim(d.data ->> 'userName'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), ''), ''), 60),
        'me', p.user_id = (select auth.uid()), 'd1', p.d1, 'd7', p.d7, 'd30', p.d30, 'last', p.last_at)
        order by p.d1 desc, p.d30 desc)
      from p join auth.users u on u.id = p.user_id
      left join public.user_docs d on d.user_id = p.user_id and d.doc_id = 'meta'), '[]'::jsonb),
    'anon', (select jsonb_build_object('devices', count(*), 'd1', coalesce(sum(d1), 0), 'd7', coalesce(sum(d7), 0),
        'd30', coalesce(sum(d30), 0), 'top1', coalesce(max(d1), 0), 'last', max(last_at)) from a)
  ) into res;
  return res;
end $$;
revoke all on function public.ai_overview() from public, anon;
grant execute on function public.ai_overview() to authenticated;

create function public.set_ai_day_limit(p_limit integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.ai_settings set day_limit = p_limit, alert_day = null, alert_sent = 0;
end $$;
revoke all on function public.set_ai_day_limit(integer) from public, anon;
grant execute on function public.set_ai_day_limit(integer) to authenticated;
