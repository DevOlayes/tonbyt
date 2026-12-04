# Phase 2 — Identity Discovery: Technical Discovery

**Status:** Discovery baseline; no external identity provider selected and no identity result is yet verified.  
**Authority:** TONBYT Master Project Blueprint and `docs/architecture/IMPLEMENTATION_ROADMAP.md`.

## 1. Phase objective

Build an Identity Discovery experience that presents only evidence-backed information about a participant. The feature must distinguish verified facts, user-provided information, TONBYT-observed behaviour, estimates, and unavailable data. It must never turn an estimate into a verified identity claim.

The Phase 2 scope is:
- investigate lawful and technically supportable eligibility/identity data providers;
- define seniority and activity methodology, including confidence and provenance;
- introduce percentiles only when a defensible comparison dataset exists;
- design combined identity titles, history, full and simplified identity cards, and trackable sharing;
- establish consent, privacy, retention, and uncertainty states.

## 2. Telegram data-source constraints

The official Telegram Bot API `User` object exposes basic profile fields such as Telegram user ID, names, username, language code, and optional Premium status. It does not expose a user's Telegram account creation timestamp or a complete account-wide activity history. Bot updates can establish events observed by TONBYT in chats where the bot is present; they are not a historical record of all Telegram activity.

The lower-level Telegram API exposes additional account operations, but using a participant's personal Telegram authorization would require a separate user-authorized session. TONBYT will not ask users for Telegram login codes, passwords, 2FA credentials, or exported session files, and will not collect personal session keys to infer account age or activity.

**Consequences:**
- Do not label a Telegram account as a particular age based only on its numeric user ID.
- Do not describe TONBYT-observed activity as total Telegram activity.
- Do not imply that Telegram Premium status, username presence, profile completeness, or public profile details prove identity or seniority.
- Do not scrape, purchase, or rely on undocumented account-age databases without a documented lawful basis, provenance, accuracy assessment, and provider contract.

## 3. Candidate evidence categories

| Category | Potential evidence | Permitted presentation |
|---|---|---|
| Telegram profile | Fields returned by authenticated Telegram Mini App/Bot API context | Profile facts with source and observation time; not identity verification |
| TONBYT tenure | First successful TONBYT account observation and subsequent platform events | “TONBYT member since…”; explicitly platform tenure, not Telegram account age |
| TONBYT activity | Check-ins, completed tasks, referrals, Core participation and other confirmed TONBYT events | TONBYT activity summary over a stated time window |
| External eligibility | A future vetted provider or verifiable credential, if available | Only the exact attribute the provider verifies, with consent, provenance and expiry |
| User-supplied claims | Information voluntarily entered by the participant | Clearly marked as self-reported; never presented as independently verified |

## 4. Seniority and activity methodology — initial guardrails

### Seniority
Keep separate measures rather than combining unlike concepts:
1. **TONBYT tenure:** elapsed time since the first trusted TONBYT account record.
2. **External account seniority:** unavailable until a compliant, reliable source is identified and validated.
3. **Eligibility status:** a separate provider-derived result, with its own criteria and expiry.

Never estimate Telegram account creation date from Telegram user ID ranges. If no trustworthy external source is available, show “Not available” or “Not verified”, not an invented date or score.

### Telegram Activity (Identity Discovery)
Telegram Activity is the estimate of a user's Telegram usage described in the Master Project Blueprint. It is not the same as activity inside TONBYT. The Bot API does not expose complete account-wide Telegram activity or message history. Do not populate Telegram Activity categories, combined identity titles, or percentiles from TONBYT check-ins, tasks, referrals, or Core events. A legitimate and privacy-compliant source/method must be researched, validated, and approved before presenting an estimated Telegram Activity result. Until then, show a clear pending/unavailable state.

### TONBYT participation (separate platform metric)
TONBYT participation may be summarised separately using server-confirmed TONBYT events, not client-submitted totals. Each metric must declare its event definition, time window, exclusions, and last-updated timestamp. Keep distinct measures (for example, recent participation and cumulative participation) rather than hiding them inside an opaque score. Exclude failed, reversed, duplicate, or unverified events. Label these measures as TONBYT participation; never call them Telegram Activity or use them as a substitute for the blueprint's Identity Discovery dimension.

### Confidence and provenance
Every displayed result must carry internal metadata:
- source/provider and source record reference;
- exact attribute being asserted;
- observation or verification timestamp;
- method/version used to calculate it;
- confidence/status classification;
- expiry or re-check date where applicable.

Use explicit states such as **Verified**, **TONBYT-observed**, **Self-reported**, **Estimated**, **Unavailable**, **Expired**, and **Unable to verify**. Do not display a numeric confidence percentage until a calibrated method and validation dataset exist.

### Percentiles
Do not calculate or display percentiles until TONBYT has a sufficiently large, representative, privacy-safe comparison cohort and a documented methodology. State cohort definition, sample size, measurement window, and calculation version. Suppress small cohorts to reduce re-identification risk.

## 5. Provider evaluation gate

