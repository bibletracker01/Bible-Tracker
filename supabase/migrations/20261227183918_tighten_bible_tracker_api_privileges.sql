-- Restrict Data API privileges for Bible Tracker's exposed public schema.
-- Applied to project zvlfbygqpuatvvejrpwq on 2026-12-27.
--
-- Row-level security does not protect TRUNCATE, REFERENCES or TRIGGER privileges.
-- Bible Tracker needs only operation-specific grants governed by its existing RLS
-- policies. This migration leaves all policies and all LifeOS objects untouched.

REVOKE TRUNCATE, REFERENCES, TRIGGER
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;

DO $$
BEGIN
  IF current_setting('server_version_num')::integer >= 170000 THEN
    EXECUTE 'REVOKE MAINTAIN ON ALL TABLES IN SCHEMA public FROM anon, authenticated';
  END IF;
END
$$;

-- Tighten defaults for objects created by the postgres role in public.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;
