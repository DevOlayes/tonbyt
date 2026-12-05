export const CORE_CYCLE_SECONDS = 8 * 60 * 60;
export const CORE_STARTER_RATE = 380;


export const CORE_LEVELS = [
 { name:"Starter", rate:380, checkins:0, tasks:0, referrals:0 },
 { name:"Active", rate:428, checkins:7, tasks:5, referrals:0 },
 { name:"Advanced", rate:475, checkins:14, tasks:15, referrals:3 },
 { name:"Elite", rate:546, checkins:30, tasks:30, referrals:10 },
 { name:"Master", rate:618, checkins:60, tasks:60, referrals:25 },
 { name:"Legend / OG", rate:760, checkins:0, tasks:0, referrals:1000 }
] as const;
export async function getCoreProgress(db: D1Database, userId: string) {
 const row = await db.prepare("SELECT checkin_count,qualifying_task_count,verified_direct_referral_count FROM core_user_progress WHERE user_id=?").bind(userId).first<{checkin_count:number;qualifying_task_count:number;verified_direct_referral_count:number}>();
 const p = row ?? {checkin_count:0,qualifying_task_count:0,verified_direct_referral_count:0};
 const index = Math.max(0, CORE_LEVELS.map((l,i)=>({l,i})).filter(({l}) => l.name==="Legend / OG" ? p.verified_direct_referral_count>=1000 : p.checkin_count>=l.checkins && p.qualifying_task_count>=l.tasks && p.verified_direct_referral_count>=l.referrals).reduce((n,x)=>Math.max(n,x.i),0));
 const level = CORE_LEVELS[index];
 return {checkins:p.checkin_count,qualifyingTasks:p.qualifying_task_count,verifiedDirectReferrals:p.verified_direct_referral_count,level:level.name,ratePerCycle:level.rate,nextLevel:CORE_LEVELS[index+1]??null};
}
export async function getActiveCoreBoost(db: D1Database,userId:string,now=new Date().toISOString()) {
 const rows=await db.prepare("SELECT id,boost_type,percentage,starts_at,expires_at FROM core_boosts WHERE user_id=? AND status='active' AND datetime(starts_at)<=datetime(?) AND datetime(expires_at)>datetime(?) ORDER BY percentage DESC").bind(userId,now,now).all<{id:string;boost_type:string;percentage:number;starts_at:string;expires_at:string}>();
 const boosts=rows.results??[]; const raw=boosts.reduce((n,b)=>n+b.percentage,0);
 return {percentage:Math.min(50,raw),boosts,capped:raw>50};
}

export type CoreCycle = {
  id: string;
  level: string;
  rate_per_cycle: number;
  activated_at: string;
  completes_at: string;
  status: "active" | "ready" | "collected";
  collected_amount: number | null;
  collected_at: string | null;
};

function iso(value: string): number {
  const normalized = value.includes("T") ? value : value.replace(" ", "T") + "Z";
  return Date.parse(normalized.endsWith("Z") ? normalized : normalized + "Z");
}

export async function getCoreSummary(db: D1Database, userId: string, now = Date.now()) {
  const latest = await db.prepare(
    "SELECT id,level,rate_per_cycle,activated_at,completes_at,status,collected_amount,collected_at FROM core_cycles WHERE user_id=? AND status IN ('active','ready') ORDER BY activated_at DESC LIMIT 1"
  ).bind(userId).first<CoreCycle>();
  if (!latest) {
    const progress = await getCoreProgress(db, userId);
    const last = await db.prepare(
      "SELECT id,level,rate_per_cycle,activated_at,completes_at,status,collected_amount,collected_at FROM core_cycles WHERE user_id=? ORDER BY activated_at DESC LIMIT 1"
    ).bind(userId).first<CoreCycle>();
    return { level: progress.level, ratePerCycle: progress.ratePerCycle, progress, boost: await getActiveCoreBoost(db, userId), cycleDurationSeconds: CORE_CYCLE_SECONDS, cycle: null, lastCycle: last ?? null, canActivate: true, canCollect: false, progressSeconds: 0, remainingSeconds: 0, accumulated: 0 };
  }
  const start = iso(latest.activated_at);
  const end = iso(latest.completes_at);
  const ready = now >= end;
  const elapsed = Math.max(0, Math.min(CORE_CYCLE_SECONDS, Math.floor((now - start) / 1000)));
  const accumulated = ready ? latest.rate_per_cycle : Math.floor(latest.rate_per_cycle * elapsed / CORE_CYCLE_SECONDS);
  return {
    level: latest.level, ratePerCycle: latest.rate_per_cycle, progress: await getCoreProgress(db, userId), boost: await getActiveCoreBoost(db, userId), cycleDurationSeconds: CORE_CYCLE_SECONDS,
    cycle: { ...latest, status: ready ? "ready" : "active" },
    lastCycle: null, canActivate: false, canCollect: ready,
    progressSeconds: elapsed, remainingSeconds: Math.max(0, Math.ceil((end - now) / 1000)), accumulated
  };
}

