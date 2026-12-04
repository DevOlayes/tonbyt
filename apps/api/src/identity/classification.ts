export const SENIORITY_CATEGORIES = [
  "Telegram Newcomer",
  "Telegram Regular",
  "Telegram Veteran",
  "Telegram OG",
  "Telegram Legend",
] as const;

export const ACTIVITY_CATEGORIES = [
  "Telegram Explorer",
  "Telegram Regular",
  "Telegram Enthusiast",
  "Telegram Powerhouse",
  "Telegram Elite",
] as const;

export type SeniorityCategory = typeof SENIORITY_CATEGORIES[number];
export type ActivityCategory = typeof ACTIVITY_CATEGORIES[number];

export type IdentityClassification = {
  seniorityPercentile: number;
  activityPercentile: number;
  seniorityCategory: SeniorityCategory;
  activityCategory: ActivityCategory;
  combinedTitle: string;
};

function validatePercentile(value: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError("Percentiles must be finite values between 0 and 100.");
  }
}

export function classifySeniorityPercentile(percentile: number): SeniorityCategory {
  validatePercentile(percentile);
  if (percentile >= 95) return "Telegram Legend";
  if (percentile >= 85) return "Telegram OG";
  if (percentile >= 60) return "Telegram Veteran";
  if (percentile >= 30) return "Telegram Regular";
  return "Telegram Newcomer";
}

export function classifyActivityPercentile(percentile: number): ActivityCategory {
  validatePercentile(percentile);
  if (percentile >= 95) return "Telegram Elite";
  if (percentile >= 85) return "Telegram Powerhouse";
  if (percentile >= 60) return "Telegram Enthusiast";
  if (percentile >= 30) return "Telegram Regular";
  return "Telegram Explorer";
}

/**
 * Produce all 25 combinations. The five example titles in the Master
 * Blueprint are preserved verbatim; other combinations use one consistent
 * Activity + Seniority composition rule.
 */
export function createCombinedIdentityTitle(
  seniority: SeniorityCategory,
  activity: ActivityCategory,
): string {
  const key = seniority + "|" + activity;
  const examples: Record<string, string> = {
    "Telegram Newcomer|Telegram Explorer": "The Telegram Discoverer",
    "Telegram Regular|Telegram Enthusiast": "The Telegram Enthusiast",
    "Telegram Veteran|Telegram Powerhouse": "The Telegram Powerhouse Veteran",
    "Telegram OG|Telegram Elite": "The Telegram Elite OG",
    "Telegram Legend|Telegram Elite": "The Telegram Legendary Elite",
  };
  const exact = examples[key];
  if (exact) return exact;

  const seniorityLabel = seniority.replace(/^Telegram /, "");
  const activityLabel = activity.replace(/^Telegram /, "");
  return `The Telegram ${activityLabel} ${seniorityLabel}`;
}

export function classifyTelegramIdentity(
  seniorityPercentile: number,
  activityPercentile: number,
): IdentityClassification {
  const seniorityCategory = classifySeniorityPercentile(seniorityPercentile);
  const activityCategory = classifyActivityPercentile(activityPercentile);
  return {
    seniorityPercentile,
    activityPercentile,
    seniorityCategory,
    activityCategory,
    combinedTitle: createCombinedIdentityTitle(seniorityCategory, activityCategory),
  };
}
