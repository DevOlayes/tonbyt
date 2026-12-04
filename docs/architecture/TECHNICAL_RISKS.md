# TONBYT Technical Risks and Open Decisions

| Risk / unknown | Why it matters | Mitigation / gate |
|---|---|---|
| Telegram account-age and activity data availability | Blueprint identity results depend on signals not exposed by the Bot API | Research compliant MTProto/reference-data options; label estimates and confidence; never request login credentials |
| D1 SQLite semantics and scale | Blueprint originally names PostgreSQL; D1 is the owner-selected Cloudflare database | Use SQLite-compatible schema, integer units, constraints and batch writes; load-test against expected workload and current limits |
| Reward ledger concurrency | Duplicate claims or racing requests could over-credit | Unique idempotency keys, database constraints, transactional batch writes, retry-safe handlers and concurrency tests |
| Core cycle timing | Workers are not persistent processes | Persist activation/completion timestamps; derive progress on each request; scheduled work is idempotent |
| Auto-Claim scheduling | Long-running subscriptions cannot depend on timers held in memory | Persist subscription state; use scheduled/queued work and reconciliation |
| Mystery Box randomness and atomicity | Prize fairness, spending and duplicate openings are critical | Cryptographically secure server-side randomness, committed outcome audit record, atomic spend/credit and published probability validation |
| Referral fraud and attribution disputes | Self-referrals and duplicate identities can distort rewards | Immutable attribution rules, one direct level, risk flags, human review and audited corrections |
| Admin compromise | Admin can change rewards and account states | Separate auth, MFA, RBAC, short sessions, confirmations, audit logs and emergency pause |
| D1 operational limits / backup | Query/storage limits and recovery affect production safety | Monitor usage, bound queries, export/backup and rehearse restore before launch |
| R2 asset privacy | Identity cards may contain personal or ranking data | Minimise embedded data, use controlled object access and expiry where appropriate |
| Reward sustainability | Total token supply/allocation is deliberately deferred | Do not invent supply; configure budgets and liabilities; model before public token launch |
| Legal/regulatory treatment | Mystery Boxes, ads and rewards may be regulated | Obtain target-market legal review before enabling these features |
| Visual/functional drift | Three references have different authority | Blueprint controls structure/function; TONBYT 1 controls design feel; TONBYT 2 controls branding |

## Decisions required before production

1. Official Telegram bot and channel references.
2. Identity data provider and compliance approval.
3. Currency integer precision and display rules.
4. Final task catalogue, verification evidence and frequency keys.
5. Mystery Box prizes, probabilities, inventory and legal clearance.
6. Admin MFA/authentication provider.
7. Production domain and environment naming.
8. Expected launch traffic and D1 capacity/limits review.
9. Backup retention, restore objective and alert destination.
10. Reward budget and tokenomics before public token launch.

## Explicit non-goals for initial release

- No X/Twitter tasks.
- No XP, ESP or third internal currency.
- No invented token supply, token price, withdrawal or return promises.
- No second-level referral commissions.
- No client-authoritative rewards, balances or prize outcomes.
