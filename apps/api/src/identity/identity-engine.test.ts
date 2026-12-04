import { describe, expect, it } from "vitest";
import { buildIdentitySnapshot } from "./identity-engine";
import { estimateTelegramAccountAgeFromId } from "./telegram-id-estimator";

describe("baseline identity engine", () => {
  it("creates a complete, transparent baseline from estimated tenure and public profile signals", () => {
    const estimate = estimateTelegramAccountAgeFromId(50_000_000, new Date("2026-12-05T00:00:00.000Z"));
    const result = buildIdentitySnapshot(estimate, {
      username: "tonbyt_user",
      photoUrl: "https://t.me/i/userpic/320/example.jpg",
      languageCode: "en",
    });
    expect(result.seniorityCategory).toBeTruthy();
    expect(result.activityCategory).toBeTruthy();
    expect(result.combinedTitle).toMatch(/^The Telegram /);
    expect(result.activityScore).toBe(100);
    expect(result.seniorityConfidence).toBe("low");
    expect(result.activityConfidence).toBe("low");
    expect(result.seniorityPercentile).toBeNull();
    expect(result.activityPercentile).toBeNull();
  });

  it("scores profile footprint without counting TONBYT engagement or inventing private activity", () => {
    const estimate = estimateTelegramAccountAgeFromId(50_000_000, new Date("2026-12-05T00:00:00.000Z"));
    const empty = buildIdentitySnapshot(estimate, { username: null, photoUrl: null, languageCode: null });
    const complete = buildIdentitySnapshot(estimate, { username: "user", photoUrl: "photo", languageCode: "en" });
    expect(empty.activityScore).toBe(20);
    expect(complete.activityScore).toBeGreaterThan(empty.activityScore);
    expect(complete.activityMethod).toBe("telegram_public_profile_footprint_proxy_v1");
  });

  it("handles a 15,000-user baseline calculation batch without external calls", () => {
    const now = new Date("2026-12-05T00:00:00.000Z");
    for (let i = 1; i <= 15_000; i++) {
      const estimate = estimateTelegramAccountAgeFromId(50_000_000 + i * 10_000, now);
      const result = buildIdentitySnapshot(estimate, {
        username: i % 2 ? "user" + i : null,
        photoUrl: i % 3 ? "photo" : null,
        languageCode: "en",
      });
      expect(result.activityScore).toBeGreaterThanOrEqual(20);
      expect(result.activityScore).toBeLessThanOrEqual(100);
      expect(result.activityCategory).toBeTruthy();
    }
  });
});
