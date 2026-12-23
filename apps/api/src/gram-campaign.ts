const NANO = 1_000_000_000;
const PARTIAL_REFERRAL = 25_000_000;
const FULL_REFERRAL = 50_000_000;
const REFERRAL_UNLOCK_REQUIRED = 5;

const GRAM_MILESTONES = [
  { count: 3, reward: 0 },
  { count: 10, reward: 15 },
  { count: 25, reward: 20 },
  { count: 50, reward: 35 },
  { count: 100, reward: 70 },
  { count: 250, reward: 160 },
  { count: 500, reward: 200 },
  { count: 1000, reward: 400 },
] as const;

type GramDb = D1Database;
type RequirementState = { identity: boolean; channel: boolean; wallet: boolean; referrals: boolean };

async function getRequirementState(db: GramDb, userId: string): Promise<RequirementState> {
  const [identity, channel, wallet, friends] = await Promise.all([
    db.prepare("SELECT id FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL LIMIT 1").bind(userId).first<{id:string}>(),
    db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='join_official_channel' LIMIT 1").bind(userId).first<{id:string}>(),
    db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='connect_ton_wallet' LIMIT 1").bind(userId).first<{id:string}>(),
    db.prepare("SELECT COUNT(*) AS total FROM referral_attributions WHERE referrer_user_id=? AND qualified_at IS NOT NULL").bind(userId).first<{total:number}>(),
  ]);
  return { identity:!!identity, channel:!!channel, wallet:!!wallet, referrals:Number(friends?.total??0)>=3 };
}

async function getFullyQualifiedReferralCount(db: GramDb, userId: string) {
  const row=await db.prepare("SELECT COUNT(*) AS total FROM gram_referral_qualifications WHERE referrer_user_id=? AND full_qualified_at IS NOT NULL").bind(userId).first<{total:number}>();
  return Number(row?.total??0);
}

async function campaignPoolAccess(db: GramDb, userId: string, campaignKey: "referral"|"milestones") {
  return db.prepare(
    "SELECT p.status FROM gram_campaign_pools p JOIN users u ON u.id=? LEFT JOIN gram_preview_access a ON a.telegram_id=u.telegram_id AND a.enabled=1 WHERE p.campaign_key=? AND (p.status='active' OR (p.status='preview' AND a.telegram_id IS NOT NULL))"
  ).bind(userId,campaignKey).first<{status:string}>();
}

async function creditGram(
  db: GramDb,
  userId: string,
  campaignKey: "referral" | "milestones",
  rewardType: "referral" | "referral_milestone",
  sourceReference: string,
  idempotencyKey: string,
  requestedNano: number,
  metadata: Record<string, unknown>,
  sourceTotalCapNano?: number,
) {
  if (!Number.isSafeInteger(requestedNano) || requestedNano <= 0) return 0;
  const prior=await db.prepare("SELECT id FROM gram_reward_ledger WHERE idempotency_key=?").bind(idempotencyKey).first<{id:string}>();
  if(prior)return 0;
  // Preview pools can only pay the explicitly allowlisted developer. Active pools
  // are public; paused, exhausted, and unknown pools never issue rewards.
  const pool=await db.prepare(
    "SELECT p.allocated_nano-COALESCE((SELECT SUM(amount_nano) FROM gram_reward_ledger WHERE campaign_key=?),0) AS remaining FROM gram_campaign_pools p JOIN users u ON u.id=? LEFT JOIN gram_preview_access a ON a.telegram_id=u.telegram_id AND a.enabled=1 WHERE p.campaign_key=? AND (p.status='active' OR (p.status='preview' AND a.telegram_id IS NOT NULL))"
  ).bind(campaignKey,userId,campaignKey).first<{remaining:number}>();
  const amount=Math.min(requestedNano,Math.max(0,Number(pool?.remaining??0)));
  if(!amount)return 0;
  const results=await db.batch([
    db.prepare(
      "INSERT INTO gram_reward_ledger(user_id,campaign_key,reward_type,amount_nano,source_reference,idempotency_key,metadata) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM gram_reward_ledger WHERE idempotency_key=?) AND EXISTS(SELECT 1 FROM gram_campaign_pools p JOIN users u ON u.id=? LEFT JOIN gram_preview_access a ON a.telegram_id=u.telegram_id AND a.enabled=1 WHERE p.campaign_key=? AND (p.status='active' OR (p.status='preview' AND a.telegram_id IS NOT NULL)) AND p.allocated_nano-COALESCE((SELECT SUM(l.amount_nano) FROM gram_reward_ledger l WHERE l.campaign_key=p.campaign_key),0)>=?) AND (? IS NULL OR COALESCE((SELECT SUM(l.amount_nano) FROM gram_reward_ledger l WHERE l.campaign_key=? AND l.reward_type=? AND l.source_reference=?),0)+?<=?)"
    ).bind(userId,campaignKey,rewardType,amount,sourceReference,idempotencyKey,JSON.stringify(metadata),idempotencyKey,userId,campaignKey,amount,sourceTotalCapNano??null,campaignKey,rewardType,sourceReference,amount,sourceTotalCapNano??0),
    db.prepare("INSERT INTO gram_user_balances(user_id,balance_nano) SELECT ?,? WHERE changes()=1 ON CONFLICT(user_id) DO UPDATE SET balance_nano=gram_user_balances.balance_nano+excluded.balance_nano,updated_at=CURRENT_TIMESTAMP").bind(userId,amount),
    db.prepare("UPDATE gram_campaign_pools SET status='exhausted',updated_at=CURRENT_TIMESTAMP WHERE campaign_key=? AND allocated_nano<=COALESCE((SELECT SUM(amount_nano) FROM gram_reward_ledger WHERE campaign_key=?),0)").bind(campaignKey,campaignKey),
  ]);
  return (results[0]?.meta.changes??0)>0?amount:0;
}

