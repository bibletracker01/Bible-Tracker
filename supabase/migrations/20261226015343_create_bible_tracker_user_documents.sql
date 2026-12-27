
create table if not exists public.user_docs (
  user_id uuid not null references auth.users(id) on delete cascade,
  doc_id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, doc_id)
);
alter table public.user_docs enable row level security;
grant select, insert, update, delete on public.user_docs to authenticated;
drop policy if exists "Users can read own Bible Tracker documents" on public.user_docs;
create policy "Users can read own Bible Tracker documents" on public.user_docs
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can insert own Bible Tracker documents" on public.user_docs;
create policy "Users can insert own Bible Tracker documents" on public.user_docs
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update own Bible Tracker documents" on public.user_docs;
create policy "Users can update own Bible Tracker documents" on public.user_docs
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can delete own Bible Tracker documents" on public.user_docs;
create policy "Users can delete own Bible Tracker documents" on public.user_docs
  for delete to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.summaries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.summaries enable row level security;
grant select, insert, update, delete on public.summaries to authenticated;
drop policy if exists "Users can read own Bible Tracker summary" on public.summaries;
create policy "Users can read own Bible Tracker summary" on public.summaries
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can insert own Bible Tracker summary" on public.summaries;
create policy "Users can insert own Bible Tracker summary" on public.summaries
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update own Bible Tracker summary" on public.summaries;
create policy "Users can update own Bible Tracker summary" on public.summaries
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can delete own Bible Tracker summary" on public.summaries;
create policy "Users can delete own Bible Tracker summary" on public.summaries
  for delete to authenticated using ((select auth.uid()) = user_id);
