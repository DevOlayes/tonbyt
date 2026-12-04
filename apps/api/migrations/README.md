# D1 migrations

Commit ordered SQL migrations in this directory (for example,
`0001_initial_schema.sql`). Apply them to local development first.

The D1 database binding and ID must be provisioned for the development
environment before running remote migrations or deploying. Never point local
or development commands at production.


Applied to the development D1 database:
- `0001_create_users.sql`
- `0002_phase1_profiles_admin.sql`
- `0003_identity_activity_events.sql`
- `0004_backfill_identity_milestones.sql`

Migration 0003 creates the append-only-by-convention, idempotent activity event ledger used by Identity Discovery. Apply future migrations in numeric order and verify the `d1_migrations` table after deployment.
