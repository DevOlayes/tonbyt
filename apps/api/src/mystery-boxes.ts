export type MysteryBoxTierKey="basic"|"plus"|"premium"|"elite";
export type MysteryBoxOutcomeKey="small"|"medium"|"large"|"boost"|"jackpot";
type Outcome={tier_key?:MysteryBoxTierKey;outcome_key:MysteryBoxOutcomeKey;probability_percent:number;min_tonbyt:number|null;max_tonbyt:number|null;boost_percentage:number|null;boost_duration_hours:number|null};
type Tier={tier_key:MysteryBoxTierKey;display_name:string;price_byt_points:number;enabled:number};
function secureInt(max:number){if(!Number.isSafeInteger(max)||max<=0)throw Error("invalid_random_bound");const range=0x100000000,limit=Math.floor(range/max)*max,buf=new Uint32Array(1);do{crypto.getRandomValues(buf)}while(buf[0]>=limit);return buf[0]%max;}
export function chooseMysteryBoxOutcome<T extends {probability_percent:number}>(rows:T[]):T{if(rows.length!==5||rows.some(r=>!Number.isSafeInteger(r.probability_percent)||r.probability_percent<0||r.probability_percent>100)||rows.reduce((s,r)=>s+r.probability_percent,0)!==100)throw Error("invalid_probability_total");let n=secureInt(100);for(const row of rows){if(n<row.probability_percent)return row;n-=row.probability_percent;}throw Error("outcome_selection_failed");}
export function adjustedPrizeRange(min:number,max:number){return{min:Math.round(min*.95),max:Math.round(max*.95)};}
export async function getMysteryBoxCatalogue(db:D1Database){const [setting,tiers,outcomes]=await Promise.all([db.prepare("SELECT legal_reviewed,per_user_daily_limit,global_daily_limit FROM mystery_box_settings WHERE id='default'").first<{legal_reviewed:number;per_user_daily_limit:number|null;global_daily_limit:number|null}>(),db.prepare("SELECT tier_key,display_name,price_byt_points,enabled FROM mystery_box_tiers ORDER BY CASE tier_key WHEN 'basic' THEN 1 WHEN 'plus' THEN 2 WHEN 'premium' THEN 3 ELSE 4 END").all<Tier>(),db.prepare("SELECT tier_key,outcome_key,probability_percent,min_tonbyt,max_tonbyt,boost_percentage,boost_duration_hours FROM mystery_box_outcomes ORDER BY tier_key,CASE outcome_key WHEN 'small' THEN 1 WHEN 'medium' THEN 2 WHEN 'large' THEN 3 WHEN 'boost' THEN 4 ELSE 5 END").all<Outcome>()]);return{legalReviewed:setting?.legal_reviewed===1,perUserDailyLimit:setting?.per_user_daily_limit??null,globalDailyLimit:setting?.global_daily_limit??null,tiers:(tiers.results??[]).map(t=>({...t,outcomes:(outcomes.results??[]).filter(o=>o.tier_key===t.tier_key)}))};}
export async function getMysteryBoxHistory(db:D1Database,userId:string,limit=20){const r=await db.prepare("SELECT id,tier_key,price_byt_points,outcome_key,probability_percent,prize_tonbyt,boost_percentage,boost_duration_hours,created_at FROM mystery_box_openings WHERE user_id=? ORDER BY created_at DESC LIMIT ?").bind(userId,Math.max(1,Math.min(50,limit))).all();return r.results??[];}
export async function openMysteryBox(db:D1Database,input:{userId:string;tierKey:MysteryBoxTierKey;idempotencyKey:string;now?:Date;allowTestMode?:boolean}){
 if(typeof input.idempotencyKey!=="string"||input.idempotencyKey.length<8||input.idempotencyKey.length>120||!input.userId)return{ok:false as const,reason:"invalid_idempotency_key" as const};
 const key="mysterybox:"+input.userId+":"+input.idempotencyKey;
 const prior=await db.prepare("SELECT * FROM mystery_box_openings WHERE user_id=? AND idempotency_key=?").bind(input.userId,key).first<any>();if(prior)return{ok:true as const,replayed:true,opening:prior};
 const setting=await db.prepare("SELECT legal_reviewed,per_user_daily_limit,global_daily_limit FROM mystery_box_settings WHERE id='default'").first<{legal_reviewed:number;per_user_daily_limit:number|null;global_daily_limit:number|null}>();if(setting?.legal_reviewed!==1&&!input.allowTestMode)return{ok:false as const,reason:"legal_review_required" as const};
 const tier=await db.prepare("SELECT tier_key,display_name,price_byt_points,enabled FROM mystery_box_tiers WHERE tier_key=?").bind(input.tierKey).first<Tier>();if(!tier||tier.enabled!==1)return{ok:false as const,reason:"tier_unavailable" as const};
 const r=await db.prepare("SELECT outcome_key,probability_percent,min_tonbyt,max_tonbyt,boost_percentage,boost_duration_hours FROM mystery_box_outcomes WHERE tier_key=? ORDER BY CASE outcome_key WHEN 'small' THEN 1 WHEN 'medium' THEN 2 WHEN 'large' THEN 3 WHEN 'boost' THEN 4 ELSE 5 END").bind(input.tierKey).all<Outcome>();let o:Outcome;try{o=chooseMysteryBoxOutcome(r.results??[])}catch{return{ok:false as const,reason:"invalid_probability_configuration" as const};}
 const prize=o.min_tonbyt===null?0:o.min_tonbyt+secureInt(o.max_tonbyt!-o.min_tonbyt+1),id=crypto.randomUUID(),now=input.now??new Date(),stamp=now.toISOString().replace("T"," ").replace("Z","");
 const stmts:D1PreparedStatement[]=[
 db.prepare("UPDATE wallet_balances SET balance=balance-?,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND currency='BYT_POINTS' AND balance>=? AND EXISTS(SELECT 1 FROM mystery_box_tiers WHERE tier_key=? AND enabled=1 AND price_byt_points=?) AND (?=1 OR EXISTS(SELECT 1 FROM mystery_box_settings WHERE id='default' AND legal_reviewed=1)) AND (SELECT COUNT(*) FROM mystery_box_openings WHERE user_id=? AND date(created_at)=date('now'))<COALESCE((SELECT per_user_daily_limit FROM mystery_box_settings WHERE id='default'),2147483647) AND (SELECT COUNT(*) FROM mystery_box_openings WHERE date(created_at)=date('now'))<COALESCE((SELECT global_daily_limit FROM mystery_box_settings WHERE id='default'),2147483647)").bind(tier.price_byt_points,input.userId,tier.price_byt_points,input.tierKey,tier.price_byt_points,input.allowTestMode?1:0,input.userId),
 db.prepare("INSERT INTO mystery_box_openings(id,user_id,tier_key,price_byt_points,outcome_key,probability_percent,prize_tonbyt,boost_percentage,boost_duration_hours,idempotency_key,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE changes()=1").bind(id,input.userId,input.tierKey,tier.price_byt_points,o.outcome_key,o.probability_percent,prize,o.boost_percentage,o.boost_duration_hours,key,stamp)
 ];
 if(prize>0){stmts.push(db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'TONBYT',?,'mystery_box_prize',?,?,? WHERE EXISTS(SELECT 1 FROM mystery_box_openings WHERE id=?)").bind(input.userId,prize,id,"mystery_box_prize:"+id,JSON.stringify({tier:input.tierKey,outcome:o.outcome_key,probability:o.probability_percent}),id));stmts.push(db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'TONBYT',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(input.userId,prize));}
 if(o.boost_percentage!==null){const type=o.boost_percentage===10?"standard":o.boost_percentage===20?"strong":"special_event";stmts.push(db.prepare("INSERT OR IGNORE INTO core_boosts(user_id,boost_type,percentage,starts_at,expires_at,source_reference,idempotency_key) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mystery_box_openings WHERE id=?)").bind(input.userId,type,o.boost_percentage,stamp,new Date(now.getTime()+o.boost_duration_hours!*3600000).toISOString().replace("T"," ").replace("Z",""),id,"mystery_box_boost:"+id,id));}
 let results:D1Result[];try{results=await db.batch(stmts);}catch(error){const replay=await db.prepare("SELECT * FROM mystery_box_openings WHERE user_id=? AND idempotency_key=?").bind(input.userId,key).first<any>();if(replay)return{ok:true as const,replayed:true,opening:replay};throw error;}if((results[0]?.meta.changes??0)!==1){const replay=await db.prepare("SELECT * FROM mystery_box_openings WHERE user_id=? AND idempotency_key=?").bind(input.userId,key).first<any>();if(replay)return{ok:true as const,replayed:true,opening:replay};const counts=await Promise.all([db.prepare("SELECT COUNT(*) AS n FROM mystery_box_openings WHERE date(created_at)=date('now')").first<{n:number}>(),db.prepare("SELECT COUNT(*) AS n FROM mystery_box_openings WHERE user_id=? AND date(created_at)=date('now')").bind(input.userId).first<{n:number}>()]);if(setting?.per_user_daily_limit!==null&&setting?.per_user_daily_limit!==undefined&&(counts[1]?.n??0)>=setting.per_user_daily_limit)return{ok:false as const,reason:"daily_limit_reached" as const};if(setting?.global_daily_limit!==null&&setting?.global_daily_limit!==undefined&&(counts[0]?.n??0)>=setting.global_daily_limit)return{ok:false as const,reason:"global_limit_reached" as const};return{ok:false as const,reason:"insufficient_byt_points" as const};}
 return{ok:true as const,replayed:false,opening:await db.prepare("SELECT * FROM mystery_box_openings WHERE id=?").bind(id).first<any>()};
}

export type MysteryBoxPurchase = {id:string;user_id:string;tier_key:MysteryBoxTierKey;price_byt_points:number;status:"sealed"|"opened";idempotency_key:string;created_at:string;opened_at:string|null};
export async function getMysteryBoxPurchases(db:D1Database,userId:string){
 const r=await db.prepare("SELECT id,user_id,tier_key,price_byt_points,status,idempotency_key,created_at,opened_at FROM mystery_box_purchases WHERE user_id=? ORDER BY created_at DESC LIMIT 20").bind(userId).all<MysteryBoxPurchase>();
 return r.results??[];
}
export async function purchaseMysteryBox(db:D1Database,input:{userId:string;tierKey:MysteryBoxTierKey;idempotencyKey:string;allowTestMode?:boolean}){
 if(typeof input.idempotencyKey!=="string"||input.idempotencyKey.length<8||input.idempotencyKey.length>120||!input.userId)return{ok:false as const,reason:"invalid_idempotency_key" as const};
 const key="mysterybox-purchase:"+input.userId+":"+input.idempotencyKey;
 const prior=await db.prepare("SELECT id,user_id,tier_key,price_byt_points,status,idempotency_key,created_at,opened_at FROM mystery_box_purchases WHERE user_id=? AND idempotency_key=?").bind(input.userId,key).first<MysteryBoxPurchase>();
 if(prior)return{ok:true as const,replayed:true,purchase:prior};
 const setting=await db.prepare("SELECT legal_reviewed,per_user_daily_limit,global_daily_limit FROM mystery_box_settings WHERE id='default'").first<{legal_reviewed:number;per_user_daily_limit:number|null;global_daily_limit:number|null}>();
 if(setting?.legal_reviewed!==1&&!input.allowTestMode)return{ok:false as const,reason:"legal_review_required" as const};
 const tier=await db.prepare("SELECT tier_key,display_name,price_byt_points,enabled FROM mystery_box_tiers WHERE tier_key=?").bind(input.tierKey).first<Tier>();
 if(!tier||tier.enabled!==1)return{ok:false as const,reason:"tier_unavailable" as const};
 const id=crypto.randomUUID();
 const stmts:D1PreparedStatement[]=[
  db.prepare("UPDATE wallet_balances SET balance=balance-?,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND currency='BYT_POINTS' AND balance>=? AND EXISTS(SELECT 1 FROM mystery_box_tiers WHERE tier_key=? AND enabled=1 AND price_byt_points=?) AND (?=1 OR EXISTS(SELECT 1 FROM mystery_box_settings WHERE id='default' AND legal_reviewed=1)) AND (SELECT COUNT(*) FROM mystery_box_purchases WHERE user_id=? AND date(created_at)=date('now'))<COALESCE((SELECT per_user_daily_limit FROM mystery_box_settings WHERE id='default'),2147483647) AND (SELECT COUNT(*) FROM mystery_box_purchases WHERE date(created_at)=date('now'))<COALESCE((SELECT global_daily_limit FROM mystery_box_settings WHERE id='default'),2147483647)").bind(tier.price_byt_points,input.userId,tier.price_byt_points,input.tierKey,tier.price_byt_points,input.allowTestMode?1:0,input.userId),
  db.prepare("INSERT INTO mystery_box_purchases(id,user_id,tier_key,price_byt_points,status,idempotency_key) SELECT ?,?,?,?,'sealed',? WHERE changes()=1").bind(id,input.userId,input.tierKey,tier.price_byt_points,key)
 ];
 try{
  const results=await db.batch(stmts);
  if((results[0]?.meta.changes??0)!==1){
   const replay=await db.prepare("SELECT id,user_id,tier_key,price_byt_points,status,idempotency_key,created_at,opened_at FROM mystery_box_purchases WHERE user_id=? AND idempotency_key=?").bind(input.userId,key).first<MysteryBoxPurchase>();
   if(replay)return{ok:true as const,replayed:true,purchase:replay};
   const counts=await Promise.all([db.prepare("SELECT COUNT(*) AS n FROM mystery_box_purchases WHERE date(created_at)=date('now')").first<{n:number}>(),db.prepare("SELECT COUNT(*) AS n FROM mystery_box_purchases WHERE user_id=? AND date(created_at)=date('now')").bind(input.userId).first<{n:number}>()]);
   if(setting?.per_user_daily_limit!==null&&setting?.per_user_daily_limit!==undefined&&(counts[1]?.n??0)>=setting.per_user_daily_limit)return{ok:false as const,reason:"daily_limit_reached" as const};
   if(setting?.global_daily_limit!==null&&setting?.global_daily_limit!==undefined&&(counts[0]?.n??0)>=setting.global_daily_limit)return{ok:false as const,reason:"global_limit_reached" as const};
   return{ok:false as const,reason:"insufficient_byt_points" as const};
  }
 }catch(error){
  const replay=await db.prepare("SELECT id,user_id,tier_key,price_byt_points,status,idempotency_key,created_at,opened_at FROM mystery_box_purchases WHERE user_id=? AND idempotency_key=?").bind(input.userId,key).first<MysteryBoxPurchase>();
  if(replay)return{ok:true as const,replayed:true,purchase:replay};
  throw error;
 }
 const purchase=await db.prepare("SELECT id,user_id,tier_key,price_byt_points,status,idempotency_key,created_at,opened_at FROM mystery_box_purchases WHERE id=?").bind(id).first<MysteryBoxPurchase>();
 return purchase?{ok:true as const,replayed:false,purchase}:{ok:false as const,reason:"purchase_failed" as const};
}
export async function unwrapMysteryBox(db:D1Database,input:{userId:string;purchaseId:string;now?:Date}){
 const purchase=await db.prepare("SELECT id,user_id,tier_key,price_byt_points,status,idempotency_key,created_at,opened_at FROM mystery_box_purchases WHERE id=? AND user_id=?").bind(input.purchaseId,input.userId).first<MysteryBoxPurchase>();
 if(!purchase)return{ok:false as const,reason:"purchase_not_found" as const};
 const prior=await db.prepare("SELECT * FROM mystery_box_openings WHERE purchase_id=?").bind(purchase.id).first<any>();
 if(prior)return{ok:true as const,replayed:true,opening:prior};
 if(purchase.status!=="sealed")return{ok:false as const,reason:"purchase_already_opened" as const};
 const rows=await db.prepare("SELECT outcome_key,probability_percent,min_tonbyt,max_tonbyt,boost_percentage,boost_duration_hours FROM mystery_box_outcomes WHERE tier_key=? ORDER BY CASE outcome_key WHEN 'small' THEN 1 WHEN 'medium' THEN 2 WHEN 'large' THEN 3 WHEN 'boost' THEN 4 ELSE 5 END").bind(purchase.tier_key).all<Outcome>();
 let outcome:Outcome;
 try{outcome=chooseMysteryBoxOutcome(rows.results??[])}catch{return{ok:false as const,reason:"invalid_probability_configuration" as const};}
 const prize=outcome.min_tonbyt===null?0:outcome.min_tonbyt+secureInt(outcome.max_tonbyt!-outcome.min_tonbyt+1);
 const id=crypto.randomUUID(),now=input.now??new Date(),stamp=now.toISOString().replace("T"," ").replace("Z","");
 const stmts:D1PreparedStatement[]=[
  db.prepare("UPDATE mystery_box_purchases SET status='opened',opened_at=? WHERE id=? AND user_id=? AND status='sealed'").bind(stamp,purchase.id,input.userId),
  db.prepare("INSERT INTO mystery_box_openings(id,user_id,tier_key,price_byt_points,outcome_key,probability_percent,prize_tonbyt,boost_percentage,boost_duration_hours,idempotency_key,created_at,purchase_id) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE changes()=1").bind(id,input.userId,purchase.tier_key,purchase.price_byt_points,outcome.outcome_key,outcome.probability_percent,prize,outcome.boost_percentage,outcome.boost_duration_hours,"mysterybox-opening:"+purchase.id,stamp,purchase.id)
 ];
 if(prize>0){
  stmts.push(db.prepare("INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) SELECT ?,'TONBYT',?,'mystery_box_prize',?,?,? WHERE EXISTS(SELECT 1 FROM mystery_box_openings WHERE id=?)").bind(input.userId,prize,id,"mystery_box_prize:"+id,JSON.stringify({tier:purchase.tier_key,outcome:outcome.outcome_key,probability:outcome.probability_percent}),id));
  stmts.push(db.prepare("INSERT INTO wallet_balances(user_id,currency,balance) SELECT ?,'TONBYT',? WHERE changes()=1 ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP").bind(input.userId,prize));
 }
 if(outcome.boost_percentage!==null){
  const type=outcome.boost_percentage===10?"standard":outcome.boost_percentage===20?"strong":"special_event";
  stmts.push(db.prepare("INSERT OR IGNORE INTO core_boosts(user_id,boost_type,percentage,starts_at,expires_at,source_reference,idempotency_key) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mystery_box_openings WHERE id=?)").bind(input.userId,type,outcome.boost_percentage,stamp,new Date(now.getTime()+outcome.boost_duration_hours!*3600000).toISOString().replace("T"," ").replace("Z",""),id,"mystery_box_boost:"+id,id));
 }
 try{const results=await db.batch(stmts);if((results[0]?.meta.changes??0)!==1){const replay=await db.prepare("SELECT * FROM mystery_box_openings WHERE purchase_id=?").bind(purchase.id).first<any>();if(replay)return{ok:true as const,replayed:true,opening:replay};return{ok:false as const,reason:"purchase_already_opened" as const};}}
 catch(error){const replay=await db.prepare("SELECT * FROM mystery_box_openings WHERE purchase_id=?").bind(purchase.id).first<any>();if(replay)return{ok:true as const,replayed:true,opening:replay};throw error;}
 const opening=await db.prepare("SELECT * FROM mystery_box_openings WHERE id=?").bind(id).first<any>();
 return opening?{ok:true as const,replayed:false,opening}:{ok:false as const,reason:"opening_failed" as const};
}

export async function configureMysteryBoxes(db:D1Database,input:{adminId:string;legalReviewed:boolean;perUserDailyLimit:number|null;globalDailyLimit:number|null;tiers:Array<{tierKey:MysteryBoxTierKey;enabled:boolean;price:number;outcomes:Array<{outcomeKey:MysteryBoxOutcomeKey;probability:number;minTonbyt:number|null;maxTonbyt:number|null;boostPercentage:number|null;boostDurationHours:number|null}>}>}){
 const keys:MysteryBoxTierKey[]=["basic","plus","premium","elite"],outs:MysteryBoxOutcomeKey[]=["small","medium","large","boost","jackpot"];
 if(input.tiers.length!==4||new Set(input.tiers.map(t=>t.tierKey)).size!==4||keys.some(k=>!input.tiers.some(t=>t.tierKey===k))||(!input.legalReviewed&&input.tiers.some(t=>t.enabled))||![input.perUserDailyLimit,input.globalDailyLimit].every(v=>v===null||(Number.isSafeInteger(v)&&v>0)))return false;
 const stmts:D1PreparedStatement[]=[];
 for(const t of input.tiers){if(!Number.isSafeInteger(t.price)||t.price<=0||t.outcomes.length!==5||new Set(t.outcomes.map(o=>o.outcomeKey)).size!==5||outs.some(k=>!t.outcomes.some(o=>o.outcomeKey===k))||t.outcomes.reduce((s,o)=>s+o.probability,0)!==100)return false;
 for(const o of t.outcomes){if(!Number.isSafeInteger(o.probability)||o.probability<0||o.probability>100)return false;if(o.outcomeKey==="boost"){if(![10,20,30].includes(o.boostPercentage??0)||!Number.isSafeInteger(o.boostDurationHours)||o.boostDurationHours!<=0||o.minTonbyt!==null||o.maxTonbyt!==null)return false;}else if(!Number.isSafeInteger(o.minTonbyt)||!Number.isSafeInteger(o.maxTonbyt)||o.minTonbyt!<=0||o.maxTonbyt!<o.minTonbyt!||o.boostPercentage!==null||o.boostDurationHours!==null)return false;}}
 stmts.push(db.prepare("UPDATE mystery_box_settings SET legal_reviewed=?,per_user_daily_limit=?,global_daily_limit=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id='default'").bind(input.legalReviewed?1:0,input.perUserDailyLimit,input.globalDailyLimit,input.adminId));
 for(const t of input.tiers){stmts.push(db.prepare("UPDATE mystery_box_tiers SET enabled=?,price_byt_points=?,updated_at=CURRENT_TIMESTAMP WHERE tier_key=?").bind(t.enabled?1:0,t.price,t.tierKey));for(const o of t.outcomes)stmts.push(db.prepare("UPDATE mystery_box_outcomes SET probability_percent=?,min_tonbyt=?,max_tonbyt=?,boost_percentage=?,boost_duration_hours=?,updated_at=CURRENT_TIMESTAMP WHERE tier_key=? AND outcome_key=?").bind(o.probability,o.minTonbyt,o.maxTonbyt,o.boostPercentage,o.boostDurationHours,t.tierKey,o.outcomeKey));}
 stmts.push(db.prepare("INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES(?,'mystery_boxes.configure','mystery_box_settings','default')").bind(input.adminId));await db.batch(stmts);return true;
}
