export const REFERRAL_STAGES = {
 qualified: { tonbyt: 202, bytPoints: 24 },
 first_activation: { tonbyt: 283, bytPoints: 48 },
 active_referral: { tonbyt: 323, bytPoints: 71 },
} as const;
export const REFERRAL_MILESTONES = [
 { count:3, tonbyt:242, bytPoints:24 },
 { count:10, tonbyt:606, bytPoints:71 },
 { count:25, tonbyt:1211, bytPoints:143 },
 { count:50, tonbyt:2423, bytPoints:238 },
 { count:100, tonbyt:4038, bytPoints:285 },
 { count:250, tonbyt:8075, bytPoints:285 },
 { count:500, tonbyt:16150, bytPoints:285 },
 { count:1000, tonbyt:40375, bytPoints:285 },
] as const;
export const FOUNDERS_TIERS = [
 { key:"early_supporter", name:"Early Supporter", referrals:3, tonbyt:404, bytPoints:95 },
 { key:"growth_supporter", name:"Growth Supporter", referrals:20, tonbyt:1615, bytPoints:380 },
 { key:"founding_ambassador", name:"Founding Ambassador", referrals:1000, tonbyt:4038, bytPoints:950 },
] as const;

import { evaluateGramCampaignForUser } from "./gram-campaign";

type Db = D1Database;
type Attribution = {id:string;referrer_user_id:string;referred_user_id:string;qualified_at:string|null;first_core_activated_at:string|null;active_at:string|null};
export function parseCampaignDate(value:string|null|undefined) { return value ? Date.parse(value.includes("T")?value:value.replace(" ","T")+"Z") : Number.NaN; }

async function creditReferralReward(db:Db,userId:string,type:"referral_stage"|"referral_milestone"|"referral_commission"|"founders_tier",reference:string,key:string,tonbyt:number,bytPoints:number,metadata:Record<string,unknown>={}) {
 const statements:D1PreparedStatement[]=[];
 for(const [currency,amount] of [["TONBYT",tonbyt],["BYT_POINTS",bytPoints]] as const) {
  if(!amount)continue;
  statements.push(
   db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) VALUES(?,?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING")
    .bind(userId,currency,amount,type,reference,key+":"+currency,JSON.stringify(metadata)),
   db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,?,? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP")
    .bind(userId,currency,amount)
  );
 }
 if(statements.length)await db.batch(statements);
}

export async function createReferralAttribution(db:Db,input:{referrerUserId:string;referredTelegramId:string;referredUserId?:string|null;shareLinkId?:string|null}) {
 if(!/^\d{1,24}$/.test(input.referredTelegramId))return false;
 const referrer=await db.prepare("SELECT telegram_id FROM users WHERE id=?").bind(input.referrerUserId).first<{telegram_id:string}>();
 if(!referrer||referrer.telegram_id===input.referredTelegramId)return false;
 if(input.referredUserId){
  const [referred,link]=await Promise.all([
   db.prepare("SELECT created_at FROM users WHERE id=? AND telegram_id=?").bind(input.referredUserId,input.referredTelegramId).first<{created_at:string}>(),
   input.shareLinkId?db.prepare("SELECT created_at FROM referral_share_links WHERE id=? AND user_id=?").bind(input.shareLinkId,input.referrerUserId).first<{created_at:string}>():Promise.resolve(null)
  ]);
  if(!referred||!link||Date.parse(referred.created_at.replace(" ","T")+"Z")<Date.parse(link.created_at.replace(" ","T")+"Z"))return false;
 }
 try {
  const row=await db.prepare("INSERT OR IGNORE INTO referral_attributions(referrer_user_id,referred_telegram_id,referred_user_id,share_link_id,attribution_status) VALUES(?,?,?,?,?) RETURNING id")
   .bind(input.referrerUserId,input.referredTelegramId,input.referredUserId??null,input.shareLinkId??null,input.referredUserId?"attributed":"pending").first<{id:string}>();
  return !!row;
 } catch { return false; }
}

