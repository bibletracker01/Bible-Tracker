alter table public.bible_translations drop constraint if exists bible_translations_code_check;
alter table public.bible_translations add constraint bible_translations_code_check
  check (code in ('roh','slb','seb','ssv','cep','bkr','b21','csp'));