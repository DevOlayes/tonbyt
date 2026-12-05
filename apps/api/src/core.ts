import { completeAutomaticTask } from "./tasks";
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

export function calculateCoreCycleProgress(cycle: Pick<CoreCycle, "rate_per_cycle" | "activated_at" | "completes_at">, now = Date.now()) {
  const start = iso(cycle.activated_at);
  const end = iso(cycle.completes_at);
  const ready = now >= end;
  const elapsed = Math.max(0, Math.min(CORE_CYCLE_SECONDS, Math.floor((now - start) / 1000)));
  return {
    status: ready ? "ready" as const : "active" as const,
    canCollect: ready,
    progressSeconds: elapsed,
    remainingSeconds: Math.max(0, Math.ceil((end - now) / 1000)),
    accumulated: ready ? cycle.rate_per_cycle : Math.floor(cycle.rate_per_cycle * elapsed / CORE_CYCLE_SECONDS),
  };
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
  const cycleProgress = calculateCoreCycleProgress(latest, now);
  return {
    level: latest.level, ratePerCycle: latest.rate_per_cycle, progress: await getCoreProgress(db, userId), boost: await getActiveCoreBoost(db, userId), cycleDurationSeconds: CORE_CYCLE_SECONDS,
    cycle: { ...latest, status: cycleProgress.status },
    lastCycle: null, canActivate: false, canCollect: cycleProgress.canCollect,
    progressSeconds: cycleProgress.progressSeconds, remainingSeconds: cycleProgress.remainingSeconds, accumulated: cycleProgress.accumulated
  };
}

export async function activateCore(db: D1Database, userId: string) {
  const eligible = await db.prepare(
    "SELECT u.onboarding_completed_at, r.id AS identity_id FROM users u LEFT JOIN identity_results r ON r.user_id=u.id AND r.combined_title IS NOT NULL WHERE u.id=? ORDER BY r.calculated_at DESC LIMIT 1"
  ).bind(userId).first<{ onboarding_completed_at: string | null; identity_id: string | null }>();
  if (!eligible?.onboarding_completed_at || !eligible.identity_id) {
    return { ok: false as const, reason: "complete_onboarding_and_identity" as const };
  }
  const currentSummary = await getCoreSummary(db, userId);
  if (currentSummary.cycle) return { ok: false as const, reason: currentSummary.canCollect ? "collect_completed_cycle" as const : "cycle_already_active" as const };
  const progress = await getCoreProgress(db, userId);
  const boost = await getActiveCoreBoost(db, userId);
  const rate = Math.round(progress.ratePerCycle * (100 + boost.percentage) / 100);
  const now = new Date();
  const activatedAt = now.toISOString().replace("T", " ").replace("Z", "");
  const completesAt = new Date(now.getTime() + CORE_CYCLE_SECONDS * 1000).toISOString().replace("T", " ").replace("Z", "");
  const cycleId = crypto.randomUUID();
  const results = await db.batch([
    db.prepare(
      "INSERT OR IGNORE INTO core_cycles(id,user_id,level,rate_per_cycle,activated_at,completes_at,status) VALUES(?,?,?,?,?,?,'active')"
    ).bind(cycleId,userId,progress.level,rate,activatedAt,completesAt),
    db.prepare(
      "INSERT OR IGNORE INTO activity_events(id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at) SELECT ?,?,'core_cycle_activated','core',?,?,? WHERE EXISTS(SELECT 1 FROM core_cycles WHERE id=?)"
    ).bind(crypto.randomUUID(),userId,cycleId,"core_cycle_activated:"+cycleId,now.toISOString(),cycleId),
  ]);
  if (!(results[0].meta.changes ?? 0)) return { ok: false as const, reason: "activation_failed" as const };
  const summary = await getCoreSummary(db, userId);
  return { ok: true as const, summary, boostPercentage: boost.percentage };
}

export async function collectCore(db: D1Database, userId: string, now = Date.now()) {
  const cycle = await db.prepare(
    "SELECT id,level,rate_per_cycle,activated_at,completes_at,status FROM core_cycles WHERE user_id=? AND status IN ('active','ready') ORDER BY activated_at DESC LIMIT 1"
  ).bind(userId).first<CoreCycle>();
  if (!cycle) return { ok: false as const, reason: "no_collectible_cycle" as const };
  if (now < iso(cycle.completes_at)) return { ok: false as const, reason: "cycle_not_complete" as const };
  const results = await db.batch([
    db.prepare("UPDATE core_cycles SET status='collected',collected_amount=rate_per_cycle,collected_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND status IN ('active','ready') AND datetime(completes_at)<=datetime(?) AND NOT EXISTS(SELECT 1 FROM reward_ledger WHERE idempotency_key=?)").bind(cycle.id, userId, new Date(now).toISOString(), "core_cycle:" + cycle.id),
    db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'TONBYT',?,'core_cycle_collected',?,?,? WHERE changes()=1 ON CONFLICT(idempotency_key) DO NOTHING").bind(userId, cycle.rate_per_cycle, cycle.id, "core_cycle:" + cycle.id, JSON.stringify({ level: cycle.level })),
    db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'TONBYT',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(userId, cycle.rate_per_cycle),
    db.prepare("INSERT OR IGNORE INTO activity_events(id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at) SELECT ?,?,'core_cycle_collected','core',?,?,? WHERE EXISTS(SELECT 1 FROM core_cycles WHERE id=? AND status='collected')").bind(crypto.randomUUID(),userId,cycle.id,"core_cycle_collected:"+cycle.id,new Date(now).toISOString(),cycle.id)
  ]);
  if (!(results[0].meta.changes ?? 0)) return { ok: false as const, reason: "already_collected" as const };
  if (!(results[1].meta.changes ?? 0)) return { ok: false as const, reason: "already_collected" as const };
  return { ok: true as const, amount: cycle.rate_per_cycle, currency: "TONBYT" as const, cycleId: cycle.id, summary: await getCoreSummary(db, userId) };
}


