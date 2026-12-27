create or replace function public.finalize_bible_translation(p_code text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n integer;
  p jsonb;
begin
  if p_code not in ('roh','slb','seb','ssv','cep','bkr','b21','csp') then
    raise exception 'Unsupported Bible translation code: %', p_code;
  end if;

  select count(*) into n
  from public.bible_translation_books
  where code = p_code;

  if n <> 66 then
    raise exception 'Translation % has % books; expected 66', p_code, n;
  end if;

  select jsonb_build_object(
    'translation', t.translation,
    'source', t.source,
    'language', coalesce(t.payload->>'language',''),
    'books', (
      select jsonb_agg(
        jsonb_build_object('name', b.name, 'chapters', b.chapters)
        order by b.book_index
      )
      from public.bible_translation_books b
      where b.code = p_code
    )
  )
  into p
  from public.bible_translations t
  where t.code = p_code;

  update public.bible_translations
  set payload = p, is_complete = true, updated_at = now()
  where code = p_code;

  return n;
end;
$$;

revoke all on function public.finalize_bible_translation(text) from public, anon, authenticated;
grant execute on function public.finalize_bible_translation(text) to service_role;