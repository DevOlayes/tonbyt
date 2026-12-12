import { recordActivityEvent } from "./activity";
import { evaluateReferralForUser } from "./referrals";
export type TaskRow = {
 id:string; task_key:string; category:string; title:string; description:string; instructions:string;
 tonbyt_reward:number; byt_points_reward:number; frequency:string; verification_method:string;
 qualifying_for_core:number; destination_url:string|null; enabled:number; status?:string; review_reason?:string|null; share_completed?:number; share_required?:number; share_methods?:string|null;
};
export function hasTonbytNameSuffix(name:string):boolean {
 return /TONBYT/i.test(name);
}
export function applyGlobalReduction(amount:number):number {
 return amount>0?Math.round(amount*0.95):0;
}
export function calculateTaskRewardAmounts(taskKey:string,tonbytReward:number,bytPointsReward:number,bonus:{tonbyt:number;bytPoints:number}={tonbyt:0,bytPoints:0}) {
 const {tonbyt,bytPoints}=bonus;
 if(!Number.isSafeInteger(tonbyt)||!Number.isSafeInteger(bytPoints)||tonbyt<0||bytPoints<0||
   ((tonbyt>0||bytPoints>0)&&taskKey!=="reproduced_bug_report")||
   tonbytReward+tonbyt>950||bytPointsReward+bytPoints>150) return null;
 if(["add_tonbyt_to_telegram_name","first_identity_share","first_referral_share"].includes(taskKey)) return {TONBYT:tonbytReward+tonbyt,BYT_POINTS:bytPointsReward+bytPoints};
 return {TONBYT:applyGlobalReduction(tonbytReward+tonbyt),BYT_POINTS:applyGlobalReduction(bytPointsReward+bytPoints)};
}
export async function listTasks(db:D1Database,userId:string) {
 const result=await db.prepare(`
 SELECT t.id,t.task_key,t.category,t.title,t.description,t.instructions,
 CASE t.task_key WHEN 'complete_onboarding' THEN 48 WHEN 'identity_discovery' THEN 238 ELSE t.tonbyt_reward END AS tonbyt_reward,
 CASE t.task_key WHEN 'identity_discovery' THEN 24 ELSE t.byt_points_reward END AS byt_points_reward,
 t.frequency,t.verification_method,t.qualifying_for_core,t.destination_url,t.enabled,
 (SELECT COUNT(*) FROM task_share_progress p WHERE p.user_id=? AND p.task_key=t.task_key) AS share_completed,
 CASE t.task_key WHEN 'first_identity_share' THEN 4 WHEN 'first_referral_share' THEN 3 ELSE 0 END AS share_required,
 (SELECT GROUP_CONCAT(p.share_method,',') FROM task_share_progress p WHERE p.user_id=? AND p.task_key=t.task_key) AS share_methods,
 CASE
  WHEN t.frequency='once' AND EXISTS(SELECT 1 FROM task_retry_grants g WHERE g.user_id=? AND g.task_id=t.id AND g.status='pending') THEN 'available'
  WHEN t.frequency='once' AND EXISTS(SELECT 1 FROM task_submissions s WHERE s.user_id=? AND s.task_id=t.id AND s.status='reward_credited') THEN 'reward_credited'
  WHEN t.frequency='daily' AND EXISTS(SELECT 1 FROM task_daily_claims d WHERE d.user_id=? AND d.task_id=t.id AND d.claim_date=date('now')) THEN 'reward_credited'
  ELSE COALESCE((SELECT s.status FROM task_submissions s WHERE s.user_id=? AND s.task_id=t.id AND s.status IN ('started','submitted','under_review','approved','rejected') ORDER BY s.created_at DESC LIMIT 1),'available')
 END AS status,
 CASE WHEN EXISTS(SELECT 1 FROM task_retry_grants g WHERE g.user_id=? AND g.task_id=t.id AND g.status='pending') THEN NULL ELSE (SELECT s.review_reason FROM task_submissions s WHERE s.user_id=? AND s.task_id=t.id ORDER BY s.created_at DESC LIMIT 1) END AS review_reason
 FROM tasks t WHERE t.enabled=1 AND t.archived_at IS NULL AND (t.category IN ('sharing','social') OR t.task_key IN ('add_tonbyt_to_telegram_name','join_official_channel')) AND (t.starts_at IS NULL OR datetime(t.starts_at)<=datetime('now')) AND (t.ends_at IS NULL OR datetime(t.ends_at)>=datetime('now')) AND (t.participant_limit IS NULL OR (SELECT COUNT(DISTINCT p.user_id) FROM task_submissions p WHERE p.task_id=t.id)<t.participant_limit)
 ORDER BY t.sort_order,t.title
 `).bind(userId,userId,userId,userId,userId,userId,userId,userId).all<TaskRow>();
 return result.results??[];
}
export async function startTask(db:D1Database,userId:string,taskId:string) {
 const task=await db.prepare("SELECT id,task_key,frequency,verification_method FROM tasks WHERE id=? AND enabled=1 AND archived_at IS NULL AND (starts_at IS NULL OR datetime(starts_at)<=datetime('now')) AND (ends_at IS NULL OR datetime(ends_at)>=datetime('now')) AND (participant_limit IS NULL OR (SELECT COUNT(DISTINCT p.user_id) FROM task_submissions p WHERE p.task_id=tasks.id)<participant_limit)").bind(taskId).first<{id:string;task_key:string;frequency:string;verification_method:string}>();
 if(!task)return {ok:false as const,reason:"task_not_available"};
 if(task.verification_method!=="manual"&&task.task_key!=="add_tonbyt_to_telegram_name"&&task.task_key!=="join_official_channel")return {ok:false as const,reason:"task_is_completed_automatically"};
 const retryGrant=task.frequency==="once"?await db.prepare("SELECT id FROM task_retry_grants WHERE user_id=? AND task_id=? AND status='pending' ORDER BY created_at LIMIT 1").bind(userId,taskId).first<{id:string}>():null;
 const existing=retryGrant?null:await db.prepare("SELECT id,status FROM task_submissions WHERE user_id=? AND task_id=? AND status IN ('started','submitted','under_review','approved','reward_credited') ORDER BY created_at DESC LIMIT 1").bind(userId,taskId).first<{id:string;status:string}>();
 if(existing && task.frequency==='once')return {ok:true as const,submission:existing};
 const id=crypto.randomUUID();
 await db.prepare("INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key) VALUES(?,?,?,'started',?)").bind(id,userId,taskId,"task-start:"+userId+":"+taskId+":"+id).run();
 return {ok:true as const,submission:{id,status:"started"}};
}
export async function submitTask(db:D1Database,userId:string,taskId:string,text:string) {
 const task=await db.prepare("SELECT id,frequency,verification_method FROM tasks WHERE id=? AND enabled=1 AND archived_at IS NULL AND (starts_at IS NULL OR datetime(starts_at)<=datetime('now')) AND (ends_at IS NULL OR datetime(ends_at)>=datetime('now')) AND (participant_limit IS NULL OR (SELECT COUNT(DISTINCT p.user_id) FROM task_submissions p WHERE p.task_id=tasks.id)<participant_limit)").bind(taskId).first<{id:string;frequency:string;verification_method:string}>();
 if(!task)return {ok:false as const,reason:"task_not_available"};
 if(task.verification_method!=="manual")return {ok:false as const,reason:"task_is_completed_automatically"};
 const content=text.trim();
 if(content.length<8||content.length>4000)return {ok:false as const,reason:"submission_must_be_8_to_4000_characters"};
 const today= new Date().toISOString().slice(0,10);
 const existing=await db.prepare("SELECT id,status FROM task_submissions WHERE user_id=? AND task_id=? AND status IN ('submitted','under_review','approved','reward_credited') ORDER BY created_at DESC LIMIT 1").bind(userId,taskId).first<{id:string;status:string}>();
 if(existing && task.frequency==='once')return {ok:false as const,reason:"task_already_submitted"};
 const id=crypto.randomUUID();
 await db.prepare("INSERT INTO task_submissions(id,user_id,task_id,status,submission_text,idempotency_key,submitted_at) VALUES(?,?,?,'under_review',?,?,CURRENT_TIMESTAMP)").bind(id,userId,taskId,content,"task-submit:"+userId+":"+taskId+":"+today+":"+id).run();
 return {ok:true as const,submission:{id,status:"under_review"}};
}
export async function reviewTask(db:D1Database,adminId:string,submissionId:string,decision:"approve"|"reject",reason?:string,exceptionalBonus:{tonbyt:number;bytPoints:number}={tonbyt:0,bytPoints:0}) {
 const row=await db.prepare(`
 SELECT s.id,s.user_id,s.task_id,s.status,t.task_key,t.frequency,t.tonbyt_reward,t.byt_points_reward,t.qualifying_for_core
 FROM task_submissions s JOIN tasks t ON t.id=s.task_id WHERE s.id=?
 `).bind(submissionId).first<{id:string;user_id:string;task_id:string;status:string;task_key:string;frequency:string;tonbyt_reward:number;byt_points_reward:number;qualifying_for_core:number}>();
 if(!row)return {ok:false as const,reason:"submission_not_found"};
 const rewardAmounts=calculateTaskRewardAmounts(row.task_key,row.tonbyt_reward,row.byt_points_reward,exceptionalBonus);
 if(!rewardAmounts)return {ok:false as const,reason:"invalid_exceptional_bonus"};
 if(row.status!=="under_review"&&row.status!=="submitted"&&row.status!=="approved")return {ok:false as const,reason:"submission_not_reviewable"};
 if(decision==="reject"){
  await db.prepare("UPDATE task_submissions SET status='rejected',review_reason=?,reviewed_at=CURRENT_TIMESTAMP,reviewed_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('under_review','submitted','approved')").bind((reason??"").slice(0,1000)||"Submission did not meet the task requirements.",adminId,submissionId).run();
  return {ok:true as const,status:"rejected"};
 }
 const tonbyt=rewardAmounts.TONBYT;
 const points=rewardAmounts.BYT_POINTS;
 const statements:D1PreparedStatement[]=[];
 await db.prepare("UPDATE task_submissions SET status='approved',reviewed_at=CURRENT_TIMESTAMP,reviewed_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(adminId,submissionId).run();
 for(const [currency,amount] of [["TONBYT",tonbyt],["BYT_POINTS",points]] as const){
  if(!amount)continue;
  const key="task:"+submissionId+":"+currency;
  statements.push(
   db.prepare("INSERT INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key) VALUES(?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING").bind(row.user_id,row.task_id,submissionId,currency,amount,key),
   db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,?,? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(row.user_id,currency,amount)
  );
 }
 if(row.frequency==="daily"){
  statements.push(db.prepare("INSERT OR IGNORE INTO task_daily_claims(user_id,task_id,claim_date,submission_id) VALUES(?,?,date('now'),?)").bind(row.user_id,row.task_id,submissionId));
 }
 statements.push(db.prepare("UPDATE task_submissions SET status='reward_credited',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(submissionId));
 await db.batch(statements);
 return {ok:true as const,status:"reward_credited",amounts:{TONBYT:tonbyt,BYT_POINTS:points},qualifyingForCore:row.qualifying_for_core===1,taskKey:row.task_key,userId:row.user_id};
}

/** Credit a server-observed automatic task exactly once per UTC day (or once ever). */
export async function completeAutomaticTask(db:D1Database,userId:string,taskKey:string,occurredAt=new Date(),options:{suppressReward?:boolean}={}) {
 const task=await db.prepare("SELECT id,frequency,tonbyt_reward,byt_points_reward,qualifying_for_core FROM tasks WHERE task_key=? AND enabled=1 AND archived_at IS NULL AND (starts_at IS NULL OR datetime(starts_at)<=datetime('now')) AND (ends_at IS NULL OR datetime(ends_at)>=datetime('now')) AND (participant_limit IS NULL OR (SELECT COUNT(DISTINCT p.user_id) FROM task_submissions p WHERE p.task_id=tasks.id)<participant_limit) AND verification_method='automatic'").bind(taskKey).first<{id:string;frequency:string;tonbyt_reward:number;byt_points_reward:number;qualifying_for_core:number}>();
 if(!task)return {ok:false as const,reason:"task_not_available"};
 const date=occurredAt.toISOString().slice(0,10);
 const submissionId=crypto.randomUUID();
 const retryGrant=task.frequency==="once"?await db.prepare("SELECT id FROM task_retry_grants WHERE user_id=? AND task_id=? AND status='pending' ORDER BY created_at LIMIT 1").bind(userId,task.id).first<{id:string}>():null;
 const baseIdem=task.frequency==="daily"?"automatic-task:"+userId+":"+taskKey+":"+date:"automatic-task:"+userId+":"+taskKey;
 const idem=retryGrant?baseIdem+":retry:"+retryGrant.id:baseIdem;
 const statements:D1PreparedStatement[]=[
  db.prepare("INSERT OR IGNORE INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at) VALUES(?,?,?,'reward_credited',?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").bind(submissionId,userId,task.id,idem)
 ];
 if(task.frequency==="daily") statements.push(db.prepare("INSERT OR IGNORE INTO task_daily_claims(user_id,task_id,claim_date,submission_id) SELECT ?,?,?,? WHERE changes()=1").bind(userId,task.id,date,submissionId));
 const exactReward=["add_tonbyt_to_telegram_name","first_identity_share","first_referral_share"].includes(taskKey);
 const tonbyt=exactReward?task.tonbyt_reward:applyGlobalReduction(task.tonbyt_reward),points=exactReward?task.byt_points_reward:applyGlobalReduction(task.byt_points_reward);
 if(!options.suppressReward) for(const [currency,amount] of [["TONBYT",tonbyt],["BYT_POINTS",points]] as const) {
  if(!amount)continue;
  statements.push(
   db.prepare("INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id=? AND idempotency_key=?)").bind(userId,task.id,submissionId,currency,amount,idem+":"+currency,submissionId,idem),
   db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,?,? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(userId,currency,amount)
  );
 }
 if(retryGrant) statements.push(db.prepare("UPDATE task_retry_grants SET status='used',used_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending' AND EXISTS(SELECT 1 FROM task_submissions WHERE id=? AND idempotency_key=?)").bind(retryGrant.id,submissionId,idem));
 const result=await db.batch(statements);
 const inserted=(result[0].meta.changes??0)>0;
 if(inserted&&task.qualifying_for_core===1) {
  await recordActivityEvent(db,{userId,eventType:"task_completed",sourceType:"qualifying_task",sourceReference:taskKey,idempotencyKey:"qualifying-task:"+idem,occurredAt:occurredAt.toISOString()});
  await evaluateReferralForUser(db,userId);
 }
 return {ok:inserted,amounts:options.suppressReward?{TONBYT:0,BYT_POINTS:0}:{TONBYT:tonbyt,BYT_POINTS:points}};
}
