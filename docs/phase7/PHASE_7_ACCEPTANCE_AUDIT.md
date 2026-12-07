# Phase 7 Acceptance Audit — Mystery Boxes

Blueprint source: TONBYT Master Project Blueprint, section 13 “Mystery Gift Boxes” (page 8), section 16 navigation (page 9), section 18 Admin Dashboard (page 10), and platform-wide integrity rules (pages 10–11).

## Implemented in development
- Mystery Boxes are surfaced inside Tasks, not as a sixth main navigation tab.
- Four tiers and exact BYT Points prices: Basic 1,000; Plus 2,500; Premium 5,000; Elite 10,000. Prices are not subject to the global 5% reduction.
- Exact per-tier probabilities from the blueprint: Basic 45/30/15/8/2; Plus 35/30/20/12/3; Premium 30/30/22/15/3; Elite 25/30/25/17/3. Every tier must total exactly 100%.
- Original TONBYT prize ranges are reduced once by the global 0.95 multiplier and rounded consistently with the platform reward rule. Stored launch ranges: Basic small 48–95, medium 96–190, large 191–333, jackpot 475–950; Plus 143–238, 238–380, 381–618, 760–1,425; Premium 285–428, 428–665, 666–950, 1,425–2,375; Elite 475–713, 713–1,045, 1,046–1,520, 2,850–4,750.
- Boost outcomes follow the blueprint: Basic +10% for 1h; Plus +10% for 2h; Premium +20% for 3h; Elite +30% for 4h. Existing Core combined boost cap remains 50%.
- Server-side cryptographically secure weighted outcome selection and unbiased integer prize selection. Runtime validation now rejects incomplete five-outcome tables and non-integer, negative, over-100, or non-100% probability configurations.
- The opening transaction re-checks tier enabled state, current tier price and legal-review status in the same conditional BYT debit statement, closing the configuration-change race between initial catalogue reads and point deduction.
- Idempotency keys are validated at the service boundary; concurrent duplicate requests recover the committed opening after a unique-key race rather than surfacing a duplicate-credit path.
- Atomic BYT Points debit, unique opening/idempotency key, opening history, central TONBYT reward ledger credit, and Core boost record. No replay/double-spend path is intended.
- Reconciliation subtracts Mystery Box BYT Points spends. Admin APIs expose configuration and opening/payout totals; all configuration changes are audited.
- Mystery Box activation is blocked by default until an administrator records legal review. This preserves the blueprint's explicit legal/regulatory review gate before launch. No guaranteed profit or BYT cashback is presented.

## Acceptance tests
- Unit tests validate complete probability tables, exact totals, malformed probability values, weighted selection and global prize adjustment.
- D1 acceptance smoke additionally checks all four user-facing Vault labels, the Basic probability vector, fixed boost values/durations, the four-tier/20-outcome catalogue, point debit, prize credit and duplicate opening/ledger constraints.
- D1 acceptance smoke validates four seeded tiers, exact 100% totals, prices, BYT Points debit, prize ledger credit, opening idempotency, and disabled/legal-review defaults.
- CI validates authenticated user/admin endpoints and builds the Mini App/Admin/API.

## Verification boundary
- CI exercises the full TypeScript/test/migration/SQL-acceptance/build pipeline. Its deployed API smoke job currently verifies Mini App/Admin/API/auth configuration, not a live Mystery Vault open against the development Worker. A fresh dev Worker open-and-replay smoke remains a separate environment check; it is not represented as completed by the CI acceptance SQL.

## Not yet launch-enabled
- Development database seeds all four renamed tiers as enabled and the dev Worker has a test-only legal-gate override. This allows owner testing without falsely recording legal approval. The legal_reviewed flag remains false. Production must not enable the test-mode variable; public activation still requires formal legal review and owner approval.
- Full visual Admin dashboard controls and reporting are part of Phase 8; Phase 7 provides owner-protected configuration and opening-inspection APIs now.
- Real Telegram user opening, wallet/points journey, and visual acceptance are deferred to owner final testing as instructed.
- No production database or Worker is changed.

## TONBYT tier naming update
- Spark Vault (former Basic), Pulse Vault (former Plus), Orbit Vault (former Premium), Nova Vault (former Elite). Stable internal tier keys preserve existing probability, price and reward mappings.
- Development seed enables all four tiers for owner testing. A development-only Worker variable, MYSTERY_BOX_TEST_MODE=true, bypasses only the legal-reviewed opening gate. It does not set legal_reviewed=true. Remove this variable and complete legal review before any public deployment.
