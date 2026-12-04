import { describe, expect, it } from "vitest";
import { recordActivityEvent } from "./activity";

describe("server-confirmed activity recorder", () => {
  it("uses an idempotent insert and persists the supplied event provenance", async () => {
    let statement = "";
    let values: unknown[] = [];
    const db = {
      prepare(sql: string) {
        statement = sql;
        return {
          bind(...args: unknown[]) {
            values = args;
            return this;
          },
          async run() {
            return { success: true };
          },
        };
      },
    } as unknown as D1Database;

    await recordActivityEvent(db, {
      userId: "user-123",
      eventType: "checkin_completed",
      sourceType: "daily_checkin",
      sourceReference: "checkin-456",
      idempotencyKey: "checkin_completed:checkin-456",
      occurredAt: "2026-12-04T10:00:00.000Z",
    });

    expect(statement).toContain("INSERT OR IGNORE");
    expect(values).toContain("user-123");
    expect(values).toContain("checkin_completed");
    expect(values).toContain("daily_checkin");
    expect(values).toContain("checkin_completed:checkin-456");
    expect(values).toContain("2026-12-04T10:00:00.000Z");
  });
});
