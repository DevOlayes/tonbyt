export type ActivityEventType =
  | "account_created"
  | "onboarding_completed"
  | "checkin_completed"
  | "task_completed"
  | "referral_qualified"
  | "core_cycle_collected";

export const ENGAGEMENT_EVENT_TYPES: readonly ActivityEventType[] = [
  "checkin_completed",
  "task_completed",
  "referral_qualified",
  "core_cycle_collected",
];

type ActivityEventInput = {
  userId: string;
  eventType: ActivityEventType;
  sourceType: string;
  sourceReference?: string | null;
  idempotencyKey: string;
  occurredAt?: string;
};

/** Record only after the corresponding server-side action has succeeded. */
export async function recordActivityEvent(db: D1Database, input: ActivityEventInput): Promise<void> {
  await db.prepare(
    "INSERT OR IGNORE INTO activity_events (id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at) VALUES (?,?,?,?,?,?,?)"
  ).bind(
    crypto.randomUUID(),
    input.userId,
    input.eventType,
    input.sourceType,
    input.sourceReference ?? null,
    input.idempotencyKey,
    input.occurredAt ?? new Date().toISOString()
  ).run();
}