export async function getGramCampaignUserStatus(db: GramDb, userId: string) {
  const [state,qualifiedReferrals,enrollment]=await Promise.all([
    getRequirementState(db,userId),
    getFullyQualifiedReferralCount(db,userId),
    db.prepare("SELECT joined_at,baseline_qualified_referrals FROM gram_referral_campaign_enrollments WHERE user_id=?").bind(userId).first<{joined_at:string;baseline_qualified_referrals:number}>(),
  ]);
  return {
    requirements:{identity:state.identity,officialChannel:state.channel,tonWallet:state.wallet,threeQualifiedFriends:state.referrals},
    requirementsMet:[state.identity,state.channel,state.wallet,state.referrals].filter(Boolean).length,
    referralCampaign:{required:REFERRAL_UNLOCK_REQUIRED,qualifiedReferrals,unlocked:qualifiedReferrals>=REFERRAL_UNLOCK_REQUIRED,joinedAt:enrollment?.joined_at??null,qualifiedAtJoin:enrollment?.baseline_qualified_referrals??null},
  };
}

/** Join the standard referral campaign after five fully qualified direct referrals. */
export async function joinGramReferralCampaign(db: GramDb, userId: string) {
  const access=await campaignPoolAccess(db,userId,"referral");
  if(!access)return {ok:false as const,reason:"campaign_unavailable" as const};
  const existing=await db.prepare("SELECT joined_at,baseline_qualified_referrals FROM gram_referral_campaign_enrollments WHERE user_id=?").bind(userId).first<{joined_at:string;baseline_qualified_referrals:number}>();
  if(existing)return {ok:true as const,alreadyJoined:true,joinedAt:existing.joined_at,qualifiedAtJoin:existing.baseline_qualified_referrals,qualifiedReferrals:await getFullyQualifiedReferralCount(db,userId)};
  const qualifiedReferrals=await getFullyQualifiedReferralCount(db,userId);
  if(qualifiedReferrals<REFERRAL_UNLOCK_REQUIRED)return {ok:false as const,reason:"five_qualified_referrals_required" as const,qualifiedReferrals,required:REFERRAL_UNLOCK_REQUIRED};
  const inserted=await db.prepare("INSERT OR IGNORE INTO gram_referral_campaign_enrollments(user_id,baseline_qualified_referrals) VALUES(?,?) RETURNING joined_at,baseline_qualified_referrals").bind(userId,qualifiedReferrals).first<{joined_at:string;baseline_qualified_referrals:number}>();
  const enrollment=inserted??await db.prepare("SELECT joined_at,baseline_qualified_referrals FROM gram_referral_campaign_enrollments WHERE user_id=?").bind(userId).first<{joined_at:string;baseline_qualified_referrals:number}>();
  if(!enrollment)return {ok:false as const,reason:"campaign_join_failed" as const};
  return {ok:true as const,alreadyJoined:!inserted,joinedAt:enrollment.joined_at,qualifiedAtJoin:enrollment.baseline_qualified_referrals,qualifiedReferrals};
}

/**
 * Evaluates a referred user's four Founder Whitelist requirements.
 * The direct referrer receives GRAM. Referral rewards start only after that
 * referrer joins the campaign; pre-join qualification history is not paid again.
 * A 3/4 reward is a 0.025 GRAM advance toward the 0.05 GRAM full reward.
 */