export async function attachPendingReferral(db:Db,telegramId:string,userId:string) {
 const user=await db.prepare("SELECT telegram_id FROM users WHERE id=?").bind(userId).first<{telegram_id:string}>();
 if(!user||user.telegram_id!==telegramId)return false;
 const own=await db.prepare("SELECT id FROM referral_attributions WHERE referred_telegram_id=?").bind(telegramId).first<{id:string}>();
 if(!own)return false;
 const result=await db.prepare("UPDATE referral_attributions SET referred_user_id=?,attribution_status='attributed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND referred_user_id IS NULL AND referrer_user_id<>? AND attribution_status='pending'")
  .bind(userId,own.id,userId).run();
 return (result.meta.changes??0)>0;
}

async function referralRewardsEnabled(db:Db):Promise<boolean>{
 const rows=await db.prepare("SELECT control_key,enabled FROM admin_platform_controls WHERE control_key IN ('platform_paused','referrals_enabled')").all<{control_key:string;enabled:number}>();
 const values=new Map((rows.results??[]).map(x=>[x.control_key,x.enabled]));
 return values.get("platform_paused")!==1&&values.get("referrals_enabled")!==0;
}

export async function evaluateReferralForUser(db:Db,referredUserId:string) {
  if(!await referralRewardsEnabled(db))return {evaluated:false,stages:[] as string[]};
 const referral=await db.prepare("SELECT r.id,r.referrer_user_id,r.referred_user_id,r.qualified_at,r.first_core_activated_at,r.active_at,u.onboarding_completed_at FROM referral_attributions r JOIN users u ON u.id=r.referred_user_id WHERE r.referred_user_id=? AND r.attribution_status='attributed'").bind(referredUserId).first<Attribution&{onboarding_completed_at:string|null}>();
 if(!referral)return {evaluated:false,stages:[] as string[]};
 const completed:string[]=[];
 const identity=await db.prepare("SELECT id FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL ORDER BY calculated_at DESC LIMIT 1").bind(referredUserId).first<{id:string}>();
 if(referral.qualified_at===null&&referral.onboarding_completed_at&&identity){
  const stage=REFERRAL_STAGES.qualified;
  await db.batch([
   db.prepare("INSERT OR IGNORE INTO referral_stage_events(referral_id,stage,idempotency_key) VALUES(?,'qualified',?)").bind(referral.id,"referral-stage:"+referral.id+":qualified"),
   db.prepare("UPDATE referral_attributions SET qualified_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND qualified_at IS NULL AND changes()=1").bind(referral.id),
   db.prepare("INSERT INTO core_user_progress(user_id,verified_direct_referral_count) SELECT ?,1 WHERE changes()=1 ON CONFLICT(user_id) DO UPDATE SET verified_direct_referral_count=core_user_progress.verified_direct_referral_count+1,updated_at=CURRENT_TIMESTAMP").bind(referral.referrer_user_id)
  ]);
  const credited=await db.prepare("SELECT id FROM referral_stage_events WHERE referral_id=? AND stage='qualified'").bind(referral.id).first<{id:string}>();
  if(credited){await creditReferralReward(db,referral.referrer_user_id,"referral_stage",referral.id,"referral-stage:"+referral.id+":qualified",stage.tonbyt,stage.bytPoints,{stage:"qualified",referredUserId});completed.push("qualified");await awardReferralMilestones(db,referral.referrer_user_id);}
 }
 const firstCycle=await db.prepare("SELECT activated_at FROM core_cycles WHERE user_id=? ORDER BY activated_at ASC LIMIT 1").bind(referredUserId).first<{activated_at:string}>();
 if(firstCycle&&!referral.first_core_activated_at){
  await db.prepare("UPDATE referral_attributions SET first_core_activated_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND first_core_activated_at IS NULL").bind(firstCycle.activated_at,referral.id).run();
 }
 if(firstCycle){
  const stage=REFERRAL_STAGES.first_activation;
  await db.prepare("INSERT OR IGNORE INTO referral_stage_events(referral_id,stage,idempotency_key) VALUES(?,'first_activation',?)").bind(referral.id,"referral-stage:"+referral.id+":first_activation").run();
  const exists=await db.prepare("SELECT id FROM referral_stage_events WHERE referral_id=? AND stage='first_activation'").bind(referral.id).first<{id:string}>();
  if(exists){await creditReferralReward(db,referral.referrer_user_id,"referral_stage",referral.id,"referral-stage:"+referral.id+":first_activation",stage.tonbyt,stage.bytPoints,{stage:"first_activation",referredUserId});completed.push("first_activation");}
 }
 const activationAt=firstCycle?.activated_at??referral.first_core_activated_at;
 if(activationAt&&!referral.active_at){
  const qualifying=await db.prepare("SELECT id FROM activity_events WHERE user_id=? AND (event_type IN ('checkin_completed','core_cycle_collected') OR (event_type='task_completed' AND source_type='qualifying_task')) AND datetime(occurred_at)>datetime(?) AND datetime(occurred_at)<=datetime(?,'+7 days') ORDER BY occurred_at ASC LIMIT 1")
   .bind(referredUserId,activationAt,activationAt).first<{id:string}>();
  if(qualifying){
   await db.batch([
    db.prepare("INSERT OR IGNORE INTO referral_stage_events(referral_id,stage,idempotency_key) VALUES(?,'active_referral',?)").bind(referral.id,"referral-stage:"+referral.id+":active_referral"),
    db.prepare("UPDATE referral_attributions SET active_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND active_at IS NULL AND changes()=1").bind(referral.id)
   ]);
   const stage=REFERRAL_STAGES.active_referral;
   const exists=await db.prepare("SELECT id FROM referral_stage_events WHERE referral_id=? AND stage='active_referral'").bind(referral.id).first<{id:string}>();
   if(exists){await creditReferralReward(db,referral.referrer_user_id,"referral_stage",referral.id,"referral-stage:"+referral.id+":active_referral",stage.tonbyt,stage.bytPoints,{stage:"active_referral",referredUserId,qualifyingEventId:qualifying.id});completed.push("active_referral");}
  }
 }
 await evaluateGramCampaignForUser(db,referredUserId);
 await evaluateGramCampaignForUser(db,referral.referrer_user_id);
 return {evaluated:true,stages:[...new Set(completed)]};
}

