-- Read-only structural assertions for Bible translation storage.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.bible_translations) <> 8 THEN
    RAISE EXCEPTION 'Expected 8 stored Bible translations';
  END IF;

  IF EXISTS (
    SELECT t.code
    FROM public.bible_translations t
    LEFT JOIN public.bible_translation_books b ON b.code = t.code
    GROUP BY t.code, t.is_complete, t.payload
    HAVING count(b.book_index) <> 66
       OR min(b.book_index) <> 0
       OR max(b.book_index) <> 65
       OR t.is_complete IS DISTINCT FROM true
       OR jsonb_array_length(t.payload->'books') <> 66
  ) THEN
    RAISE EXCEPTION 'A translation is not fully represented in both Bible storage tables';
  END IF;
END
$$;
