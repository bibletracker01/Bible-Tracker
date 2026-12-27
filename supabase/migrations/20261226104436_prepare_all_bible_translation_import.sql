alter table public.bible_translations drop constraint if exists bible_translations_code_check;
alter table public.bible_translations add constraint bible_translations_code_check check (code in ('roh','seb','slb','ssv','cep','bkr','b21','csp'));
create table if not exists public.bible_import_chunks (
  code text not null,
  chunk_no integer not null,
  content text not null,
  primary key(code, chunk_no)
);
revoke all on public.bible_import_chunks from anon, authenticated;