export async function awardReferralMilestones(db:Db,userId:string) {
  if(!await referralRewardsEnabled(db))return {qualifiedReferrals:0,awardedMilestones:[] as number[]};
 const row=await db.prepare("SELECT COUNT(*) AS total FROM referral_attributions WHERE referrer_user_id=? AND qualified_at IS NOT NULL").bind(userId).first<{total:number}>();
 const total=row?.total??0;
 const awarded:number[]=[];
 for(const milestone of REFERRAL_MILESTONES){
  if(total<milestone.count)continue;
  const key="referral-milestone:"+userId+":"+milestone.count;
  const inserted=await db.prepare("INSERT OR IGNORE INTO referral_milestone_claims(user_id,qualified_referral_count,idempotency_key) VALUES(?,?,?) RETURNING id").bind(userId,milestone.count,key).first<{id:string}>();
  if(!inserted)continue;
  await creditReferralReward(db,userId,"referral_milestone",inserted.id,key,milestone.tonbyt,milestone.bytPoints,{qualifiedReferrals:milestone.count});
  awarded.push(milestone.count);
 }
 return {qualifiedReferrals:total,awardedMilestones:awarded};
}

export function calculateReferralCommission(collectedAmount:number) { return Number.isSafeInteger(collectedAmount)&&collectedAmount>0?Math.round(collectedAmount*0.08):0; }
export async function creditReferralCommission(db:Db,referredUserId:string,cycleId:string,collectedAmount:number) {
  if(!await referralRewardsEnabled(db))return {credited:false,amount:0};
 if(!Number.isSafeInteger(collectedAmount)||collectedAmount<=0)return {credited:false,amount:0};
 const referral=await db.prepare("SELECT referrer_user_id,first_core_activated_at FROM referral_attributions WHERE referred_user_id=? AND attribution_status='attributed'").bind(referredUserId).first<{referrer_user_id:string;first_core_activated_at:string|null}>();
 if(!referral?.first_core_activated_at)return {credited:false,amount:0};
 const amount=calculateReferralCommission(collectedAmount);
 if(amount<=0)return {credited:false,amount:0};
 const key="referral-commission:"+cycleId;
 const exists=await db.prepare("SELECT id FROM reward_ledger WHERE idempotency_key=?").bind(key+":TONBYT").first<{id:string}>();
 if(exists)return {credited:false,amount};
 await creditReferralReward(db,referral.referrer_user_id,"referral_commission",cycleId,key,amount,0,{directReferralUserId:referredUserId,coreCycleId:cycleId,rate:0.08,baseCollectedTonbyt:collectedAmount});
 return {credited:true,amount};
}

