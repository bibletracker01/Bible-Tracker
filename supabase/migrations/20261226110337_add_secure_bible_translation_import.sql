create or replace function public.append_bible_translation_books(
  p_code text,
  p_translation text,
  p_source text,
  p_language text,
  p_books jsonb,
  p_reset boolean default false
) returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare n integer;
begin
  if p_code not in ('roh','seb','slb','ssv','cep','bkr','b21','csp') then
    raise exception 'Unsupported Bible translation code: %', p_code;
  end if;
  if jsonb_typeof(coalesce(p_books,'[]'::jsonb)) <> 'array' then
    raise exception 'Books must be a JSON array';
  end if;
  if p_reset then
    insert into public.bible_translations(code,translation,source,payload,updated_at)
    values (p_code,p_translation,p_source,
      jsonb_build_object('translation',p_translation,'source',p_source,'language',p_language,'books',coalesce(p_books,'[]'::jsonb)),
      now())
    on conflict(code) do update set
      translation=excluded.translation,
      source=excluded.source,
      payload=excluded.payload,
      updated_at=now();
  else
    update public.bible_translations
       set payload=jsonb_set(
             coalesce(payload,'{}'::jsonb),
             '{books}',
             coalesce(payload->'books','[]'::jsonb) || coalesce(p_books,'[]'::jsonb),
             true),
           updated_at=now()
     where code=p_code;
    if not found then
      raise exception 'Translation % has not been initialized; send reset=true first', p_code;
    end if;
  end if;
  select jsonb_array_length(payload->'books') into n
    from public.bible_translations where code=p_code;
  return n;
end;
$$;
revoke all on function public.append_bible_translation_books(text,text,text,text,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.append_bible_translation_books(text,text,text,text,jsonb,boolean) to service_role;