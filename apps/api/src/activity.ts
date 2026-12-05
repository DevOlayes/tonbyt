export type ActivityEventType =
  | "account_created"
  | "onboarding_completed"
  | "checkin_completed"
  | "task_completed"
  | "referral_qualified"
  | "core_cycle_activated"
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
  const inserted = await db.prepare(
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
  if (!(inserted.meta.changes ?? 0)) return;
  // Progress only advances from trusted server-side event producers. A task must
  // explicitly be marked qualifying_task; a referral must be a verified direct referral.
  const counter = input.eventType === "checkin_completed" ? "checkin_count"
    : input.eventType === "task_completed" && input.sourceType === "qualifying_task" ? "qualifying_task_count"
    : input.eventType === "referral_qualified" && input.sourceType === "verified_direct_referral" ? "verified_direct_referral_count"
    : null;
  if (counter) {
    await db.prepare("INSERT INTO core_user_progress(user_id,"+counter+") VALUES(?,1) ON CONFLICT(user_id) DO UPDATE SET "+counter+"=core_user_progress."+counter+"+1,updated_at=CURRENT_TIMESTAMP")
      .bind(input.userId).run();
  }
}
