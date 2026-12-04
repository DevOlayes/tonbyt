import { describe, expect, it } from "vitest";
import { evaluateTelegramEligibility } from "./eligibility";

describe("evaluateTelegramEligibility", () => {
  const now = new Date("2026-12-04T12:00:00.000Z");

  it("qualifies accounts with three or more elapsed calendar months", () => {
    expect(evaluateTelegramEligibility({ month: 8, year: 2026 }, now)).toMatchObject({
      status: "eligible",
      elapsedCalendarMonths: 4,
    });
    expect(evaluateTelegramEligibility({ month: 9, year: 2026 }, now)).toMatchObject({
      status: "eligible",
      elapsedCalendarMonths: 3,
    });
    expect(evaluateTelegramEligibility({ month: 7, year: 2026 }, now)).toMatchObject({
      status: "eligible",
      elapsedCalendarMonths: 5,
    });
  });

  it("rejects accounts with fewer than three elapsed calendar months", () => {
    expect(evaluateTelegramEligibility({ month: 10, year: 2026 }, now)).toMatchObject({
      status: "not_yet_eligible",
      elapsedCalendarMonths: 2,
    });
    expect(evaluateTelegramEligibility({ month: 11, year: 2026 }, now)).toMatchObject({
      status: "not_yet_eligible",
      elapsedCalendarMonths: 1,
    });
  });

  it("handles year boundaries using calendar months", () => {
    expect(evaluateTelegramEligibility({ month: 11, year: 2025 }, now)).toMatchObject({
      status: "eligible",
      elapsedCalendarMonths: 13,
    });
  });

  it("keeps missing or invalid metadata pending", () => {
    expect(evaluateTelegramEligibility(null, now).status).toBe("pending_verification");
    expect(evaluateTelegramEligibility({ month: 0, year: 2026 }, now).status).toBe("pending_verification");
    expect(evaluateTelegramEligibility({ month: 13, year: 2026 }, now).status).toBe("pending_verification");
    expect(evaluateTelegramEligibility({ month: 1, year: 0 }, now).status).toBe("pending_verification");
  });

  it("does not treat a future registration month as eligible", () => {
    expect(evaluateTelegramEligibility({ month: 1, year: 2027 }, now).status).toBe("pending_verification");
  });
});
