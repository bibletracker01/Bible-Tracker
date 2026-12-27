-- Read-only privilege assertions for the current Bible Tracker API hardening.
-- Run after applying the corresponding production migration.

DO $$
BEGIN
  IF has_table_privilege('anon', 'public.user_docs', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.user_docs', 'TRUNCATE') THEN
    RAISE EXCEPTION 'TRUNCATE must not be granted to anon/authenticated';
  END IF;

  IF NOT has_table_privilege('anon', 'public.bible_translations', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous Bible translation reading must remain available';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.user_docs', 'INSERT') THEN
    RAISE EXCEPTION 'Signed-in users must still be able to save their own user docs';
  END IF;

  IF NOT has_column_privilege('authenticated', 'public.groups', 'plan', 'UPDATE') THEN
    RAISE EXCEPTION 'Group shared-plan updates must remain available';
  END IF;

  IF has_column_privilege('authenticated', 'public.groups', 'owner_id', 'UPDATE') THEN
    RAISE EXCEPTION 'A group member must not be able to update group ownership directly';
  END IF;
END
$$;
