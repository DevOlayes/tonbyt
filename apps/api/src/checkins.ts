export const CHECKIN_SCHEDULE = [
  { day: 1, tonbyt: 81, bytPoints: 0 },
  { day: 2, tonbyt: 101, bytPoints: 0 },
  { day: 3, tonbyt: 122, bytPoints: 24 },
  { day: 4, tonbyt: 101, bytPoints: 0 },
  { day: 5, tonbyt: 122, bytPoints: 0 },
  { day: 6, tonbyt: 141, bytPoints: 0 },
  { day: 7, tonbyt: 162, bytPoints: 95 },
] as const;

export const CHECKIN_MILESTONES: Record<number, { tonbyt: number; bytPoints: number }> = {
  14: { tonbyt: 242, bytPoints: 143 },
  30: { tonbyt: 606, bytPoints: 285 },
};

export function getCheckinMilestoneReward(streak: number) {
  return CHECKIN_MILESTONES[streak] ?? { tonbyt: 0, bytPoints: 0 };
}

export function getCheckinScheduleStatuses(currentStreak: number, todayClaimScheduleDay: number | null) {
  const nextScheduleDay = (currentStreak % 7) + 1;
  return CHECKIN_SCHEDULE.map((item) => ({
    ...item,
    status: todayClaimScheduleDay !== null
      ? item.day <= todayClaimScheduleDay ? "completed" : "upcoming"
      : item.day < nextScheduleDay ? "completed" : item.day === nextScheduleDay ? "current" : "upcoming",
  }));
}

export type CheckinRewardSettings = {
  schedule: Array<{ day: number; tonbyt: number; bytPoints: number }>;
  milestones: Record<number, { tonbyt: number; bytPoints: number }>;
};

/** Resolve persisted admin overrides while keeping the published blueprint as a safe default. */
export function resolveCheckinRewardSettings(
  settings: Array<{ setting_key: string; setting_value: string }> = [],
): CheckinRewardSettings {
  const values = new Map(settings.map((setting) => [setting.setting_key, setting.setting_value]));
  const readReward = (key: string, fallback: number, reduceTonbyt = false) => {
    const raw = values.get(key);
    if (raw === undefined || raw.trim() === "") return fallback;
    const parsed = Number(raw);
    return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1_000_000 ? (reduceTonbyt ? Math.round(parsed * 0.85) : parsed) : fallback;
  };
  return {
    schedule: CHECKIN_SCHEDULE.map((day) => ({
      day: day.day,
      tonbyt: readReward(`checkin_day_${day.day}_tonbyt`, day.tonbyt, true),
      bytPoints: readReward(`checkin_day_${day.day}_byt_points`, day.bytPoints),
    })),
    milestones: {
      14: {
        tonbyt: readReward("checkin_milestone_14_tonbyt", CHECKIN_MILESTONES[14].tonbyt, true),
        bytPoints: readReward("checkin_milestone_14_byt_points", CHECKIN_MILESTONES[14].bytPoints),
      },
      30: {
        tonbyt: readReward("checkin_milestone_30_tonbyt", CHECKIN_MILESTONES[30].tonbyt, true),
        bytPoints: readReward("checkin_milestone_30_byt_points", CHECKIN_MILESTONES[30].bytPoints),
      },
    },
  };
}

async function getConfiguredCheckinRewardSettings(db: D1Database): Promise<CheckinRewardSettings> {
  const rows = await db.prepare(
    "SELECT setting_key,setting_value FROM core_settings WHERE setting_key LIKE 'checkin_%'",
  ).all<{ setting_key: string; setting_value: string }>();
  return resolveCheckinRewardSettings(rows.results ?? []);
}

type CheckinState = {
  current_streak: number;
  last_checkin_date: string | null;
  grace_days: number;
  successes_since_grace: number;
  version: number;
};

function utcDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function dayDifference(from: string, to: string): number {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);
}

export function calculateCheckinTransition(state: CheckinState, today: string) {
  const gap = state.last_checkin_date ? dayDifference(state.last_checkin_date, today) : 1;
  const graceUsed = gap === 2 && state.grace_days > 0;
  const reset = gap > 1 && !graceUsed;
  const streak = reset ? 1 : state.current_streak + 1;
  const successes = reset ? 1 : graceUsed ? 1 : state.successes_since_grace + 1;
  const graceEarned = successes >= 7 && state.grace_days === 0;
  const graceDays = graceUsed ? 0 : graceEarned ? 1 : state.grace_days;
  return { gap, graceUsed, reset, streak, successes, graceEarned, graceDays };
}

