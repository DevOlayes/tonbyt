export type RegistrationMonth = {
  month: number;
  year: number;
};

export type EligibilityDecision =
  | { status: "eligible"; registration: RegistrationMonth; elapsedCalendarMonths: number }
  | { status: "not_yet_eligible"; registration: RegistrationMonth; elapsedCalendarMonths: number }
  | { status: "pending_verification"; reason: string };

/**
 * Apply TONBYT's minimum-three-month Telegram account-age rule.
 * The UTC calendar month is used so server location and daylight-saving
 * changes cannot alter the result. Three or more elapsed calendar months
 * qualify; fewer than three do not.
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
  if (elapsedCalendarMonths >= 3) {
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
