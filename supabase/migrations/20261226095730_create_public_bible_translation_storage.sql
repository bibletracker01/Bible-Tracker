create table if not exists public.bible_translations (
    code text primary key check (code in ('roh','csp')),
    translation text not null,
    source text,
    payload jsonb not null,
    updated_at timestamptz not null default now()
  );
  alter table public.bible_translations enable row level security;
  drop policy if exists "Public can read Bible translations" on public.bible_translations;
  create policy "Public can read Bible translations"
    on public.bible_translations for select
    to anon, authenticated
    using (true);
  grant select on public.bible_translations to anon, authenticated;
  revoke insert, update, delete on public.bible_translations from anon, authenticated;