export type CoreBoostType = "standard" | "strong" | "special_event";
const BOOST_SETTING: Record<CoreBoostType, string> = {
 standard: "core_boost_standard_duration_hours",
 strong: "core_boost_strong_duration_hours",
 special_event: "core_boost_special_event_duration_hours"
};
const BOOST_PERCENT: Record<CoreBoostType, number> = { standard: 10, strong: 20, special_event: 30 };

export async function grantCoreBoost(db: D1Database, input: {
 userId: string; boostType: CoreBoostType; sourceReference: string; idempotencyKey: string; now?: Date;
}) {
 const durationRow = await db.prepare("SELECT setting_value FROM core_settings WHERE setting_key=?")
  .bind(BOOST_SETTING[input.boostType]).first<{setting_value:string}>();
 const hours = Number(durationRow?.setting_value);
 if (!Number.isInteger(hours) || hours <= 0 || hours > 24 * 30) return {ok:false as const,reason:"boost_duration_not_configured" as const};
 const now = input.now ?? new Date();
 const startsAt = now.toISOString().replace("T"," ").replace("Z","");
 const expiresAt = new Date(now.getTime()+hours*3600000).toISOString().replace("T"," ").replace("Z","");
 const inserted=await db.prepare("INSERT OR IGNORE INTO core_boosts(user_id,boost_type,percentage,starts_at,expires_at,source_reference,idempotency_key) VALUES(?,?,?,?,?,?,?) RETURNING id")
  .bind(input.userId,input.boostType,BOOST_PERCENT[input.boostType],startsAt,expiresAt,input.sourceReference,input.idempotencyKey).first<{id:string}>();
 const existing=inserted
  ? {id:inserted.id,user_id:input.userId,boost_type:input.boostType,percentage:BOOST_PERCENT[input.boostType],starts_at:startsAt,expires_at:expiresAt}
  : await db.prepare("SELECT id,user_id,boost_type,percentage,starts_at,expires_at FROM core_boosts WHERE idempotency_key=?").bind(input.idempotencyKey).first<{id:string;user_id:string;boost_type:CoreBoostType;percentage:number;starts_at:string;expires_at:string}>();
 if(!existing?.id) return {ok:false as const,reason:"duplicate_or_invalid_boost" as const};
 if(existing.user_id!==input.userId) return {ok:false as const,reason:"idempotency_key_conflict" as const};
 return {ok:true as const,boost:{id:existing.id,boostType:existing.boost_type,percentage:existing.percentage,startsAt:existing.starts_at,expiresAt:existing.expires_at}};
}

export async function getAutoClaimPricing(db: D1Database) {
 const rows = await db.prepare("SELECT setting_key,setting_value FROM core_settings WHERE setting_key LIKE 'auto_claim_price_%_day'").all<{setting_key:string;setting_value:string}>();
 const values = new Map((rows.results??[]).map(r=>[r.setting_key,r.setting_value]));
 return [1,2,3,4].map(days=>{const price=Number(values.get("auto_claim_price_"+days+"_day"));return {durationDays:days,bytPointsCost:Number.isSafeInteger(price)&&price>0?price:null};});
}

