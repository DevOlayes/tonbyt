import { describe, expect, it } from "vitest";
import {
  ACTIVITY_CATEGORIES,
  SENIORITY_CATEGORIES,
  classifyActivityPercentile,
  classifySeniorityPercentile,
  classifyTelegramIdentity,
  createCombinedIdentityTitle,
} from "./classification";

describe("Telegram identity percentile classification", () => {
  it("uses the blueprint's exact percentile bands", () => {
    expect(classifySeniorityPercentile(0)).toBe("Telegram Newcomer");
    expect(classifySeniorityPercentile(29.99)).toBe("Telegram Newcomer");
    expect(classifySeniorityPercentile(30)).toBe("Telegram Regular");
    expect(classifySeniorityPercentile(60)).toBe("Telegram Veteran");
    expect(classifySeniorityPercentile(85)).toBe("Telegram OG");
    expect(classifySeniorityPercentile(95)).toBe("Telegram Legend");

    expect(classifyActivityPercentile(0)).toBe("Telegram Explorer");
    expect(classifyActivityPercentile(30)).toBe("Telegram Regular");
    expect(classifyActivityPercentile(60)).toBe("Telegram Enthusiast");
    expect(classifyActivityPercentile(85)).toBe("Telegram Powerhouse");
    expect(classifyActivityPercentile(95)).toBe("Telegram Elite");
  });

  it("rejects invalid percentile values", () => {
    expect(() => classifySeniorityPercentile(-1)).toThrow(RangeError);
    expect(() => classifyActivityPercentile(101)).toThrow(RangeError);
    expect(() => classifyActivityPercentile(Number.NaN)).toThrow(RangeError);
  });

  it("preserves the five example combined titles from the blueprint", () => {
    expect(createCombinedIdentityTitle("Telegram Newcomer", "Telegram Explorer")).toBe("The Telegram Discoverer");
    expect(createCombinedIdentityTitle("Telegram Regular", "Telegram Enthusiast")).toBe("The Telegram Enthusiast");
    expect(createCombinedIdentityTitle("Telegram Veteran", "Telegram Powerhouse")).toBe("The Telegram Powerhouse Veteran");
    expect(createCombinedIdentityTitle("Telegram OG", "Telegram Elite")).toBe("The Telegram Elite OG");
    expect(createCombinedIdentityTitle("Telegram Legend", "Telegram Elite")).toBe("The Telegram Legendary Elite");
  });

  it("generates all 25 unique category combinations", () => {
    const titles = SENIORITY_CATEGORIES.flatMap(seniority =>
      ACTIVITY_CATEGORIES.map(activity => createCombinedIdentityTitle(seniority, activity))
    );
    expect(titles).toHaveLength(25);
    expect(new Set(titles).size).toBe(25);
  });

  it("returns the complete classification from two validated percentiles", () => {
    expect(classifyTelegramIdentity(91, 97)).toMatchObject({
      seniorityCategory: "Telegram OG",
      activityCategory: "Telegram Elite",
      combinedTitle: "The Telegram Elite OG",
    });
  });
});
