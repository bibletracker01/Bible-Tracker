alter table public.bible_translations add column if not exists is_complete boolean not null default false;
create table if not exists public.bible_translation_books (
  code text not null references public.bible_translations(code) on delete cascade,
  book_index integer not null check (book_index between 0 and 65),
  name text not null,
  chapters jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (code, book_index)
);
alter table public.bible_translation_books enable row level security;
drop policy if exists "Public can read Bible translation books" on public.bible_translation_books;
create policy "Public can read Bible translation books" on public.bible_translation_books for select to anon, authenticated using (true);
grant select on public.bible_translation_books to anon, authenticated;
revoke insert, update, delete on public.bible_translation_books from anon, authenticated;