No provider is approved yet. Any candidate must be assessed for:
- evidence that it can actually verify the exact requested attribute;
- official API/documentation and stable service availability;
- lawful basis, consent flow, privacy notice, data-processing terms, retention and deletion;
- coverage, false-positive/false-negative rates, freshness and independent validation;
- security model, data minimisation, breach history and sub-processors;
- pricing, rate limits, service levels and vendor lock-in;
- whether the same result can be achieved using TONBYT-observed data instead.

A provider that merely estimates account age from an ID, scrapes public traces, or requests personal Telegram credentials is not acceptable.

## 6. Privacy, consent and sharing requirements

- Explain what data is collected, why, from which source, and how long it is retained before collection.
- Obtain explicit, purpose-specific consent before optional external verification or public sharing.
- Make sharing opt-in, revocable, and limited to the selected card fields.
- Use opaque, revocable share identifiers; do not expose Telegram user IDs or private provider payloads in public URLs.
- Provide deletion/withdrawal handling and define what must be retained for security or legal reasons.
- Keep raw provider payloads only when necessary; prefer storing minimal claims, provenance, timestamps and provider references.
- Do not expose sensitive personal attributes or infer protected traits.

## 7. Product and implementation gates

Before connecting a provider or publishing a score:
1. Product owner confirms the exact identity attributes and eligibility rules in the master blueprint.
2. Provider passes the evaluation gate above, or TONBYT-observed metrics are explicitly chosen instead.
3. Calculation definitions, edge cases, confidence labels and versioning are reviewed.
4. D1 schema and API contracts are designed around provenance and consent.
5. Full and simplified card content is approved, including unavailable/uncertain states.
6. Sharing privacy and revocation behaviour are specified.

Until these gates pass, any interface work must use clearly labelled illustrative placeholders and must not imply live verification or fabricate a participant's score, title, history, or percentile.

## 8. Current discovery conclusion

The official Telegram Bot API does not provide the historical account-age or account-wide activity fields required to verify Telegram seniority and activity directly. No external provider has been approved. TONBYT can reliably begin with its own first-seen date and server-confirmed TONBYT activity, while external identity/eligibility verification remains an open research item.

This document records constraints and safeguards; it does not change TONBYT economics, eligibility rules, or the Master Project Blueprint.


## 9. Initial TONBYT activity calculation specification

This is the first operational calculation contract for the TONBYT activity ledger. It deliberately reports separate counts rather than a composite identity score.

### Included engagement events
Only the following successful, server-confirmed events contribute to engagement metrics:
- `checkin_completed`
- `task_completed`
- `referral_qualified`
- `core_cycle_collected`

The following are retained as lifecycle milestones for a participant timeline, but are excluded from engagement totals and active-day calculations:
- `account_created`
- `onboarding_completed`

A client request, screen view, failed action, duplicate submission, or unverified claim is not an engagement event. Each event must be emitted by the server only after the corresponding business action succeeds. Idempotency keys prevent retries from inflating counts.

### Reported measures
- **Lifetime engagement events:** all included engagement events recorded for the participant.
- **Engagement events — last 7 days:** included events in the rolling seven-day window ending at calculation time.
- **Engagement events — last 30 days:** included events in the rolling 30-day window ending at calculation time.
- **Active days — last 30 days:** distinct UTC calendar dates on which at least one included engagement event occurred. Multiple events on one date count as one active day.
- **Last engagement:** timestamp of the latest included engagement event.

All windows are rolling, not calendar weeks or months. The API states the window definition. The Mini App presents counts and labels without converting them into a score, rank, streak, or claim of consistency.

### Status and interpretation
- **Awaiting first activity:** no included engagement event has been recorded. Lifecycle milestones may still appear in the timeline.
- **TONBYT-observed:** at least one included engagement event exists. This means the platform observed the event; it is not proof of real-world identity or total Telegram activity.
- **Percentile withheld:** remains the state until a representative, privacy-safe cohort and documented methodology are approved.

No threshold for “active”, “consistent”, “high activity”, streaks, or identity titles is introduced here. Those require explicit product approval against the master blueprint and enough reliable history. Do not infer or manufacture missing historical events when this ledger is introduced.

### Data integrity and privacy
Store only event type, server source, optional internal reference, idempotency key, event timestamp and user relation. Never accept event type, activity count, reward amount, or timestamp as authoritative from the Mini App. Do not use this ledger to credit TON or BYT Points; reward accounting remains a separate backend-validated system. Public identity cards and share links remain out of scope until consent, selected fields, expiry and revocation are specified.


## 9. Product terminology correction and implementation status

The Master Project Blueprint's Identity Discovery has two Telegram dimensions: Telegram Seniority and estimated Telegram Activity. TONBYT tenure and TONBYT participation are separate platform facts and must not be substituted for either Telegram identity dimension.

Current implementation status:
- Telegram Seniority: unavailable pending a compliant, validated account-age verification source.
- Telegram Activity: pending research and validation of legitimate Telegram usage signals.
- Combined identity title: not implemented; must wait for both dimensions.
- Percentile rankings: withheld until a representative privacy-safe cohort and validated calculation method exist.
- TONBYT tenure and engagement-event history: implemented as a separate platform participation record; this is not Telegram Identity Discovery.
- Account eligibility (> four months): not yet implemented because no provider/method has been approved. Do not silently allow this requirement to be treated as complete; uncertain cases require verification or conservative review as specified in the blueprint.