export async function reconcileReferralDashboard(db:Db,userId:string) {
 const rows=await db.prepare("SELECT r.referred_user_id FROM referral_attributions r WHERE r.referrer_user_id=? AND r.referred_user_id IS NOT NULL AND (NOT EXISTS(SELECT 1 FROM gram_referral_qualifications g WHERE g.referral_id=r.id) OR (r.qualified_at IS NULL AND EXISTS(SELECT 1 FROM users u JOIN identity_results i ON i.user_id=u.id AND i.combined_title IS NOT NULL WHERE u.id=r.referred_user_id AND u.onboarding_completed_at IS NOT NULL)) OR (r.first_core_activated_at IS NULL AND EXISTS(SELECT 1 FROM core_cycles c WHERE c.user_id=r.referred_user_id)) OR (r.active_at IS NULL AND EXISTS(SELECT 1 FROM core_cycles c JOIN activity_events e ON e.user_id=c.user_id AND (e.event_type IN ('checkin_completed','core_cycle_collected') OR (e.event_type='task_completed' AND e.source_type='qualifying_task')) AND datetime(e.occurred_at)>datetime(c.activated_at) AND datetime(e.occurred_at)<=datetime(c.activated_at,'+7 days') WHERE c.user_id=r.referred_user_id)) ) ORDER BY r.created_at DESC LIMIT 200").bind(userId).all<{referred_user_id:string}>();
 const ids=[...new Set((rows.results??[]).map(row=>row.referred_user_id))];
 for(let i=0;i<ids.length;i+=5) {
  await Promise.all(ids.slice(i,i+5).map(id=>evaluateReferralForUser(db,id).catch(error=>console.error("referral_reconcile_failed",id,error))));
 }
}

export async function getReferralDashboard(db:Db,userId:string) {
 const milestones=await awardReferralMilestones(db,userId);
 const [rows,stats,commission,weekly,lifetime,claimed]=await Promise.all([
  db.prepare("SELECT r.id,r.attribution_status,r.qualified_at,r.first_core_activated_at,r.active_at,r.created_at,u.display_name,u.username FROM referral_attributions r LEFT JOIN users u ON u.id=r.referred_user_id WHERE r.referrer_user_id=? ORDER BY r.created_at DESC LIMIT 200").bind(userId).all(),
  db.prepare("SELECT COUNT(*) AS invitations,SUM(CASE WHEN attribution_status='attributed' THEN 1 ELSE 0 END) AS joined,SUM(CASE WHEN qualified_at IS NOT NULL THEN 1 ELSE 0 END) AS qualified,SUM(CASE WHEN first_core_activated_at IS NOT NULL THEN 1 ELSE 0 END) AS activated,SUM(CASE WHEN active_at IS NOT NULL THEN 1 ELSE 0 END) AS active,SUM(CASE WHEN qualified_at IS NULL THEN 1 ELSE 0 END) AS pending FROM referral_attributions WHERE referrer_user_id=?").bind(userId).first<{invitations:number;joined:number;qualified:number;activated:number;active:number;pending:number}>(),
  db.prepare("SELECT COALESCE(SUM(amount),0) AS total FROM reward_ledger WHERE user_id=? AND reward_type='referral_commission' AND currency='TONBYT'").bind(userId).first<{total:number}>(),
  db.prepare("SELECT referrer_user_id,COUNT(*) AS total FROM referral_attributions WHERE qualified_at IS NOT NULL AND datetime(qualified_at)>=datetime('now','-7 days') GROUP BY referrer_user_id ORDER BY total DESC LIMIT 10").all<{referrer_user_id:string;total:number}>(),
  db.prepare("SELECT COUNT(*) AS total FROM referral_attributions WHERE referrer_user_id=? AND qualified_at IS NOT NULL").bind(userId).first<{total:number}>(),
  db.prepare("SELECT qualified_referral_count FROM referral_milestone_claims WHERE user_id=? ORDER BY qualified_referral_count").bind(userId).all<{qualified_referral_count:number}>()
 ]);
 const names=await Promise.all((weekly.results??[]).map(async x=>({rank:0,userId:x.referrer_user_id,total:x.total,name:(await db.prepare("SELECT COALESCE(display_name,username,'TONBYT Member') AS name FROM users WHERE id=?").bind(x.referrer_user_id).first<{name:string}>())?.name??"TONBYT Member"})));
 return {summary:{invitations:stats?.invitations??0,joined:stats?.joined??0,qualified:stats?.qualified??0,activated:stats?.activated??0,active:stats?.active??0,pending:stats?.pending??0,commissionTonbyt:commission?.total??0},stages:REFERRAL_STAGES,commissionRate:0.08,referrals:rows.results??[],milestones:REFERRAL_MILESTONES.map(m=>({...m,claimed:(claimed.results??[]).some(x=>x.qualified_referral_count===m.count),progress:Math.min(milestones.qualifiedReferrals,m.count)})),nextMilestone:REFERRAL_MILESTONES.find(m=>milestones.qualifiedReferrals<m.count)??null,weeklyLeaderboard:names.map((x,i)=>({...x,rank:i+1})),lifetimeQualified:lifetime?.total??0};
}

