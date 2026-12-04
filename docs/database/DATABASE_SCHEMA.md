# TONBYT Database Design

**Status:** Logical schema proposal; physical D1 migrations follow review.  
**Engine:** Cloudflare D1 / SQLite semantics.

## 1. Conventions

- Primary keys: opaque text IDs (UUID/ULID generated server-side) unless a compact integer key is justified.
- Telegram IDs: store as TEXT to avoid JavaScript integer precision loss.
- Currency amounts: INTEGER smallest internal units; never FLOAT/REAL.
- Timestamps: UTC integer milliseconds (one convention throughout).
- Booleans: SQLite INTEGER 0/1 with CHECK constraints.
- JSON: TEXT only for bounded metadata where a normalised relation is not warranted.
- All user-owned records reference internal user IDs; Telegram usernames are display metadata, not identity keys.
- Every migration is numbered, reviewed and committed. Never edit an already-applied migration.

## 2. Core tables

### Accounts and identity
- `users`: id, telegram_user_id UNIQUE, username, first_name, last_name, language_code, status, created_at, updated_at.
- `user_sessions`: id, user_id, token_hash, expires_at, revoked_at, created_at.
- `eligibility_checks`: id, user_id, result, method, registration_month nullable, confidence, checked_at, evidence_reference nullable.
- `identity_results`: id, user_id, seniority_category, activity_category, combined_title, seniority_percentile nullable, activity_percentile nullable, confidence, calculated_at, methodology_version.
- `identity_history`: immutable prior result snapshots and calculation metadata.

### Economy and audit
- `currency_balances`: user_id, currency_code constrained to TONBYT or BYT, balance_integer, updated_at; unique (user_id, currency_code).
- `reward_transactions`: id, user_id, currency_code, amount_integer, transaction_type, source_feature, related_event_id, config_version_id nullable, status, created_at, actor_admin_id nullable, reason nullable.
- `reward_events`: id, user_id, event_type, source_reference, idempotency_key UNIQUE, status, created_at, processed_at.
- `reward_config_versions`: id, config_key, config_json, effective_from, effective_until nullable, published_by, created_at.
- `admin_audit_logs`: id, admin_id, action, target_type, target_id, reason, before_json, after_json, created_at.

### Core and engagement
- `core_levels`: level_key, qualification_json, base_reward_integer, duration_seconds, effective_from.
- `core_cycles`: id, user_id, level_key, activated_at, completes_at, collected_at nullable, state, base_reward_integer, applied_boost_basis_points, reward_integer, config_version_id.
- `core_boosts`: id, user_id, boost_type, percentage_basis_points, starts_at, expires_at, source_event_id.
- `auto_claim_subscriptions`: id, user_id, starts_at, ends_at, status, purchased_with_byt, created_at.
- `checkins`: id, user_id, eligible_date, streak_day, tonbyt_reward_integer, byt_reward_integer, grace_day_used, created_at; unique (user_id, eligible_date).
- `checkin_streaks`: user_id, current_streak, longest_streak, grace_days_available, last_checkin_date, updated_at.

### Tasks and community
- `tasks`: id, title, description, category, frequency, verification_method, tonbyt_reward_integer, byt_reward_integer, starts_at, ends_at, participant_limit, status, config_version_id.
- `task_submissions`: id, task_id, user_id, status, evidence_reference, reviewer_admin_id nullable, review_reason nullable, submitted_at, reviewed_at nullable.
- `task_completions`: id, task_id, user_id, completion_key, completed_at; unique (task_id, user_id, completion_key).
- `challenges`: id, title, rules_json, starts_at, ends_at, status, config_version_id.
- `challenge_progress`: id, challenge_id, user_id, progress_json, status, updated_at.

### Referrals, Founders and boxes
- `referrals`: id, referrer_user_id, referred_user_id UNIQUE, referral_code, attributed_at, status; enforce no self-referral.
- `referral_stages`: id, referral_id, stage_key, qualified_at, reward_event_id UNIQUE.
- `referral_commissions`: id, referrer_user_id, referred_user_id, core_cycle_id UNIQUE, eligible_core_amount_integer, commission_integer, created_at.
- `referral_milestones`: id, user_id, milestone_key, reward_event_id UNIQUE, achieved_at.
- `founders_campaigns`: id, name, starts_at, ends_at, requirements_json, status, config_version_id.
- `founders_members`: id, campaign_id, user_id, tier, qualification_status, qualified_at; unique (campaign_id, user_id).
- `box_tiers`: id, tier_key, price_byt_integer, status, config_version_id.
- `box_prizes`: id, tier_id, prize_key, probability_basis_points, tonbyt_amount_integer, byt_amount_integer, inventory_limit nullable.
- `box_openings`: id, user_id, tier_id, spent_byt_integer, outcome_json, reward_event_id UNIQUE, opened_at.

### Wallet, notifications and operations
- `wallet_connections`: id, user_id, address, network, verified_at, disconnected_at.
- `notifications`: id, user_id, channel, template_key, payload_json, status, scheduled_at, sent_at.
- `fraud_flags`: id, user_id, category, risk_score, status, evidence_json, reviewed_by nullable, created_at.
- `support_disputes`: id, user_id, category, description, status, assigned_admin_id nullable, resolution nullable, created_at, resolved_at nullable.
- `admin_users`, `admin_roles`, `admin_permissions`, `admin_user_roles`: separate admin identity and RBAC records.
- `platform_settings`: key, value_json, version, effective_from, updated_by, updated_at.
- `leaderboard_snapshots`: id, period_key, generated_at, results_reference.

## 3. Ledger and balance invariants

1. Every balance change creates a ledger transaction.
2. A reward event's idempotency key is unique; duplicate submissions cannot credit twice.
3. Ledger rows are append-only. Corrections use compensating entries with reason and authorisation, never silent edits/deletes.
4. Balance projection updates and ledger inserts occur in one D1 transactional batch.
5. Reward calculation, eligibility, source verification and duplicate checks are server-side.
6. 5% global reward adjustment is applied exactly once to eligible rewards; 8% referral commission is excluded from that reduction.
7. Referral commission applies only to eligible TONBYT Core earnings actually collected by direct referrals; not BYT or unrelated rewards.
8. Mystery Box spend and prize credit must be committed atomically with one unique opening event.
9. Configuration changes are versioned and apply prospectively.
10. Daily check-in uniqueness is enforced by database constraint.

## 4. Indexes to plan

Unique index on users.telegram_user_id; reward_events.idempotency_key; referrals.referred_user_id; checkins(user_id, eligible_date); task completion unique key; referral_commissions.core_cycle_id; box_openings.reward_event_id. Add lookup indexes for user status, task status/time windows, Core state/completion, referral owner, ledger user/time, admin audit target/time and fraud queue status.

## 5. D1-specific cautions

This is not a PostgreSQL schema. Use SQLite-compatible SQL and validate supported DDL/constraint behaviour against D1. Use bound parameters. Avoid long-running transactions and unbounded scans. Confirm current D1 row, query, storage and execution limits before launch. Define backup/export and restore tests. Multi-statement reward operations must be tested with D1 batch semantics and unique constraints.

## 6. Items to resolve before physical migrations

- Confirm integer unit precision and display formatting for both currencies.
- Decide whether percentile values are withheld until a defensible population dataset exists.
- Confirm identity verification data source and lawful retention.
- Define all task completion keys and frequency windows.
- Define exact Mystery Box tier/prize catalogue and probability totals from blueprint pages 7–8.
- Define admin identity provider and MFA method.
- Confirm final naming for BYT Points currency code (proposed internal code: BYT).
