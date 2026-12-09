import { describe, expect, it } from "vitest";
import { applyGlobalReduction, calculateTaskRewardAmounts, hasTonbytNameSuffix } from "./tasks";

describe("Telegram profile-name task", () => {
  it("accepts TONBYT anywhere in the first or last name, including joined words", () => {
    expect(hasTonbytNameSuffix("Kyle TONBYT")).toBe(true);
    expect(hasTonbytNameSuffix("TONBYT Kyle")).toBe(true);
    expect(hasTonbytNameSuffix("KyleTONBYT")).toBe(true);
    expect(hasTonbytNameSuffix("TONBYTKyle")).toBe(true);
    expect(hasTonbytNameSuffix("Kyle Smith TONBYT")).toBe(true);
    expect(hasTonbytNameSuffix("Kyle tonbyt")).toBe(true);
    expect(hasTonbytNameSuffix("Kyle")).toBe(false);
    expect(hasTonbytNameSuffix("Kyle Smith")).toBe(false);
  });
});

describe("Phase 5 task reward calculations", () => {
  it("applies the blueprint's 5% reduction and rounds to whole units", () => {
    expect(applyGlobalReduction(48)).toBe(46);
    expect(applyGlobalReduction(238)).toBe(226);
    expect(applyGlobalReduction(24)).toBe(23);
    expect(applyGlobalReduction(0)).toBe(0);
  });

  it("credits normal community task rewards after the reduction", () => {
    expect(calculateTaskRewardAmounts("useful_feedback", 190, 24)).toEqual({
      TONBYT: 181,
      BYT_POINTS: 23,
    });
  });

  it("credits the TON Connect wallet task at 90 TONBYT after the global reduction", () => {
    expect(calculateTaskRewardAmounts("connect_ton_wallet", 95, 0)).toEqual({
      TONBYT: 90,
      BYT_POINTS: 0,
    });
  });


  it("credits the Telegram profile-name task at its exact approved reward, without the global reduction", () => {
    expect(calculateTaskRewardAmounts("add_tonbyt_to_telegram_name", 550, 150)).toEqual({
      TONBYT: 550,
      BYT_POINTS: 150,
    });
  });

  it("credits both first-share tasks at their exact 48 TONBYT blueprint reward", () => {
    expect(calculateTaskRewardAmounts("first_identity_share", 48, 0)).toEqual({
      TONBYT: 48,
      BYT_POINTS: 0,
    });
    expect(calculateTaskRewardAmounts("first_referral_share", 48, 0)).toEqual({
      TONBYT: 48,
      BYT_POINTS: 0,
    });
  });




  it("allows exceptional bug-report awards only within blueprint maximums", () => {
    expect(calculateTaskRewardAmounts("reproduced_bug_report", 475, 71, {
      tonbyt: 475,
      bytPoints: 72,
    })).toEqual({ TONBYT: 903, BYT_POINTS: 136 });
    expect(calculateTaskRewardAmounts("reproduced_bug_report", 475, 71, {
      tonbyt: 476,
      bytPoints: 0,
    })).toBeNull();
  });

  it("rejects exceptional bonuses for tasks other than reproduced bug reports", () => {
    expect(calculateTaskRewardAmounts("useful_feedback", 190, 24, {
      tonbyt: 1,
      bytPoints: 0,
    })).toBeNull();
  });

  it("rejects negative, fractional, and unsafe bonus amounts", () => {
    expect(calculateTaskRewardAmounts("reproduced_bug_report", 475, 71, {
      tonbyt: -1,
      bytPoints: 0,
    })).toBeNull();
    expect(calculateTaskRewardAmounts("reproduced_bug_report", 475, 71, {
      tonbyt: 0.5,
      bytPoints: 0,
    })).toBeNull();
  });
});
