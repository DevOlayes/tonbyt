# Telegram Activity — Methodology Investigation

**Status:** Research completed; no Telegram-wide activity score is claimed or exposed yet.

## What Telegram exposes

Telegram's MTProto `UserStatus` can be one of:
- `userStatusOnline` — online until an expiry timestamp;
- `userStatusOffline` — last online timestamp;
- `userStatusRecently` — last seen recently;
- `userStatusLastWeek`;
- `userStatusLastMonth`;
- `userStatusEmpty` — unavailable/empty.

These are presence/last-seen signals, not counts of sessions, messages, minutes used, or active days. Privacy settings can coarsen or hide them. The `by_me` flag on coarse statuses indicates that the exact status is available only if the observer meets Telegram's Premium/reciprocal-visibility conditions. The Bot API does not expose a user's last-seen status as a bot field.

Official references:
- https://core.telegram.org/type/UserStatus
- https://core.telegram.org/api/profile
- https://core.telegram.org/api/contacts
- https://core.telegram.org/constructor/userStatusLastWeek
- https://core.telegram.org/constructor/userStatusLastMonth

## Safe candidate approach

If a TONBYT-controlled TDLib verification account can observe a user's status after that user deliberately starts a private chat, the only candidate activity signal worth testing is a coarse, consent-based presence observation:

1. Clearly explain that TONBYT will observe only Telegram's visible online/last-seen status, not read messages, contacts, groups, or media.
2. Obtain explicit opt-in before observation and provide revocation.
3. Match the TDLib peer to the authenticated Telegram numeric user ID; never use usernames as identity keys.
4. Record only coarse status class and observation time. Do not retain message contents, contact lists, phone numbers, IP addresses, or exact status timestamps when Telegram supplies only a coarse bucket.
5. Sample within a fixed, documented observation window and cap frequency. Avoid continuous high-frequency polling.
6. Derive a presence-observation measure only from enough successful observations over the full window. A single `online` or `recently` result must not imply high activity.
7. If privacy restrictions hide the status, the user has not opted in, or observations are insufficient, return `unavailable` / `insufficient_observations`; never translate that into inactive.
8. Keep TONBYT check-ins, tasks, referrals, Core cycles and other platform actions in the separate TONBYT participation model.

## Why no score is implemented yet

- Last-seen status is a coarse privacy-controlled signal, not a direct measure of Telegram usage frequency.
- A status snapshot cannot establish how often someone uses Telegram.
- Exact timestamps may be hidden or may require reciprocal visibility/Premium.
- TDLib access requires a persistent ordinary Telegram user session; the Bot API alone is insufficient.
- A background observer must be reviewed for Telegram terms, privacy notice, consent, data minimization, retention, and account-security implications before use.

The implementation should not invent five Activity bands or a combined identity title until the project has a validated, privacy-compliant observation protocol and sufficient data. The API therefore continues to report Telegram Activity as pending methodology.
