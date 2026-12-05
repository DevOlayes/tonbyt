# Telegram User ID Age Estimate — fallback method

**Implementation status:** Implemented in the API as a clearly labelled estimate. Not Telegram-verified and not calibrated against an independent TONBYT test cohort.

## Method

When direct Telegram registration-month metadata is unavailable, TONBYT may estimate account age from the authenticated user's numeric Telegram ID. The estimator uses a locally vendored set of 234 reference points from the MIT-licensed `Jobians/telegram-id-age` dataset (repository README/package metadata identify MIT licensing). The dataset is derived from the earlier WizardLoop/CreationDate anchor set and has later points through 15 September 2026.

The implementation:
- uses only the Telegram numeric user ID already authenticated by Telegram Mini App init-data;
- sorts and validates positive private-user ID anchors;
- applies isotonic regression to remove backwards date movements in the noisy anchor sequence before interpolation;
- interpolates only between observed anchors;
- refuses to extrapolate below/above the observed ID range and returns unavailable for those IDs;
- returns an estimated registration timestamp, estimated age in days, three-month eligibility estimate, and explicit low-confidence / uncalibrated labels.

## Important limitations

- Telegram user IDs are not a timestamp and are not a precise account creation date.
- ID allocation is broadly increasing, but allocation rates and anchor quality vary.
- The dataset is sparse and its self-reported accuracy claims have not been independently reproduced by TONBYT.
- The vendored dataset contains 234 anchors and its newest dated point is 15 September 2026 (the largest observed ID is approximately 8.98 billion). IDs outside the current observed numeric range return unavailable; the estimator does not extrapolate. This means some newer accounts created after the newest anchor may remain pending until the dataset is refreshed with independently verified user-ID/date points. Do not extend the range by guessing from channel IDs, group IDs, bot IDs, or a third-party estimate without validating that the ID namespace and provenance match private user accounts.
- Isotonic smoothing makes the interpolation curve monotonic; it does not make the underlying data verified or eliminate estimation error.
- No statistical confidence interval is claimed. The API labels the result `confidence: low` and `uncertainty: not_calibrated`.

## Eligibility semantics

The product owner's rule is authoritative: an account estimated to be at least three calendar months old qualifies; an account estimated to be younger than three months does not. The API distinguishes `eligible_by_estimate` and `not_yet_eligible_by_estimate` from Telegram-verified eligibility. If the estimate is outside the anchor range, eligibility remains pending until another method is available.

Direct Telegram registration metadata remains the preferred source. If direct metadata is obtained, it should take precedence over this fallback and be recorded with its provenance.

## Source and attribution

- Dataset: `Jobians/telegram-id-age`, `dataset.json` — https://github.com/Jobians/telegram-id-age
- Package metadata declares MIT; README also identifies the MIT license.
- Related original anchor project: `WizardLoop/CreationDate` — https://github.com/WizardLoop/CreationDate
- TONBYT's implementation is a separate TypeScript implementation; it does not call the third-party hosted API or require a user's Telegram login credentials/session.

The dataset is retained locally in `telegram-id-anchors.json` so runtime results do not depend on a third-party API.
