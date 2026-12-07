# Phase 8 — Admin completion acceptance audit

**Status:** In progress — first operational-control increment implemented; complete phase exit is not yet claimed.  
**Repository:** DevOlayes/tonbyt, branch main  
**Scope authority:** TONBYT Implementation Roadmap, Phase 8.

## Existing modules retained

The Admin application already contains the owner-controlled Founders campaign and review centre, task catalogue and evidence-review queue, challenge controls, social destination controls, Core settings and boosts, reward policies/budget/reconciliation, Mystery Vault configuration/opening inspection, Telegram webhook controls, and user overview. These are retained rather than rebuilt.

## Phase 8 increment delivered

- Added migration 0039 with auditable platform-control settings, configuration history, manual risk-review records, and member support/dispute cases.
- Added server-side emergency pause and per-feature gates for Core, check-ins, tasks, referrals and Mystery Vault openings. The owner can change controls only with a recorded reason. Admin reward-approval routes are blocked during the emergency pause. Referral stage/milestone/commission and Founders reward services also honor the referral/platform pause.
- Added owner-only control and configuration-history APIs; audit-log filtering; user CSV export and user detail inspection; platform analytics; administrator account list/create/deactivate/role-management APIs.
- Added a member support-case intake/read API and Admin case assignment/resolution queue.
- Added a manual risk-review queue. Manual review records are not treated as proof of fraud and do not automatically penalize accounts.
- Added Admin UI panels for operational analytics, user export, owner emergency controls, support cases, manual risk reviews, audit/configuration history, administrator account creation/deactivation, and per-user balance/reward-history inspection.
- User exports are restricted to owner/admin roles and CSV cells beginning with spreadsheet formula/control characters are neutralized.
- Added Phase 8 D1 acceptance SQL to CI.

## Additional Phase 8 modules implemented

- Added a first-class member-facing Mini App support form with category, subject and description validation, authenticated case creation, and member-visible case history/status.
- Added owner-controlled administrator role editing with server-side role allowlisting, owner protection and distinct audit records.
- Added periodic administrator access-review records with reviewer, decision, notes and timestamp; owner-only review actions are visible in the Admin account table.
- Added date-window operational analytics and a downloadable CSV report for the selected range.
- Added operational notification campaign drafts and an owner-only, manually confirmed Telegram dispatch workflow. Dispatch is gated by the emergency pause and the notifications feature control, sends at most ten recipients per batch, and records per-recipient success/failure. Failed deliveries are not silently retried.
- Added system-generated risk signals for repeated rejected task submissions and unusual referral bursts. Signals are explicitly review-only; no automated account penalties or fraud determinations are applied.
- Added Phase 8 acceptance coverage for administrator access reviews, notification campaign delivery records, and risk-signal review.

## Verification

CI run 619 passed dependency installation, TypeScript, ordered D1 migrations, Phase 5–8 SQL acceptance, unit tests and the deployment build. It includes the support-intake, emergency-pause, administrator-role, notification authorization/pause-gating, and CSV-safety tests. Run 621 is validating the optional development-deployment workflow changes.

The existing deployed API smoke job passed. A new optional CI deployment job now targets only `tonbyt-api-dev` and `tonbyt-dev`; when Cloudflare deployment credentials are available it applies migrations 0040–0042, deploys the development Worker, and runs protected-endpoint smoke checks for the new Phase 8 routes. If credentials are not configured, those remote checks are explicitly skipped. No production configuration is changed.

## Remaining Phase 8 work

- Extend endpoint-level authorization tests to cover access-review mutation, support-case ownership isolation, risk-signal review outcomes and the full administrator-account lifecycle. Existing tests already cover support intake authentication/validation, viewer denial for owner-only administrator/export/notification/risk-scan actions, owner self-deactivation protection, emergency-pause enforcement and CSV formula-injection handling.
- If the development Worker deployment job runs, verify campaign draft creation and a controlled Telegram delivery with a designated test recipient. CI does not send real Telegram messages and no delivery is claimed.
- Verify analytics date filtering and report export through the deployed development Admin interface.
- Add dispute escalation policy/ownership rules if required by the final Phase 8 blueprint; risk signals are implemented as review-only prompts and never trigger automatic penalties.
- Add tests for endpoint authorization across owner/admin/support/viewer roles, emergency-pause enforcement, CSV escaping, support-case ownership, and admin-account lifecycle.
- Run development Worker smoke checks for platform pause/resume and feature-specific pause, member support-case creation, audit history, and admin exports.

## Safety and product constraints

- Owner-only emergency controls; all changes require a reason and create both configuration-history and audit records.
- Feature controls do not override the independent Mystery Vault legal-review gate.
- No Admin MFA is added; the owner's prior product decision remains authoritative. Password security, role checks, eight-hour sessions, and audit history remain required.
- Production remains untouched. Development testing must not be described as production acceptance.
