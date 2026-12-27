# Supabase migration history

This repository connects to the Supabase project `zvlfbygqpuatvvejrpwq`.

## Important

The production database currently records the 18 migrations listed below before the
security migration added on 2026-12-27. The original SQL bodies for those 18 migrations
were not present in the GitHub repository when this audit was performed, and the
connected Supabase tools expose their version/name records but not the original SQL files.
They are listed here as an inventory, **not recreated or represented as source-controlled
migration files**.

Do not run a guessed reconstruction of these historical migrations against production.
Recover the original migration files from the original developer workspace or a verified
backup, compare them with the live schema, then add them to this directory in their
original version order.

| Version | Recorded migration |
|---|---|
| 20261226004504 | harden_bible_tracker_security |
| 20261226015343 | create_bible_tracker_user_documents |
| 20261226095730 | create_public_bible_translation_storage |
| 20261226104209 | allow_all_eight_bible_translation_codes |
| 20261226104436 | prepare_all_bible_translation_import |
| 20261226110337 | add_secure_bible_translation_import |
| 20261226110459 | add_normalized_bible_translation_books |
| 20261226110539 | add_secure_bible_translation_finalizer |
| 20261226111442 | remove_bible_translation_import_staging |
| 20261226111822 | lifeos_core |
| 20261226111912 | lifeos_initial_access |
| 20261226131816 | allow_public_read_of_bible_translations |
| 20261226153724 | groups_and_shared_progress |
| 20261226155129 | lifeos_workspace_modules |
| 20261226161802 | bible_krillion_core |
| 20261226161835 | bible_krillion_starter_bank |
| 20261226162026 | rollback_krillion_from_private_tracker |
| 20261226231615 | lifeos_index_access_tokens_device_id |
| 20261227183918 | tighten_bible_tracker_api_privileges |

## Migration ownership

- The LifeOS migrations in the production history are recorded for completeness only.
  This maintenance task did not alter, move, drop, or reconfigure any LifeOS schema,
  table, function, or migration.
- The active Bible Tracker schema migrations should be mirrored here when their original
  SQL is recovered.
- The current hardening migration is stored as
  `migrations/20261227183918_tighten_bible_tracker_api_privileges.sql`.

## Reconciliation status

The SQL migration history is not yet fully reproducible from this repository because the
original 18 SQL migration files are missing. The live production migration inventory was
checked after the hardening migration and contains all 19 records above.
