import { describe, expect, it } from "vitest";
import { estimateTelegramAccountAgeFromId } from "./telegram-id-estimator";

describe("estimateTelegramAccountAgeFromId", () => {
  const anchors = [
    [100, "2024-01-01"],
    [200, "2024-03-01"],
    [300, "2024-02-01"],
    [400, "2024-06-01"],
  ] as const;

  it("returns a clearly labelled estimate and smooths non-monotonic anchors", () => {
    const result = estimateTelegramAccountAgeFromId(250, new Date("2024-10-01T00:00:00.000Z"), anchors);
    expect(result.status).toBe("estimated");
    if (result.status === "estimated") {
      expect(result.source).toBe("telegram_user_id_interpolation");
      expect(result.confidence).toBe("low");
      expect(result.uncertainty).toBe("not_calibrated");
      expect(result.estimatedRegistrationDate.startsWith("2024-02-15")).toBe(true);
    }
  });

  it("qualifies an estimated account age of at least three calendar months", () => {
    const result = estimateTelegramAccountAgeFromId(100, new Date("2024-04-01T00:00:00.000Z"), anchors);
    expect(result.status).toBe("estimated");
    if (result.status === "estimated") {
      expect(result.eligibleByEstimate).toBe(true);
      expect(result.estimatedAgeMonths).toBe(3);
    }
  });

  it("does not qualify an estimated account younger than three calendar months", () => {
    const result = estimateTelegramAccountAgeFromId(400, new Date("2024-07-01T00:00:00.000Z"), anchors);
    expect(result.status).toBe("estimated");
    if (result.status === "estimated") expect(result.eligibleByEstimate).toBe(false);
  });

  it("fails closed outside the observed ID range instead of extrapolating", () => {
    expect(estimateTelegramAccountAgeFromId(99, new Date("2024-10-01T00:00:00.000Z"), anchors)).toEqual({
      status: "unavailable",
      reason: "outside_dataset_range",
    });
    expect(estimateTelegramAccountAgeFromId(401, new Date("2024-10-01T00:00:00.000Z"), anchors)).toEqual({
      status: "unavailable",
      reason: "outside_dataset_range",
    });
  });

  it("rejects invalid Telegram IDs", () => {
    expect(estimateTelegramAccountAgeFromId(-100, new Date(), anchors)).toMatchObject({
      status: "unavailable",
      reason: "invalid_user_id",
    });
  });
});