export async function getCheckinSummary(db: D1Database, userId: string, now = new Date()) {
  await db.prepare("INSERT OR IGNORE INTO checkin_state(user_id) VALUES(?)").bind(userId).run();
  const today = utcDate(now);
  const state = await db.prepare(
    "SELECT current_streak,last_checkin_date,grace_days,successes_since_grace,version FROM checkin_state WHERE user_id=?"
  ).bind(userId).first<CheckinState>();
  const configured = await getConfiguredCheckinRewardSettings(db);
  const recent = await db.prepare(
    "SELECT checkin_date,streak_day,schedule_day,tonbyt_reward,byt_points_reward,milestone_tonbyt,milestone_byt_points,grace_day_used,created_at FROM daily_checkins WHERE user_id=? ORDER BY checkin_date DESC LIMIT 7"
  ).bind(userId).all();
  const lastClaim = ((recent.results ?? [])[0] ?? null) as { schedule_day: number; created_at: string } | null;
  const cooldownStartedAt = lastClaim?.created_at ? new Date(lastClaim.created_at.replace(" ", "T") + "Z") : null;
  const nextClaimAtDate = cooldownStartedAt ? new Date(cooldownStartedAt.getTime() + 86_400_000) : null;
  const canClaim = !nextClaimAtDate || now.getTime() >= nextClaimAtDate.getTime();
  const todayClaim = !canClaim && lastClaim ? lastClaim : null;
  return {
    today,
    cooldownStartedAt: cooldownStartedAt?.toISOString() ?? null,
    nextClaimAt: canClaim ? null : nextClaimAtDate?.toISOString() ?? null,
    currentStreak: state?.current_streak ?? 0,
    lastCheckinDate: state?.last_checkin_date ?? null,
    graceDaysAvailable: state?.grace_days ?? 0,
    successesSinceGrace: state?.successes_since_grace ?? 0,
    canClaim,
    todayClaim,
    schedule: getCheckinScheduleStatuses(state?.current_streak ?? 0, todayClaim?.schedule_day ?? null).map((status) => ({
      ...status,
      ...configured.schedule.find((item) => item.day === status.day),
    })),
    recent: recent.results ?? [],
    nextMilestone: state?.current_streak && state.current_streak < 14 ? 14 : state?.current_streak && state.current_streak < 30 ? 30 : null,
  };
}

/**
 * Claims the UTC calendar day's reward. The optimistic version update and
 * unique daily row make retries and concurrent requests safe.
 */
