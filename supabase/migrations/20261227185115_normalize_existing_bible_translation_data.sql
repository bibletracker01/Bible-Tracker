-- Restored from supabase_migrations.schema_migrations.
-- Original applied migration version: 20261227185115 (normalize_existing_bible_translation_data).
-- Existing published payloads were copied to the normalized book table and finalized.

-- Restore the normalized import representation from the already published Bible JSON payloads.
-- This copies existing records; it does not generate, rewrite or infer any verse text.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.bible_translations t
    WHERE jsonb_typeof(t.payload->'books') IS DISTINCT FROM 'array'
       OR jsonb_array_length(t.payload->'books') <> 66
       OR t.translation IS DISTINCT FROM t.payload->>'translation'
       OR t.source IS DISTINCT FROM t.payload->>'source'
  ) THEN
    RAISE EXCEPTION 'A Bible translation is not structurally ready for normalization';
  END IF;
END
$$;

INSERT INTO public.bible_translation_books (code, book_index, name, chapters, updated_at)
SELECT
  t.code,
  (b.ordinality - 1)::integer,
  b.book->>'name',
  b.book->'chapters',
  now()
FROM public.bible_translations t
CROSS JOIN LATERAL jsonb_array_elements(t.payload->'books')
  WITH ORDINALITY AS b(book, ordinality)
ON CONFLICT (code, book_index) DO UPDATE
SET name = excluded.name,
    chapters = excluded.chapters,
    updated_at = excluded.updated_at;

DO $$
DECLARE
  item record;
  finalized_books integer;
BEGIN
  FOR item IN SELECT code FROM public.bible_translations ORDER BY code LOOP
    SELECT public.finalize_bible_translation(item.code) INTO finalized_books;
    IF finalized_books <> 66 THEN
      RAISE EXCEPTION 'Translation % finalized with % books, expected 66',
        item.code, finalized_books;
    END IF;
  END LOOP;
END
$$;