export async function getFoundersStatus(db:Db,userId:string) {
 const [campaign,tiers,count,identity,channel,wallet]=await Promise.all([
  db.prepare("SELECT campaign_name,enabled,starts_at,ends_at FROM founders_campaign_settings WHERE id='default'").first<{campaign_name:string;enabled:number;starts_at:string|null;ends_at:string|null}>(),
  db.prepare("SELECT tier_key,display_name,qualified_referrals_required,tonbyt_reward,byt_points_reward,enabled FROM founders_tiers ORDER BY qualified_referrals_required").all<{tier_key:string;display_name:string;qualified_referrals_required:number;tonbyt_reward:number;byt_points_reward:number;enabled:number}>(),
  db.prepare("SELECT COUNT(*) AS total FROM referral_attributions WHERE referrer_user_id=? AND qualified_at IS NOT NULL").bind(userId).first<{total:number}>(),
  db.prepare("SELECT id FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL LIMIT 1").bind(userId).first<{id:string}>(),
  db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='join_official_channel' LIMIT 1").bind(userId).first<{id:string}>(),
  db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='connect_ton_wallet' LIMIT 1").bind(userId).first<{id:string}>()
 ]);
 const now=Date.now();const starts=campaign?.starts_at?parseCampaignDate(campaign.starts_at):-Infinity;const ends=campaign?.ends_at?parseCampaignDate(campaign.ends_at):Infinity;
 const campaignOpen=!!campaign&&campaign.enabled===1&&now>=starts&&now<=ends;
 const qualified=count?.total??0;
 const eligible=(tiers.results??[]).filter((t:any)=>t.enabled&&qualified>=t.qualified_referrals_required).sort((a:any,b:any)=>b.qualified_referrals_required-a.qualified_referrals_required)[0]??null;
 const review=eligible?await db.prepare("SELECT id,tier_key,status,review_reason FROM founders_qualification_reviews WHERE user_id=? AND tier_key=?").bind(userId,eligible.tier_key).first():null;
 const requirements={identityDiscovery:!!identity,officialChannel:!!channel,tonWallet:!!wallet,referralRequirement:!!eligible};
 return {campaign:{name:campaign?.campaign_name??"TONBYT Founding Whitelist",enabled:campaign?.enabled===1,startsAt:campaign?.starts_at??null,endsAt:campaign?.ends_at??null,open:campaignOpen},qualifiedReferrals:qualified,requirements,eligibleTier:eligible?{key:eligible.tier_key,name:eligible.display_name,referralsRequired:eligible.qualified_referrals_required,tonbytReward:Math.round(eligible.tonbyt_reward*0.85),bytPointsReward:eligible.byt_points_reward}:null,tiers:(tiers.results??[]).map((tier:any)=>({...tier,tonbyt_reward:Math.round(tier.tonbyt_reward*0.85)})),review:review??null,canRequestReview:campaignOpen&&!!eligible&&Object.values(requirements).every(Boolean)&&(!review||review.status==="rejected")};
}

