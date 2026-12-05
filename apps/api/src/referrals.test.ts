import { describe, expect, it } from "vitest";
import { calculateReferralCommission, parseCampaignDate, REFERRAL_MILESTONES, REFERRAL_STAGES, FOUNDERS_TIERS } from "./referrals";

describe("Phase 6 blueprint referral and Founders rules", () => {
  it("parses Founders campaign timestamps stored as ISO or SQLite datetime strings", () => {
    expect(parseCampaignDate("2026-12-08T00:00:00.000Z")).toBe(Date.parse("2026-12-08T00:00:00.000Z"));
    expect(parseCampaignDate("2026-12-08 00:00:00")).toBe(Date.parse("2026-12-08T00:00:00Z"));
    expect(Number.isNaN(parseCampaignDate(null))).toBe(true);
  });

  it("uses the three published final referral-stage rewards without applying the global reduction again", () => {
    expect(REFERRAL_STAGES.qualified).toEqual({ tonbyt: 238, bytPoints: 24 });
    expect(REFERRAL_STAGES.first_activation).toEqual({ tonbyt: 333, bytPoints: 48 });
    expect(REFERRAL_STAGES.active_referral).toEqual({ tonbyt: 380, bytPoints: 71 });
    expect(Object.values(REFERRAL_STAGES).reduce((n, x) => n + x.tonbyt, 0)).toBe(951);
    expect(Object.values(REFERRAL_STAGES).reduce((n, x) => n + x.bytPoints, 0)).toBe(143);
  });

  it("keeps the blueprint milestone thresholds and final rewards", () => {
    expect(REFERRAL_MILESTONES.map(x => x.count)).toEqual([3, 10, 25, 50, 100, 250, 500, 1000]);
    expect(REFERRAL_MILESTONES[0]).toEqual({ count: 3, tonbyt: 285, bytPoints: 24 });
    expect(REFERRAL_MILESTONES.at(-1)).toEqual({ count: 1000, tonbyt: 47500, bytPoints: 285 });
  });

  it("keeps the three Founders tiers and their blueprint rewards", () => {
    expect(FOUNDERS_TIERS).toEqual([
      { key: "early_supporter", name: "Early Supporter", referrals: 3, tonbyt: 475, bytPoints: 95 },
      { key: "growth_supporter", name: "Growth Supporter", referrals: 20, tonbyt: 1900, bytPoints: 380 },
      { key: "founding_ambassador", name: "Founding Ambassador", referrals: 1000, tonbyt: 4750, bytPoints: 950 },
    ]);
  });

  it("calculates exactly 8% of collected direct Core earnings and never charges on unrelated amounts", () => {
    expect(calculateReferralCommission(380)).toBe(30);
    expect(calculateReferralCommission(760)).toBe(61);
    expect(calculateReferralCommission(0)).toBe(0);
    expect(calculateReferralCommission(-10)).toBe(0);
    expect(calculateReferralCommission(1.5)).toBe(0);
  });
});
