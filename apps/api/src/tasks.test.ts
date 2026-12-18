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
  it("applies the 15% TONBYT reduction and rounds to whole tokens", () => {
    expect(applyGlobalReduction(48)).toBe(41);
    expect(applyGlobalReduction(238)).toBe(202);
    expect(applyGlobalReduction(24)).toBe(20);
    expect(applyGlobalReduction(0)).toBe(0);
  });

  it("credits normal community task rewards after the reduction", () => {
    expect(calculateTaskRewardAmounts("useful_feedback", 190, 24)).toEqual({
      TONBYT: 162,
      BYT_POINTS: 24,
    });
  });

  it("credits the TON Connect wallet task at 90 TONBYT after the global reduction", () => {
    expect(calculateTaskRewardAmounts("connect_ton_wallet", 95, 0)).toEqual({
      TONBYT: 81,
      BYT_POINTS: 0,
    });
  });


  it("applies the global TONBYT reduction to the Telegram profile-name task", () => {
    expect(calculateTaskRewardAmounts("add_tonbyt_to_telegram_name", 550, 150)).toEqual({
      TONBYT: 468,
      BYT_POINTS: 150,
    });
  });

  it("applies the global TONBYT reduction to identity and referral share tasks", () => {
    expect(calculateTaskRewardAmounts("first_identity_share", 125, 0)).toEqual({ TONBYT: 106, BYT_POINTS: 0 });
    expect(calculateTaskRewardAmounts("first_referral_share", 95, 0)).toEqual({ TONBYT: 81, BYT_POINTS: 0 });
  });




  it("allows exceptional bug-report awards only within blueprint maximums", () => {
    expect(calculateTaskRewardAmounts("reproduced_bug_report", 475, 71, {
      tonbyt: 475,
      bytPoints: 72,
    })).toEqual({ TONBYT: 808, BYT_POINTS: 143 });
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

describe("welcome task reward routing", () => {
  it("records onboarding completion without paying through the task ledger when the welcome box owns the reward", async () => {
    const statements: string[] = [];
    const db = {
      prepare(sql: string) {
        return {
          bind() { return this; },
          async first() {
            if (sql.startsWith("SELECT id,frequency,tonbyt_reward")) {
              return { id: "task-onboarding", frequency: "once", tonbyt_reward: 48, byt_points_reward: 0, qualifying_for_core: 0 };
            }
            return null;
          },
          async run() { statements.push(sql); return { meta: { changes: 1 } }; },
        };
      },
      async batch(items: Array<{ run: () => Promise<{ meta: { changes: number } }> }>) {
        const results = [];
        for (const item of items) results.push(await item.run());
        return results;
      },
    };
    const { completeAutomaticTask } = await import("./tasks");
    const result = await completeAutomaticTask(db as never, "user-1", "complete_onboarding", new Date(), { suppressReward: true });
    expect(result.ok).toBe(true);
    expect(result.amounts).toEqual({ TONBYT: 0, BYT_POINTS: 0 });
    expect(statements.some((sql) => sql.startsWith("INSERT INTO task_reward_ledger"))).toBe(false);
    expect(statements.some((sql) => sql.startsWith("INSERT INTO wallet_balances"))).toBe(false);
  });
});