export async function requestFoundersReview(db:Db,userId:string) {
 if(!await referralRewardsEnabled(db))return {ok:false as const,reason:"referrals_paused" as const};
 const status=await getFoundersStatus(db,userId);
 if(!status.canRequestReview||!status.eligibleTier)return {ok:false as const,reason:"founders_requirements_not_met" as const};
 const row=await db.prepare("INSERT INTO founders_qualification_reviews(user_id,tier_key,status) VALUES(?,?,'pending') ON CONFLICT(user_id,tier_key) DO UPDATE SET status='pending',review_reason=NULL,reviewed_by=NULL,reviewed_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE founders_qualification_reviews.status='rejected' RETURNING id,status").bind(userId,status.eligibleTier.key).first<{id:string;status:string}>();
 return row?{ok:true as const,review:row}:{ok:false as const,reason:"review_already_exists" as const};
}

export async function reviewFoundersQualification(db:Db,reviewId:string,adminId:string,decision:"approve"|"reject",reason?:string) {
 const row=await db.prepare("SELECT id,user_id,tier_key,status FROM founders_qualification_reviews WHERE id=?").bind(reviewId).first<{id:string;user_id:string;tier_key:string;status:string}>();
 if(!row||row.status!=="pending")return {ok:false as const,reason:"review_not_pending" as const};
 if(decision==="reject"){
  await db.prepare("UPDATE founders_qualification_reviews SET status='rejected',review_reason=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind((reason??"").slice(0,1000)||"Requirements could not be verified.",adminId,reviewId).run();
  return {ok:true as const,status:"rejected" as const};
 }
 if(!await referralRewardsEnabled(db))return {ok:false as const,reason:"referrals_paused" as const};
 const [campaign,tierRow,count,identity,channel,wallet]=await Promise.all([
  db.prepare("SELECT enabled,starts_at,ends_at FROM founders_campaign_settings WHERE id='default'").first<{enabled:number;starts_at:string|null;ends_at:string|null}>(),
  db.prepare("SELECT tier_key,qualified_referrals_required,tonbyt_reward,byt_points_reward,enabled FROM founders_tiers WHERE tier_key=?").bind(row.tier_key).first<{tier_key:string;qualified_referrals_required:number;tonbyt_reward:number;byt_points_reward:number;enabled:number}>(),
  db.prepare("SELECT COUNT(*) AS total FROM referral_attributions WHERE referrer_user_id=? AND qualified_at IS NOT NULL").bind(row.user_id).first<{total:number}>(),
  db.prepare("SELECT id FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL LIMIT 1").bind(row.user_id).first<{id:string}>(),
  db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='join_official_channel' LIMIT 1").bind(row.user_id).first<{id:string}>(),
  db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='connect_ton_wallet' LIMIT 1").bind(row.user_id).first<{id:string}>()
 ]);
 const now=Date.now(),starts=campaign?.starts_at?parseCampaignDate(campaign.starts_at):-Infinity,ends=campaign?.ends_at?parseCampaignDate(campaign.ends_at):Infinity;
 if(!campaign||campaign.enabled!==1||now<starts||now>ends||!tierRow||tierRow.enabled!==1||(count?.total??0)<tierRow.qualified_referrals_required||!identity||!channel||!wallet)return {ok:false as const,reason:"founders_requirements_changed" as const};
 const key="founders-tier:"+row.user_id+":"+row.tier_key;
 const tonbytReward=Math.round(tierRow.tonbyt_reward*0.85);
 await db.batch([
  db.prepare("UPDATE founders_qualification_reviews SET status='approved',reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,reward_idempotency_key=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(adminId,key,reviewId),
  db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?, 'TONBYT', ?, 'founders_tier', ?, ?, ? WHERE changes()=1 ON CONFLICT(idempotency_key) DO NOTHING") .bind(row.user_id,tonbytReward,reviewId,key+":TONBYT",JSON.stringify({tier:row.tier_key})),
  db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?, 'TONBYT', ? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(row.user_id,tonbytReward),
  db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?, 'BYT_POINTS', ?, 'founders_tier', ?, ?, ? WHERE changes()=1 AND ?>0 ON CONFLICT(idempotency_key) DO NOTHING").bind(row.user_id,tierRow.byt_points_reward,reviewId,key+":BYT_POINTS",JSON.stringify({tier:row.tier_key}),tierRow.byt_points_reward),
  db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?, 'BYT_POINTS', ? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(row.user_id,tierRow.byt_points_reward)
 ]);
 return {ok:true as const,status:"approved" as const,tier:row.tier_key};
}
