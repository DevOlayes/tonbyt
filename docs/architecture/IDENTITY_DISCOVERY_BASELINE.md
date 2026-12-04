# Telegram Identity Discovery — Baseline Implementation

## Result lifecycle
- The API computes a baseline identity snapshot on the first authenticated identity-summary request and persists it in `identity_results`.
- Onboarding completion also ensures a complete result exists. The operation is idempotent: an existing complete result is reused rather than creating duplicate history rows.
- Identity history and share links read the persisted result, so sharing cannot silently recalculate a different title.

## Seniority estimate
- Uses the vendored public Telegram numeric-ID/date anchors with monotonic smoothing and interpolation.
- IDs outside the observed anchor range use a nearest-edge linear extrapolation, clamped to Telegram's launch date and the current date.
- All numeric-ID-derived dates are explicitly low-confidence and uncalibrated estimates. They are not dates supplied or verified by Telegram.
- The minimum account-age rule remains three calendar months. The estimate is not proof of account age; users close to the boundary may be misclassified. A direct Telegram registration-month source is not exposed by the Bot API.

## Activity estimate
- The baseline activity category is a **public profile-footprint proxy**, based only on username presence, profile-photo presence and language metadata already supplied by Telegram authentication.
- It does not inspect private chats, last-seen status, phone numbers, other conversations, or TONBYT engagement events.
- TONBYT tasks, check-ins, referrals and Core collections remain separate participation metrics.
- The score is a deterministic 0–100 proxy, not a measure of actual Telegram usage. Confidence is low.

## Percentiles
- Population percentiles remain withheld. The current user base is not treated as a representative Telegram population, and no percentile is fabricated from the local profile score.
- The five-by-five identity title is generated from the seniority and activity categories. The stored percentile fields remain null until a representative cohort and validated percentile method exist.

## Capacity and operational limits
- The baseline calculation is local and synchronous, with no third-party API dependency on onboarding.
- The automated 15,000-profile test exercises the calculation path only; it is not a production D1/Worker load test and does not certify 15,000 live onboarding writes in 24 hours.
- Production capacity still requires a deployed Worker + D1 load test using realistic authentication, database writes, burst traffic and the account's actual Cloudflare plan limits.