export async function activateCore(db: D1Database, userId: string) {
  const eligible = await db.prepare(
    "SELECT u.onboarding_completed_at, r.id AS identity_id FROM users u LEFT JOIN identity_results r ON r.user_id=u.id AND r.combined_title IS NOT NULL WHERE u.id=? ORDER BY r.calculated_at DESC LIMIT 1"
  ).bind(userId).first<{ onboarding_completed_at: string | null; identity_id: string | null }>();
  if (!eligible?.onboarding_completed_at || !eligible.identity_id) {
    return { ok: false as const, reason: "complete_onboarding_and_identity" as const };
  }
  const summary = await getCoreSummary(db, userId);
  if (summary.cycle) return { ok: false as const, reason: summary.canCollect ? "collect_completed_cycle" as const : "cycle_already_active" as const };
  const progress = await getCoreProgress(db, userId);
  const boost = await getActiveCoreBoost(db, userId);
  const rate = Math.round(progress.ratePerCycle * (100 + boost.percentage) / 100);
  const now = new Date();
  const activatedAt = now.toISOString().replace("T", " ").replace("Z", "");
  const completesAt = new Date(now.getTime() + CORE_CYCLE_SECONDS * 1000).toISOString().replace("T", " ").replace("Z", "");
  const result = await db.prepare(
    "INSERT OR IGNORE INTO core_cycles(user_id,level,rate_per_cycle,activated_at,completes_at,status) VALUES(?,?,?,?,?,'active')"
  ).bind(userId, progress.level, rate, activatedAt, completesAt).run();
  if (!result.meta.changes) return { ok: false as const, reason: "activation_failed" as const };
  return { ok: true as const, summary: await getCoreSummary(db, userId), boostPercentage: boost.percentage };
}

export async function collectCore(db: D1Database, userId: string) {
  const cycle = await db.prepare(
    "SELECT id,level,rate_per_cycle,activated_at,completes_at,status FROM core_cycles WHERE user_id=? AND status IN ('active','ready') ORDER BY activated_at DESC LIMIT 1"
  ).bind(userId).first<CoreCycle>();
  if (!cycle) return { ok: false as const, reason: "no_collectible_cycle" as const };
  if (Date.now() < iso(cycle.completes_at)) return { ok: false as const, reason: "cycle_not_complete" as const };
  const results = await db.batch([
    db.prepare("UPDATE core_cycles SET status='collected',collected_amount=rate_per_cycle,collected_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND status IN ('active','ready') AND datetime(completes_at)<=CURRENT_TIMESTAMP").bind(cycle.id, userId),
    db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'TONBYT',?,'core_cycle_collected',?,?,? WHERE changes()=1 ON CONFLICT(idempotency_key) DO NOTHING").bind(userId, cycle.rate_per_cycle, cycle.id, "core_cycle:" + cycle.id, JSON.stringify({ level: cycle.level })),
    db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'TONBYT',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(userId, cycle.rate_per_cycle)
  ]);
  if (!(results[0].meta.changes ?? 0)) return { ok: false as const, reason: "already_collected" as const };
  if (!(results[1].meta.changes ?? 0)) return { ok: false as const, reason: "already_collected" as const };
  return { ok: true as const, amount: cycle.rate_per_cycle, currency: "TONBYT" as const, summary: await getCoreSummary(db, userId) };
}
