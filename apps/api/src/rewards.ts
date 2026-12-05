export type RewardCurrency = "TONBYT" | "BYT_POINTS";
export type InitialRewardType = "onboarding_completed" | "identity_discovery_completed";
const REWARDS: Record<InitialRewardType, Partial<Record<RewardCurrency, number>>> = {
 onboarding_completed: { TONBYT: 48 },
 identity_discovery_completed: { TONBYT: 238, BYT_POINTS: 24 },
};
export type RewardBalances = { TONBYT: number; BYT_POINTS: number };
export async function grantInitialReward(db: D1Database,userId: string,rewardType: InitialRewardType): Promise<{granted:boolean;amounts:Partial<Record<RewardCurrency,number>>;balances:RewardBalances}> {
 const amounts=REWARDS[rewardType]; const statements:D1PreparedStatement[]=[];
 for(const currency of ["TONBYT","BYT_POINTS"] as const) {
  const amount=amounts[currency]; if(!amount) continue;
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
