import type { TelegramIdEstimateResult } from "./telegram-id-estimator";

type Statement = { bind(...values: unknown[]): { run(): Promise<unknown> } };
type Database = { prepare(sql: string): Statement };

/** Store at most one eligibility observation per user/method/day while preserving changes over time. */
export async function recordEligibilityVerification(
  db: Database,
  userId: string,
  telegramUserId: string,
  estimate: TelegramIdEstimateResult,
  checkedAt = new Date().toISOString(),
): Promise<void> {
  const isEstimated = estimate.status === "estimated";
  const registrationDate = isEstimated ? estimate.estimatedRegistrationDate : null;
  const registrationMonth = registrationDate
    ? registrationDate.slice(5, 7) + "." + registrationDate.slice(0, 4)
    : null;
  const status = !isEstimated ? "unavailable" : estimate.eligibleByEstimate ? "estimated" : "ineligible";
  const method = isEstimated ? estimate.source : "telegram_user_id_interpolation";
  const ageDays = isEstimated ? estimate.estimatedAgeDays : null;
  const ageMonths = isEstimated ? estimate.estimatedAgeMonths : null;
  const eligible = isEstimated ? (estimate.eligibleByEstimate ? 1 : 0) : null;
  const confidence = isEstimated ? estimate.confidence : null;
  const uncertainty = isEstimated ? estimate.uncertainty : estimate.reason;

  await db.prepare(`
    INSERT INTO eligibility_verifications (
      user_id, telegram_user_id, status, method, registration_month,
      estimated_registration_date, estimated_age_days, estimated_age_months,
      eligible, confidence, uncertainty, checked_at
    )
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?
    WHERE NOT EXISTS (
      SELECT 1 FROM eligibility_verifications
      WHERE user_id=? AND method=? AND date(checked_at)=date(?)
    )
  `).bind(
    userId, telegramUserId, status, method, registrationMonth,
    registrationDate, ageDays, ageMonths, eligible, confidence, uncertainty, checkedAt,
    userId, method, checkedAt,
  ).run();
}
