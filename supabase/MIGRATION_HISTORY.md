# Supabase migration history

Project: `zvlfbygqpuatvvejrpwq`

The production migration inventory was recovered directly from
`supabase_migrations.schema_migrations`. The original SQL statement arrays are now
mirrored in this repository for every non-LifeOS migration. The contents were copied
from the recorded applied statements; they were not reconstructed from memory.

## Bible Tracker and historical non-LifeOS migrations

| Version | Migration | Repository file |
|---|---|---|
| 20261226004504 | harden_bible_tracker_security | `migrations/20261226004504_harden_bible_tracker_security.sql` |
| 20261226015343 | create_bible_tracker_user_documents | `migrations/20261226015343_create_bible_tracker_user_documents.sql` |
| 20261226095730 | create_public_bible_translation_storage | `migrations/20261226095730_create_public_bible_translation_storage.sql` |
| 20261226104209 | allow_all_eight_bible_translation_codes | `migrations/20261226104209_allow_all_eight_bible_translation_codes.sql` |
| 20261226104436 | prepare_all_bible_translation_import | `migrations/20261226104436_prepare_all_bible_translation_import.sql` |
| 20261226110337 | add_secure_bible_translation_import | `migrations/20261226110337_add_secure_bible_translation_import.sql` |
| 20261226110459 | add_normalized_bible_translation_books | `migrations/20261226110459_add_normalized_bible_translation_books.sql` |
| 20261226110539 | add_secure_bible_translation_finalizer | `migrations/20261226110539_add_secure_bible_translation_finalizer.sql` |
| 20261226111442 | remove_bible_translation_import_staging | `migrations/20261226111442_remove_bible_translation_import_staging.sql` |
| 20261226131816 | allow_public_read_of_bible_translations | `migrations/20261226131816_allow_public_read_of_bible_translations.sql` |
| 20261226153724 | groups_and_shared_progress | `migrations/20261226153724_groups_and_shared_progress.sql` |
| 20261226161802 | bible_krillion_core | `migrations/20261226161802_bible_krillion_core.sql` |
| 20261226161835 | bible_krillion_starter_bank | `migrations/20261226161835_bible_krillion_starter_bank.sql` |
| 20261226162026 | rollback_krillion_from_private_tracker | `migrations/20261226162026_rollback_krillion_from_private_tracker.sql` |
| 20261227183918 | tighten_bible_tracker_api_privileges | `migrations/20261227183918_tighten_bible_tracker_api_privileges.sql` |
| 20261227185115 | normalize_existing_bible_translation_data | `migrations/20261227185115_normalize_existing_bible_translation_data.sql` |
| 20261230213710 | add_reading_reminders | `migrations/20261230213710_add_reading_reminders.sql` |
| 20261230213837 | add_ai_usage | `migrations/20261230213837_add_ai_usage.sql` |
| 20261230214105 | fix_due_reading_reminders_access | `migrations/20261230214105_fix_due_reading_reminders_access.sql` |

The last three were applied on 2026-12-30 with the owner's approval, together with the edge functions
`reading-reminder` and `gemini` (both `verify_jwt = false`, they check their callers themselves):

- Reminder with the app closed: the pg_cron job `reading-reminder` runs every 5 minutes. Its shared
  secret and the notification (VAPID) keys were generated on the server and exist only in Vault.
- Shared Gemini key: the owner adds the function secret `GEMINI_API_KEY`. People have no limit; each
  request is counted (who, when, no content) for 90 days. `app_admins` holds who sees the overview
  and can turn on the alert at 70 % of `ai_settings.day_limit`; rows are added only by SQL.

## Applied on 31 December 2026

- `migrations/20261231085630_add_group_dashboard.sql` adds `groups.dash` (shared group
  dashboard posts). It is additive and approved by the owner. Production also holds a second
  record of the same statements, `20261231121901`, which changed nothing.

## LifeOS migrations intentionally left alone

The following four records remain in the production Supabase history but are not copied,
replayed, edited or otherwise acted on in this task, at the user's request:

- `20261226111822 lifeos_core`
- `20261226111912 lifeos_initial_access`
- `20261226155129 lifeos_workspace_modules`
- `20261226231615 lifeos_index_access_tokens_device_id`

No LifeOS schema, table, function, edge function or migration was modified.

## Current status and safe use

- Production reports 23 migration records; all 19 non-LifeOS SQL migration files are tracked here.
- The security migration `20261227183918` has already been applied to production.
- `20261227185115` copied the existing 8 translation payloads into the normalized book table (66 rows per translation) and finalized each record. It preserved the original JSON books arrays byte-for-byte at the JSON value level (verified with MD5 hashes).
- These files are a historical mirror. Do not execute old migrations against the already
  migrated production database. Use the Supabase migration workflow for future changes.
- `tests/security_privileges.sql` contains read-only privilege assertions for the current
  API hardening.
