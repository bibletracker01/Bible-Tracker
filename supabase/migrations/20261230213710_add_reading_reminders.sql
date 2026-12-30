-- Reading reminder: one row per device that allowed notifications.
-- Secrets live only in Supabase Vault and are created there: the job's shared secret below,
-- the notification (VAPID) keys by the function reading-reminder on its first run.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.reading_reminders (
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (
    char_length(endpoint) <= 1000 and
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}=?$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}(==)?$'),
  at_time time not null,
  tz text not null,
  day_start smallint not null default 0 check (day_start between 0 and 11),
  lang text not null default 'sk' check (lang in ('sk', 'cs', 'en')),
  last_sent timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);

alter table public.reading_reminders enable row level security;
revoke all on public.reading_reminders from anon, authenticated;
grant select, delete on public.reading_reminders to authenticated;
grant insert (user_id, endpoint, p256dh, auth, at_time, tz, day_start, lang) on public.reading_reminders to authenticated;
grant update (user_id, endpoint, p256dh, auth, at_time, tz, day_start, lang) on public.reading_reminders to authenticated;
grant select, update, delete on public.reading_reminders to service_role;

create policy "Users can read own reminders" on public.reading_reminders
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own reminders" on public.reading_reminders
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own reminders" on public.reading_reminders
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own reminders" on public.reading_reminders
  for delete to authenticated using ((select auth.uid()) = user_id);

-- A wrong time zone in one row must not stop the job for everyone; at most ten devices per person.
create or replace function public.check_reading_reminder() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.tz) then
    raise exception 'Unknown time zone';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.reading_reminders r
      where r.user_id = new.user_id and r.endpoint <> new.endpoint) >= 10 then
    raise exception 'Too many devices';
  end if;
  return new;
end $$;
revoke all on function public.check_reading_reminder() from public, anon, authenticated;

create trigger check_reading_reminder before insert or update of tz, user_id, endpoint on public.reading_reminders
  for each row execute function public.check_reading_reminder();

-- Devices whose time has come (within 15 minutes) and whose owner has nothing logged today.
create or replace function public.due_reading_reminders()
returns table (user_id uuid, endpoint text, p256dh text, auth text, lang text)
language sql stable security invoker set search_path = '' as $$
  select r.user_id, r.endpoint, r.p256dh, r.auth, r.lang
  from public.reading_reminders r
  cross join lateral (select (now() at time zone r.tz) as local_now) l
  cross join lateral (select (l.local_now - make_interval(hours => r.day_start))::date as d) x
  where mod(1440 + floor(extract(epoch from (l.local_now::time - r.at_time)) / 60)::int, 1440) < 15
    and (r.last_sent is null or r.last_sent < now() - interval '1 hour')
    and not exists (
      select 1 from public.user_docs u
      cross join lateral jsonb_each(coalesce(u.data -> 'days' -> to_char(x.d, 'DD'), '{}'::jsonb)) e
      where u.user_id = r.user_id and u.doc_id = 'log_' || to_char(x.d, 'YYYY-MM')
        and ((jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0)
          or (e.key = 'ch' and jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) > 0)));
$$;
revoke all on function public.due_reading_reminders() from public, anon, authenticated;
grant execute on function public.due_reading_reminders() to service_role;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'reading_reminder_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'reading_reminder_secret');
  end if;
end $$;

-- Only the server functions (service_role) may read or first-time save these.
create function public.push_settings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb) from vault.decrypted_secrets
  where name in ('reading_reminder_secret', 'push_public_key', 'push_private_key')
$$;
create function public.init_push_keys(p_public text, p_private text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('push_keys'));
  if exists (select 1 from vault.secrets where name = 'push_public_key') then return; end if;
  perform vault.create_secret(p_public, 'push_public_key');
  perform vault.create_secret(p_private, 'push_private_key');
end $$;
revoke all on function public.push_settings() from public, anon, authenticated;
revoke all on function public.init_push_keys(text, text) from public, anon, authenticated;
grant execute on function public.push_settings() to service_role;
grant execute on function public.init_push_keys(text, text) to service_role;

select cron.schedule('reading-reminder', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://zvlfbygqpuatvvejrpwq.supabase.co/functions/v1/reading-reminder',
    headers := jsonb_build_object('content-type', 'application/json', 'x-reminder-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'reading_reminder_secret')),
    body := '{}'::jsonb)
  where exists (select 1 from public.due_reading_reminders())
$$);
