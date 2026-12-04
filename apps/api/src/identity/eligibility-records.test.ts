import { describe, expect, it, vi } from "vitest";
import { recordEligibilityVerification } from "./eligibility-records";

describe("eligibility verification history", () => {
  it("stores estimated date, month, age, eligibility and confidence", async () => {
    const run = vi.fn().mockResolvedValue({ success: true });
    const bind = vi.fn().mockReturnValue({ run });
    const db = { prepare: vi.fn().mockReturnValue({ bind }) };
    await recordEligibilityVerification(db, "user-1", "123456789", {
      status: "estimated",
      source: "telegram_user_id_interpolation",
      estimatedRegistrationDate: "2026-08-05",
      estimatedAgeDays: 121,
      estimatedAgeMonths: 3,
      eligibleByEstimate: true,
      confidence: "low",
      uncertainty: "not_calibrated",
      anchorCount: 234,
    }, "2026-12-05T10:00:00.000Z");
    expect(db.prepare).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO eligibility_verifications"));
    expect(bind).toHaveBeenCalledWith(
      "user-1", "123456789", "estimated", "telegram_user_id_interpolation", "08.2026",
      "2026-08-05", 121, 3, 1, "low", "not_calibrated", "2026-12-05T10:00:00.000Z",
      "user-1", "telegram_user_id_interpolation", "2026-12-05T10:00:00.000Z",
    );
    expect(run).toHaveBeenCalledOnce();
  });

  it("records unavailable estimates without inventing a registration date", async () => {
    const run = vi.fn().mockResolvedValue({ success: true });
    const bind = vi.fn().mockReturnValue({ run });
    const db = { prepare: vi.fn().mockReturnValue({ bind }) };
    await recordEligibilityVerification(db, "user-2", "999999999999999999", {
      status: "unavailable",
      reason: "outside_dataset_range",
    }, "2026-12-05T10:00:00.000Z");
    expect(bind).toHaveBeenCalledWith(
      "user-2", "999999999999999999", "unavailable", "telegram_user_id_interpolation", null,
      null, null, null, null, null, "outside_dataset_range", "2026-12-05T10:00:00.000Z",
      "user-2", "telegram_user_id_interpolation", "2026-12-05T10:00:00.000Z",
    );
  });
});
