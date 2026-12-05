# Telegram Registration-Month Verification Proof of Concept

**Status:** Research-backed hypothesis; not implemented or validated in TONBYT.  
**Product-owner clarification (4 December 2026):** The minimum eligibility age is three months. Accounts with three months or more qualify; accounts younger than three months do not. This clarification supersedes the earlier >4-month threshold in the blueprint for implementation.  
**Decision:** Test Telegram-native metadata first. Do not substitute TONBYT participation or numeric-ID estimates for verified Telegram registration data.

## 1. What Telegram documents

Telegram's official MTProto peer-settings documentation defines `registration_month` as a `MM.YYYY` string and says it is populated when a user contacts an account for the first time. The same metadata includes phone country and last name/photo change dates.

TDLib documents an `accountInfo` object for another user who started a chat with the current user. It exposes `registration_month_` (1–12, or 0 when unknown) and `registration_year_` (or 0 when unknown).

The Bot API does not expose this registration-month field. The documented MTProto `messages.getPeerSettings` method is user-only, so a bot token cannot call it.

Official references:
- https://core.telegram.org/api/action-bar
- https://core.telegram.org/method/messages.getPeerSettings
- https://core.telegram.org/tdlib/docs/classtd_1_1td__api_1_1account_info.html
- https://core.telegram.org/tdlib/docs/classtd_1_1td__api_1_1chat_action_bar_report_add_block.html
- https://core.telegram.org/tdlib/docs/classtd_1_1td__api_1_1chat.html
- https://core.telegram.org/tdlib/getting-started

## 2. Proposed experiment

Use a dedicated, TONBYT-controlled ordinary Telegram user account as the verification account, separate from the TONBYT bot. A user would deliberately initiate a private chat with that account as part of eligibility verification. A small TDLib client, running outside the Cloudflare Worker, would inspect only the metadata Telegram makes available for that first-contact peer.

TDLib's documented object path is now clearer: inspect the private chat's `chat.action_bar`. When it is `chatActionBarReportAddBlock`, its `account_info_` field may contain an `accountInfo` object with registration month/year. The field may be null when unknown. The experiment must establish whether this action-bar object and metadata are actually delivered for TONBYT's first-contact scenario, and whether the peer's Telegram user ID can be reliably matched to the already authenticated TONBYT account.

This is a technical hypothesis, not an approved production design. Do not deploy it or promise eligibility verification until every acceptance condition below passes and Telegram's applicable terms/privacy requirements have been reviewed.

## 3. Proof-of-concept acceptance checklist

1. Create and secure a TONBYT-owned test Telegram account. Do not use a user's personal account or ask users for credentials, login codes, 2FA codes, or session files.
2. Configure TDLib using TONBYT's own Telegram application credentials and a protected local test environment.
3. From a separate test account that has never contacted the verification account, initiate the private chat.
4. Capture `updateNewChat` / relevant chat updates and inspect `chat.action_bar`. If it is `chatActionBarReportAddBlock`, inspect `account_info_` for the `accountInfo` registration month/year fields. Do not assume other action-bar variants contain this object.
5. Record whether registration month/year are populated, zero/unknown, or absent. Do not infer a date when the field is missing.
6. Repeat with test accounts that have known creation-month evidence, where lawfully and safely available, and record the match rate.
7. Test edge cases: previously contacted account, blocked account, privacy restrictions, unavailable metadata, repeated messages, duplicate events, and a user who never completes the contact step.
8. Confirm the TDLib peer ID exactly matches the Telegram user ID authenticated by TONBYT's signed Mini App init data. Reject mismatches; never match by username or display name.
9. Verify data retention, consent wording, deletion handling, account security, operational monitoring, and Telegram terms before any production integration.
10. Document reproducible results and limitations. A successful single test is not sufficient.

## 4. Eligibility rule

The product owner clarified that a Telegram account qualifies once it is at least three months old. The server compares the verified registration month/year against the current UTC calendar month. Three or more elapsed calendar months qualify; fewer than three do not.

- Verified registration month at least three elapsed UTC calendar months before the current month: eligible to proceed.
- Verified registration month fewer than three elapsed UTC calendar months before the current month: not yet eligible.
- A month-only result exactly three calendar-month labels before the current month qualifies under the owner's clarified three-month-or-older rule; the implementation must use calendar-month comparison and must not claim day-level precision.
- Missing, zero, contradictory, or unverifiable registration metadata: pending further verification or conservative review.
- Never turn unknown data into an assumed eligible result.

The month-level source cannot establish an exact registration day. The eligibility implementation must explicitly handle the month boundary conservatively and must not silently claim day-level precision.

## 5. Free fallback investigation

A local, self-hosted estimator based on a public UserID-to-registration-date dataset may be investigated only as a fallback. It is an estimate, not Telegram-provided truth. Before use:

- inspect the dataset's provenance, license, update history, and excluded ID classes;
- vendor the data/code locally rather than depending on a hosted third-party API;
- benchmark against an independent set of known registration months;
- report error distribution by account-age range and date;
- return an estimated/low-confidence result, never label it Telegram-verified;
- decide whether the error bound is acceptable for the strict eligibility gate.

If it cannot reliably protect the three-month eligibility boundary, it must not make the eligibility decision. Keep the user in manual/further verification instead.

## 6. Security and architecture boundaries

- TDLib requires a persistent client environment and local database/session storage; it is not a drop-in Cloudflare Worker function.
- Do not place Telegram API credentials or TDLib session data in the Mini App or browser.
- Do not expose raw registration metadata unnecessarily to the client.
- The verification service should return a signed, short-lived, replay-resistant result bound to the authenticated Telegram numeric user ID, with source, observation time, and confidence/provenance.
- The API must validate the signature, expiry, replay/idempotency and exact Telegram ID match before persisting a result.
- Store only the minimum data needed to enforce eligibility and explain the Seniority result.
- No production secrets, sessions, or personally identifying test records belong in this repository.

## 7. Stop conditions

Stop and report the limitation rather than changing the product requirement if:
- TDLib does not surface the field for the proposed first-contact flow;
- identity binding to the authenticated TONBYT user cannot be made reliable;
- Telegram terms or privacy review do not support the design;
- hosting/session security cannot be provided safely;
- the fallback estimator cannot meet the required eligibility confidence.

## 8. Current conclusion

Telegram's documentation supports investigating a native registration-month signal through a regular user client. It does not yet prove the complete TONBYT verification journey. The next implementation step is the isolated TDLib experiment, followed by a documented go/no-go decision. The existing Worker identity endpoint must continue to return a pending state until a validated source is integrated.


## 9. Initial code work

A pure server-side month-boundary evaluator and unit tests have been added at `apps/api/src/identity/eligibility.ts` and `apps/api/src/identity/eligibility.test.ts`. The pure evaluator applies the clarified minimum-three-month rule: exactly three elapsed calendar months qualifies, and fewer than three does not. The current API separately uses the numeric-ID estimator as an explicitly low-confidence estimate; this is not native Telegram verification. The estimator now fails closed outside the observed anchor range. Neither mechanism makes Telegram account age verified, and the native TDLib source remains unvalidated.
