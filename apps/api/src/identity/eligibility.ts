export type RegistrationMonth = {
  month: number;
  year: number;
};

export type EligibilityDecision =
  | { status: "eligible"; registration: RegistrationMonth; elapsedCalendarMonths: number }
  | { status: "not_yet_eligible"; registration: RegistrationMonth; elapsedCalendarMonths: number }
  | { status: "pending_verification"; reason: string };

/**
 * Apply the blueprint's strict "older than four months" rule to Telegram's
 * month/year-only registration signal. The UTC calendar month is used so
 * server location and daylight-saving changes cannot alter the result.
 *
 * Month-level evidence cannot prove a registration day. Therefore exactly
 * four elapsed calendar months is not enough to pass the strict threshold.
 */
export function evaluateTelegramEligibility(
  registration: RegistrationMonth | null | undefined,
  now: Date = new Date(),
): EligibilityDecision {
  if (
    !registration ||
    !Number.isInteger(registration.month) ||
    registration.month < 1 ||
    registration.month > 12 ||
    !Number.isInteger(registration.year) ||
    registration.year < 2013 ||
    registration.year > 9999
  ) {
    return {
      status: "pending_verification",
      reason: "A valid Telegram registration month and year have not been verified.",
    };
  }

  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const elapsedCalendarMonths =
    (currentYear - registration.year) * 12 + currentMonth - registration.month;

  if (elapsedCalendarMonths < 0) {
    return {
      status: "pending_verification",
      reason: "The supplied Telegram registration month is in the future.",
    };
  }

  const verifiedRegistration = { month: registration.month, year: registration.year };
  if (elapsedCalendarMonths === 4) {
    return {
      status: "pending_verification",
      reason: "Month-only evidence cannot establish whether the account is already older than four months at this boundary.",
    };
  }
  if (elapsedCalendarMonths > 4) {
    return {
      status: "eligible",
      registration: verifiedRegistration,
      elapsedCalendarMonths,
    };
  }

  return {
    status: "not_yet_eligible",
    registration: verifiedRegistration,
    elapsedCalendarMonths,
  };
}