export async function evaluateGramCampaignForUser(db: GramDb, referredUserId: string) {
  const attribution=await db.prepare(
    "SELECT id,referrer_user_id,referred_user_id FROM referral_attributions WHERE referred_user_id=? AND attribution_status='attributed' LIMIT 1"
  ).bind(referredUserId).first<{id:string;referrer_user_id:string;referred_user_id:string}>();
  if(!attribution)return {evaluated:false,requirementsMet:0,fullQualified:false};

  const state=await getRequirementState(db,referredUserId);
  const met=[state.identity,state.channel,state.wallet,state.referrals].filter(Boolean).length;
  const full=met===4;
  await db.prepare(
    "INSERT INTO gram_referral_qualifications(referral_id,referrer_user_id,referred_user_id,identity_discovered,official_channel_joined,ton_wallet_connected,three_qualified_friends,requirements_met,three_of_four_at,full_qualified_at,growth_checkins,growth_sprint_qualified_at,updated_at) VALUES(?,?,?,?,?,?,?,?,CASE WHEN ?>=3 THEN CURRENT_TIMESTAMP ELSE NULL END,CASE WHEN ?=4 THEN CURRENT_TIMESTAMP ELSE NULL END,0,NULL,CURRENT_TIMESTAMP) ON CONFLICT(referral_id) DO UPDATE SET identity_discovered=excluded.identity_discovered,official_channel_joined=excluded.official_channel_joined,ton_wallet_connected=excluded.ton_wallet_connected,three_qualified_friends=excluded.three_qualified_friends,requirements_met=excluded.requirements_met,three_of_four_at=COALESCE(gram_referral_qualifications.three_of_four_at,excluded.three_of_four_at),full_qualified_at=COALESCE(gram_referral_qualifications.full_qualified_at,excluded.full_qualified_at),updated_at=CURRENT_TIMESTAMP"
  ).bind(attribution.id,attribution.referrer_user_id,referredUserId,state.identity?1:0,state.channel?1:0,state.wallet?1:0,state.referrals?1:0,met,met,met).run();

  const enrollment=await db.prepare("SELECT joined_at FROM gram_referral_campaign_enrollments WHERE user_id=?").bind(attribution.referrer_user_id).first<{joined_at:string}>();
  let eligibleTarget=0;
  if(enrollment){
    const eligibility=await db.prepare(
      "SELECT CASE WHEN full_qualified_at IS NOT NULL AND datetime(full_qualified_at)>=datetime(?) THEN 4 WHEN three_of_four_at IS NOT NULL AND datetime(three_of_four_at)>=datetime(?) THEN 3 ELSE 0 END AS level FROM gram_referral_qualifications WHERE referral_id=?"
    ).bind(enrollment.joined_at,enrollment.joined_at,attribution.id).first<{level:number}>();
    eligibleTarget=Number(eligibility?.level??0)===4?FULL_REFERRAL:Number(eligibility?.level??0)===3?PARTIAL_REFERRAL:0;
  }

  const paid=await db.prepare("SELECT COALESCE(SUM(amount_nano),0) AS total FROM gram_reward_ledger WHERE campaign_key='referral' AND reward_type='referral' AND source_reference=?").bind(attribution.id).first<{total:number}>();
  const topUp=Math.max(0,eligibleTarget-Number(paid?.total??0));
  const referralCredit=topUp?await creditGram(
    db,attribution.referrer_user_id,"referral","referral",attribution.id,
    "gram-referral:"+attribution.id+":"+(eligibleTarget===FULL_REFERRAL?"full":"partial"),topUp,
    {referredUserId,requirementsMet:met,required:4,totalReward:eligibleTarget===FULL_REFERRAL?0.05:0.025},
    eligibleTarget,
  ):0;

  const qualifiedReferrals=await getFullyQualifiedReferralCount(db,attribution.referrer_user_id);
  const awardedMilestones:number[]=[];
  for(const milestone of GRAM_MILESTONES){
    if(!milestone.reward||qualifiedReferrals<milestone.count)continue;
    const amount=await creditGram(
      db,attribution.referrer_user_id,"milestones","referral_milestone",
      String(milestone.count),"gram-milestone:"+attribution.referrer_user_id+":"+milestone.count,
      Math.round(milestone.reward*NANO),
      {qualifiedReferrals:milestone.count,campaign:"gram_referral"},
    );
    if(amount)awardedMilestones.push(milestone.count);
  }
  return {evaluated:true,requirementsMet:met,requirements:{identity:state.identity,officialChannel:state.channel,tonWallet:state.wallet,threeQualifiedFriends:state.referrals},fullQualified:full,qualifiedReferrals,referralCreditNano:referralCredit,awardedMilestones};
}
