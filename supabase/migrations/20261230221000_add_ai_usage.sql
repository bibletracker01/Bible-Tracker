-- Daily counter for the shared Gemini key. Prepared only, waits for the owner's approval.
-- Holds no prompts and no names: "who" is a one-way hash that changes every day.
create table if not exists public.ai_usage (
  day date not null,
  who text not null,
  n integer not null default 0,
  primary key (day, who)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;

-- Takes one request if both the person and the whole app are under their daily limit.
create or replace function public.take_ai_request(p_who text, p_person integer, p_total integer)
returns text language plpgsql security invoker set search_path = '' as $$
declare d date := (now() at time zone 'Europe/Bratislava')::date; t integer; m integer;
begin
  perform pg_advisory_xact_lock(hashtext('ai_usage'));
  delete from public.ai_usage where day < d - 30;
  select coalesce(sum(n), 0), coalesce(sum(n) filter (where who = p_who), 0) into t, m from public.ai_usage where day = d;
  if m >= p_person then return 'person'; end if;
  if t >= p_total then return 'total'; end if;
  insert into public.ai_usage as a (day, who, n) values (d, p_who, 1)
    on conflict (day, who) do update set n = a.n + 1;
  return 'ok';
end $$;
revoke all on function public.take_ai_request(text, integer, integer) from public, anon, authenticated;
grant execute on function public.take_ai_request(text, integer, integer) to service_role;
