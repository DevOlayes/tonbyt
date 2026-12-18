export type RewardCurrency = "TONBYT" | "BYT_POINTS";
export type InitialRewardType = "onboarding_completed" | "identity_discovery_completed";
const REWARDS: Record<InitialRewardType, Partial<Record<RewardCurrency, number>>> = {
 onboarding_completed: { TONBYT: 48 },
 identity_discovery_completed: { TONBYT: 238, BYT_POINTS: 24 },
};
export type RewardBalances = { TONBYT: number; BYT_POINTS: number };

export async function getInitialRewardAmount(db:D1Database,rewardType:InitialRewardType,currency:RewardCurrency,now=new Date()) {
 const policy=await db.prepare("SELECT amount FROM reward_policy_versions WHERE reward_type=? AND currency=? AND datetime(effective_from)<=datetime(?) AND (effective_until IS NULL OR datetime(effective_until)>datetime(?)) ORDER BY datetime(effective_from) DESC,created_at DESC LIMIT 1")
  .bind(rewardType,currency,now.toISOString(),now.toISOString()).first<{amount:number}>();
 const amount = policy?.amount ?? REWARDS[rewardType][currency] ?? 0;
 return currency === "TONBYT" && amount > 0 ? Math.round(amount * 0.85) : amount;
}

export async function createInitialRewardPolicyVersion(db:D1Database,input:{
 rewardType:InitialRewardType;currency:RewardCurrency;amount:number;effectiveFrom:string;effectiveUntil:string|null;adminId:string;
}) {
 if(!Number.isSafeInteger(input.amount)||input.amount<=0||!Number.isFinite(Date.parse(input.effectiveFrom))||
   (input.effectiveUntil!==null&&(!Number.isFinite(Date.parse(input.effectiveUntil))||Date.parse(input.effectiveUntil)<=Date.parse(input.effectiveFrom)))) return false;
 const id=crypto.randomUUID();
 try{
  const result=await db.prepare("INSERT INTO reward_policy_versions(id,reward_type,currency,amount,effective_from,effective_until,created_by) VALUES(?,?,?,?,?,?,?)")
   .bind(id,input.rewardType,input.currency,input.amount,new Date(input.effectiveFrom).toISOString(),input.effectiveUntil===null?null:new Date(input.effectiveUntil).toISOString(),input.adminId).run();
  return (result.meta.changes??0)>0;
 }catch{return false;}
}

export async function grantInitialReward(db: D1Database,userId: string,rewardType: InitialRewardType): Promise<{granted:boolean;amounts:Partial<Record<RewardCurrency,number>>;balances:RewardBalances}> {
 const amounts:Partial<Record<RewardCurrency,number>>={};
 const statements:D1PreparedStatement[]=[];
 for(const currency of ["TONBYT","BYT_POINTS"] as const) {
  const amount=await getInitialRewardAmount(db,rewardType,currency);
  if(!amount) continue;
  amounts[currency]=amount;
  const key=rewardType+":"+userId+":"+currency;
  statements.push(
   db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) VALUES(?,?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING").bind(userId,currency,amount,rewardType,userId,key,JSON.stringify({blueprint:"TONBYT3-page-6"})),
   db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,?,? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(userId,currency,amount)
  );
 }
 const results=await db.batch(statements);
 const granted=results.some((r,i)=>i%2===0&&(r.meta.changes??0)>0);
 const rows=await db.prepare("SELECT currency,balance FROM wallet_balances WHERE user_id=?").bind(userId).all<{currency:RewardCurrency;balance:number}>();
 const balances:RewardBalances={TONBYT:0,BYT_POINTS:0}; for(const row of rows.results??[]) balances[row.currency]=row.balance;
 return {granted,amounts,balances};
}
export async function getRewardSummary(db:D1Database,userId:string):Promise<{balances:RewardBalances;ledger:Array<{currency:RewardCurrency;amount:number;reward_type:string;created_at:string}>}> {
 const [b,l]=await Promise.all([
  db.prepare("SELECT currency,balance FROM wallet_balances WHERE user_id=?").bind(userId).all<{currency:RewardCurrency;balance:number}>(),
  db.prepare("SELECT currency,amount,reward_type,created_at FROM (SELECT currency,amount,reward_type,created_at FROM reward_ledger WHERE user_id=? UNION ALL SELECT currency,amount,'task_reward' AS reward_type,created_at FROM task_reward_ledger WHERE user_id=?) ORDER BY created_at DESC LIMIT 20").bind(userId,userId).all<{currency:RewardCurrency;amount:number;reward_type:string;created_at:string}>()
 ]);
 const balances:RewardBalances={TONBYT:0,BYT_POINTS:0}; for(const row of b.results??[]) balances[row.currency]=row.balance;
 return {balances,ledger:l.results??[]};
}