export async function purchaseCoreAutoClaim(db: D1Database,input:{
 userId:string;durationDays:number;idempotencyKey:string;now?:Date;
}) {
 if(!Number.isInteger(input.durationDays)||input.durationDays<1||input.durationDays>4) return {ok:false as const,reason:"invalid_duration" as const};
 const existing=await db.prepare("SELECT user_id,duration_days,byt_points_cost,starts_at,expires_at FROM core_auto_claims WHERE idempotency_key=?").bind(input.idempotencyKey).first<{user_id:string;duration_days:number;byt_points_cost:number;starts_at:string;expires_at:string}>();
 if(existing) return existing.user_id===input.userId
  ? {ok:true as const,claim:{durationDays:existing.duration_days,bytPointsCost:existing.byt_points_cost,startsAt:existing.starts_at,expiresAt:existing.expires_at}}
  : {ok:false as const,reason:"idempotency_key_conflict" as const};
 const now=input.now??new Date();
 const nowIso=now.toISOString();
 await db.prepare("UPDATE core_auto_claims SET status='expired' WHERE user_id=? AND status='active' AND datetime(expires_at)<=datetime(?)").bind(input.userId,nowIso).run();
 const priceRow=await db.prepare("SELECT setting_value FROM core_settings WHERE setting_key=?").bind("auto_claim_price_"+input.durationDays+"_day").first<{setting_value:string}>();
 const cost=Number(priceRow?.setting_value);
 if(!Number.isSafeInteger(cost)||cost<=0) return {ok:false as const,reason:"auto_claim_price_not_configured" as const};
 const active=await db.prepare("SELECT id FROM core_auto_claims WHERE user_id=? AND status='active' AND datetime(expires_at)>datetime(?) LIMIT 1").bind(input.userId,nowIso).first<{id:string}>();
 if(active) return {ok:false as const,reason:"auto_claim_already_active" as const};
 const startsAt=now.toISOString().replace("T"," ").replace("Z","");
 const expiresAt=new Date(now.getTime()+input.durationDays*86400000).toISOString().replace("T"," ").replace("Z","");
 const results=await db.batch([
  db.prepare("UPDATE wallet_balances SET balance=balance-?,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND currency='BYT_POINTS' AND balance>=? AND NOT EXISTS(SELECT 1 FROM core_auto_claims WHERE idempotency_key=? OR (user_id=? AND status='active' AND datetime(expires_at)>datetime(?)))").bind(cost,input.userId,cost,input.idempotencyKey,input.userId,nowIso),
  db.prepare("INSERT INTO core_auto_claims(user_id,duration_days,starts_at,expires_at,byt_points_cost,idempotency_key) SELECT ?,?,?,?,?,? WHERE changes()=1 ON CONFLICT(idempotency_key) DO NOTHING").bind(input.userId,input.durationDays,startsAt,expiresAt,cost,input.idempotencyKey)
 ]);
 if(!(results[0].meta.changes??0)) return {ok:false as const,reason:"insufficient_byt_points_or_duplicate" as const};
 if(!(results[1].meta.changes??0)) return {ok:false as const,reason:"purchase_not_recorded" as const};
 return {ok:true as const,claim:{durationDays:input.durationDays,bytPointsCost:cost,startsAt,expiresAt}};
}

export async function setCoreSetting(db:D1Database,key:string,value:string) {
 const allowed = /^(auto_claim_price_[1-4]_day|core_boost_(standard|strong|special_event)_duration_hours|checkin_day_[1-7]_(tonbyt|byt_points)|checkin_milestone_(14|30)_(tonbyt|byt_points))$/;
 if(!allowed.test(key)) return false;
 const numeric=Number(value);
 const isCheckinReward=key.startsWith("checkin_");
 if(!Number.isSafeInteger(numeric)||numeric<(isCheckinReward?0:1)||numeric>1000000) return false;
 if(key.startsWith("core_boost_")&&numeric>720) return false;
 await db.prepare("INSERT INTO core_settings(setting_key,setting_value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=CURRENT_TIMESTAMP").bind(key,String(numeric)).run();
 return true;
}

export async function processCoreAutoClaims(db:D1Database,now=Date.now()) {
 const due=await db.prepare("SELECT c.user_id,c.id AS claim_id FROM core_auto_claims c WHERE c.status='active' AND datetime(c.starts_at)<=datetime(?) AND datetime(c.expires_at)>datetime(?)").bind(new Date(now).toISOString(),new Date(now).toISOString()).all<{user_id:string;claim_id:string}>();
 let collected=0,activated=0;
 for(const claim of due.results??[]) {
  const cycle=await db.prepare("SELECT id,completes_at FROM core_cycles WHERE user_id=? AND status IN ('active','ready') ORDER BY activated_at DESC LIMIT 1").bind(claim.user_id).first<{id:string;completes_at:string}>();
  if(cycle && now>=iso(cycle.completes_at)) {
   const result=await collectCore(db,claim.user_id,now);
   if(result.ok) { collected++; await completeAutomaticTask(db,claim.user_id,"collect_core_daily",new Date(now)); }
  }
  const stillActive=await db.prepare("SELECT id FROM core_cycles WHERE user_id=? AND status IN ('active','ready') LIMIT 1").bind(claim.user_id).first<{id:string}>();
  if(!stillActive) {
   const result=await activateCore(db,claim.user_id);
   if(result.ok) { activated++; await completeAutomaticTask(db,claim.user_id,"activate_core_daily",new Date(now)); }
  }
 }
 await db.prepare("UPDATE core_auto_claims SET status='expired' WHERE status='active' AND datetime(expires_at)<=datetime(?)").bind(new Date(now).toISOString()).run();
 await db.prepare("UPDATE core_boosts SET status='expired' WHERE status='active' AND datetime(expires_at)<=datetime(?)").bind(new Date(now).toISOString()).run();
 return {claimsProcessed:(due.results??[]).length,collected,activated};
}

export async function revokeCoreBoost(db:D1Database,boostId:string) {
 const result=await db.prepare("UPDATE core_boosts SET status='revoked' WHERE id=? AND status='active'").bind(boostId).run();
 return (result.meta.changes??0)>0;
}
