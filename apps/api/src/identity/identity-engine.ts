import { classifyActivityPercentile, createCombinedIdentityTitle, type ActivityCategory, type SeniorityCategory } from "./classification";
import type { TelegramIdEstimateResult } from "./telegram-id-estimator";

export type TelegramProfileSignals = {
  username: string | null;
  photoUrl: string | null;
  languageCode: string | null;
};

export type IdentitySnapshot = {
  seniorityCategory: SeniorityCategory | null;
  activityCategory: ActivityCategory;
  combinedTitle: string | null;
  seniorityMethod: string;
  activityMethod: string;
  seniorityConfidence: string;
  activityConfidence: string;
  activityScore: number;
  seniorityPercentile: null;
  activityPercentile: null;
};

export function buildIdentitySnapshot(
  estimate: TelegramIdEstimateResult,
  profile: TelegramProfileSignals,
): IdentitySnapshot {
  const months = estimate.status === "estimated" ? estimate.estimatedAgeMonths : null;
  const seniorityCategory: SeniorityCategory | null = months === null ? null
    : months >= 60 ? "Telegram Legend"
    : months >= 36 ? "Telegram OG"
    : months >= 12 ? "Telegram Veteran"
    : months >= 3 ? "Telegram Regular"
    : "Telegram Newcomer";

  // This deliberately scores observable profile footprint, not private or TONBYT activity.
  let activityScore = 20;
  if (profile.username) activityScore += 25;
  if (profile.photoUrl) activityScore += 35;
  if (profile.languageCode) activityScore += 10;
  if (profile.username && profile.photoUrl) activityScore += 10;
  activityScore = Math.min(100, activityScore);
  const activityCategory = classifyActivityPercentile(activityScore) as ActivityCategory;

  return {
    seniorityCategory,
    activityCategory,
    combinedTitle: seniorityCategory ? createCombinedIdentityTitle(seniorityCategory, activityCategory) : null,
    seniorityMethod: estimate.status === "estimated" ? estimate.source : "telegram_id_estimate_unavailable",
    activityMethod: "telegram_public_profile_footprint_proxy_v1",
    seniorityConfidence: estimate.status === "estimated" ? "low" : "unavailable",
    activityConfidence: "low",
    activityScore,
    // A real population percentile is withheld until a representative cohort exists.
    seniorityPercentile: null,
    activityPercentile: null,
  };
}