export async function claimDailyCheckin(db: D1Database, userId: string, now = new Date()) {
  await db.prepare("INSERT OR IGNORE INTO checkin_state(user_id) VALUES(?)").bind(userId).run();
  const today = utcDate(now);
  const state = await db.prepare(
    "SELECT current_streak,last_checkin_date,grace_days,successes_since_grace,version FROM checkin_state WHERE user_id=?"
  ).bind(userId).first<CheckinState>();
  if (!state) return { ok: false as const, reason: "checkin_state_unavailable" as const };
  const latest = await db.prepare("SELECT id,created_at FROM daily_checkins WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 1").bind(userId).first<{id:string;created_at:string}>();
  if (latest?.created_at) {
    const lastClaimAt = Date.parse(latest.created_at.replace(" ", "T") + "Z");
    if (Number.isFinite(lastClaimAt) && now.getTime() < lastClaimAt + 86_400_000) {
      return { ok: false as const, reason: "checkin_cooldown" as const };
    }
  }

  const transition = calculateCheckinTransition(state, today);
  if (transition.gap <= 0) return { ok: false as const, reason: "already_checked_in" as const };
  const { graceUsed, streak, successes, graceEarned, graceDays } = transition;
  const scheduleDay = ((streak - 1) % 7) + 1;
  const configured = await getConfiguredCheckinRewardSettings(db);
  const daily = configured.schedule[scheduleDay - 1];
  const milestone = configured.milestones[streak] ?? { tonbyt: 0, bytPoints: 0 };
  const id = crypto.randomUUID();

  const results = await db.batch([
    db.prepare(
      "UPDATE checkin_state SET current_streak=?,last_checkin_date=?,grace_days=?,successes_since_grace=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND version=? AND NOT EXISTS(SELECT 1 FROM daily_checkins WHERE user_id=? AND checkin_date=?)"
    ).bind(streak, today, graceDays, successes, userId, state.version, userId, today),
    db.prepare(
      "INSERT OR IGNORE INTO daily_checkins(id,user_id,checkin_date,streak_day,schedule_day,tonbyt_reward,byt_points_reward,milestone_tonbyt,milestone_byt_points,grace_day_used) SELECT ?,?,?,?,?,?,?,?,?,? WHERE changes()=1"
    ).bind(id,userId,today,streak,scheduleDay,daily.tonbyt,daily.bytPoints,milestone.tonbyt,milestone.bytPoints,graceUsed?1:0),
    db.prepare(
      "INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'TONBYT',?,'daily_checkin',?,?,? WHERE EXISTS(SELECT 1 FROM daily_checkins WHERE id=?) AND ?>0 ON CONFLICT(idempotency_key) DO NOTHING"
    ).bind(userId,daily.tonbyt,id,"checkin:"+userId+":"+today+":tonbyt",JSON.stringify({streakDay:streak,scheduleDay}),id,daily.tonbyt),
    db.prepare(
      "INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'TONBYT',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP"
    ).bind(userId,daily.tonbyt),
    db.prepare(
      "INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'BYT_POINTS',?,'daily_checkin',?,?,? WHERE EXISTS(SELECT 1 FROM daily_checkins WHERE id=?) AND ?>0 ON CONFLICT(idempotency_key) DO NOTHING"
    ).bind(userId,daily.bytPoints,id,"checkin:"+userId+":"+today+":byt",JSON.stringify({streakDay:streak,scheduleDay}),id,daily.bytPoints),
    db.prepare(
      "INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'BYT_POINTS',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP"
    ).bind(userId,daily.bytPoints),
    db.prepare(
      "INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'TONBYT',?,'checkin_milestone',?,?,? WHERE EXISTS(SELECT 1 FROM daily_checkins WHERE id=?) AND ?>0 ON CONFLICT(idempotency_key) DO NOTHING"
    ).bind(userId,milestone.tonbyt,id,"checkin:"+userId+":"+today+":milestone-tonbyt",JSON.stringify({streakDay:streak}),id,milestone.tonbyt),
    db.prepare(
      "INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'TONBYT',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP"
    ).bind(userId,milestone.tonbyt),
    db.prepare(
      "INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'BYT_POINTS',?,'checkin_milestone',?,?,? WHERE EXISTS(SELECT 1 FROM daily_checkins WHERE id=?) AND ?>0 ON CONFLICT(idempotency_key) DO NOTHING"
    ).bind(userId,milestone.bytPoints,id,"checkin:"+userId+":"+today+":milestone-byt",JSON.stringify({streakDay:streak}),id,milestone.bytPoints),
    db.prepare(
      "INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'BYT_POINTS',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP"
    ).bind(userId,milestone.bytPoints),
    // Keep the check-in event and Core progression counter in the same atomic
    // batch as the check-in and its reward credits.
    db.prepare(
      "INSERT OR IGNORE INTO activity_events(id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at) SELECT ?,?,'checkin_completed','daily_checkin',?,?,? WHERE EXISTS(SELECT 1 FROM daily_checkins WHERE id=?)"
    ).bind(crypto.randomUUID(),userId,id,"daily_checkin:"+userId+":"+today,now.toISOString(),id),
    db.prepare(
      "INSERT INTO core_user_progress(user_id,checkin_count) SELECT ?,1 WHERE changes()=1 ON CONFLICT(user_id) DO UPDATE SET checkin_count=core_user_progress.checkin_count+1,updated_at=CURRENT_TIMESTAMP"
    ).bind(userId)
  ]);
  if (!(results[0].meta.changes ?? 0) || !(results[1].meta.changes ?? 0)) {
    return { ok: false as const, reason: "already_checked_in" as const };
  }
  return {
    ok: true as const,
    checkin: { id, date: today, streakDay: streak, scheduleDay, tonbytReward: daily.tonbyt, bytPointsReward: daily.bytPoints, milestoneTonbyt: milestone.tonbyt, milestoneBytPoints: milestone.bytPoints, graceDayUsed: graceUsed, graceDayEarned: graceEarned },
    summary: await getCheckinSummary(db,userId,now),
  };
}
