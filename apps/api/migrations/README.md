# D1 migrations

Commit ordered SQL migrations in this directory (for example,
`0001_initial_schema.sql`). Apply them to local development first.

The D1 database binding and ID must be provisioned for the development
environment before running remote migrations or deploying. Never point local
or development commands at production.


Verified applied to the `tonbyt-dev` D1 database on 5 December 2026:
- `0001_create_users.sql` through `0015_core_cycle_activated_event.sql` (all migrations, in numeric order).

The applied migration history was checked against `d1_migrations`; the Phase 4 schema includes Core cycles, progress, boosts, Auto-Claim, daily check-ins, reward-ledger support, and seeded check-in settings. Migration 0015 aligns the activity-event type constraint with the server-side event union, including `core_cycle_activated`.

Before applying future migrations, verify the target is the development database, apply in numeric order, and confirm the `d1_migrations` table. Never point local or development commands at production.

Migration 0035 adds Mystery Box tiers, outcome probabilities, legal-review activation gate, opening history and central reward-ledger support. Apply to development D1 only after CI migration smoke passes.

Migration 0039 adds Phase 8 Admin platform controls, configuration history, risk reviews, and member support/dispute cases. CI applies and verifies the migration in its local D1 acceptance run. Apply to the development D1 database only after the full CI run passes; production remains untouched.

Migration 0040 adds auditable administrator access reviews. Migration 0041 adds owner-authored operational notification campaigns and per-recipient Telegram delivery records. Migration 0042 adds automated, review-only risk signals; these signals never impose automatic account penalties. CI applies and acceptance-tests all three migrations locally before any development deployment.

Verified on 7 December 2026 against the exact `tonbyt-dev` D1 database: migrations 0039–0042 are recorded in `d1_migrations` (IDs 39–42); all seven Phase 8 platform controls are present with `platform_paused=0` and the six feature controls enabled. The new access-review, notification-campaign/delivery, and risk-signal tables are present. Production was not accessed or changed.

Migration 0043 adds per-user session-version revocation. Incrementing a member's version invalidates all previously issued member tokens without deleting their profile, rewards, referrals, or activity records.

Migration 0061 adds encrypted reusable referral and identity share tokens, one active referral link per user, one active link per identity-card variant, and an expiry-aware Telegram prepared-message cache. Identity links are revoked when a newer identity result is shared. CI applies and tests this migration locally before development deployment.

Migration 0067 adds the owner-managed marketer and influencer programme: Telegram-ID invitations, isolated marketer dashboards, settled-sale commission records, and auditable manual payout allocations. The programme starts disabled and requires an administrator to select the introductory commission-window rule before enabling it. CI applies and validates this migration locally before any development deployment.

Migration 0069 adds owner-managed Telegram channel broadcast drafts, reusable media/caption templates, and auditable one-message channel delivery records. CI applies and validates this migration locally before development deployment.
