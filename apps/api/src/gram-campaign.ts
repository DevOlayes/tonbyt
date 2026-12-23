const NANO = 1_000_000_000;
const PARTIAL_REFERRAL = 25_000_000;
const FULL_REFERRAL = 50_000_000;
const GROWTH_SPRINT = 150_000_000;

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
type RequirementState = {
  identity: boolean;
  channel: boolean;
  wallet: boolean;
  referrals: boolean;
  checkins: number;
};

async function getRequirementState(db: GramDb, userId: string): Promise<RequirementState> {
  const [identity, channel, wallet, friends, checkins] = await Promise.all([
    db.prepare("SELECT id FROM identity_results WHERE user_id=? AND combined_title IS NOT NULL LIMIT 1").bind(userId).first<{id:string}>(),
    db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='join_official_channel' LIMIT 1").bind(userId).first<{id:string}>(),
    db.prepare("SELECT l.id FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=? AND t.task_key='connect_ton_wallet' LIMIT 1").bind(userId).first<{id:string}>(),
    db.prepare("SELECT COUNT(*) AS total FROM referral_attributions WHERE referrer_user_id=? AND qualified_at IS NOT NULL").bind(userId).first<{total:number}>(),
    db.prepare("SELECT COUNT(DISTINCT checkin_date) AS total FROM daily_checkins WHERE user_id=? AND date(checkin_date)>=date('now','-6 days') AND date(checkin_date)<=date('now')").bind(userId).first<{total:number}>(),
  ]);
  return {
    identity: !!identity,
    channel: !!channel,
    wallet: !!wallet,
    referrals: Number(friends?.total ?? 0) >= 3,
    checkins: Math.min(3, Number(checkins?.total ?? 0)),
  };
}

async function creditGram(
  db: GramDb,
  userId: string,
  campaignKey: "referral" | "milestones" | "growth_sprint",
  rewardType: "referral" | "referral_milestone" | "growth_sprint",
  sourceReference: string,
  idempotencyKey: string,
  requestedNano: number,
  metadata: Record<string, unknown>,
  sourceTotalCapNano?: number,
) {
  if (!Number.isSafeInteger(requestedNano) || requestedNano <= 0) return 0;
  const prior = await db.prepare("SELECT id FROM gram_reward_ledger WHERE idempotency_key=?").bind(idempotencyKey).first<{id:string}>();
  if (prior) return 0;
  const pool = await db.prepare(
    "SELECT allocated_nano-COALESCE((SELECT SUM(amount_nano) FROM gram_reward_ledger WHERE campaign_key=?),0) AS remaining FROM gram_campaign_pools WHERE campaign_key=? AND status IN ('preview','active')"
  ).bind(campaignKey,campaignKey).first<{remaining:number}>();
  const amount = Math.min(requestedNano, Math.max(0, Number(pool?.remaining ?? 0)));
  if (!amount) return 0;
  const results = await db.batch([
    db.prepare(
      "INSERT INTO gram_reward_ledger(user_id,campaign_key,reward_type,amount_nano,source_reference,idempotency_key,metadata) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM gram_reward_ledger WHERE idempotency_key=?) AND EXISTS(SELECT 1 FROM gram_campaign_pools p WHERE p.campaign_key=? AND p.status IN ('preview','active') AND p.allocated_nano-COALESCE((SELECT SUM(l.amount_nano) FROM gram_reward_ledger l WHERE l.campaign_key=p.campaign_key),0)>=?) AND (? IS NULL OR COALESCE((SELECT SUM(l.amount_nano) FROM gram_reward_ledger l WHERE l.campaign_key=? AND l.reward_type=? AND l.source_reference=?),0)+?<=?)"
    ).bind(userId,campaignKey,rewardType,amount,sourceReference,idempotencyKey,JSON.stringify(metadata),idempotencyKey,campaignKey,amount,sourceTotalCapNano??null,campaignKey,rewardType,sourceReference,amount,sourceTotalCapNano??0),
    db.prepare(
      "INSERT INTO gram_user_balances(user_id,balance_nano) SELECT ?,? WHERE changes()=1 ON CONFLICT(user_id) DO UPDATE SET balance_nano=gram_user_balances.balance_nano+excluded.balance_nano,updated_at=CURRENT_TIMESTAMP"
    ).bind(userId,amount),
    db.prepare(
      "UPDATE gram_campaign_pools SET status='exhausted',updated_at=CURRENT_TIMESTAMP WHERE campaign_key=? AND allocated_nano<=COALESCE((SELECT SUM(amount_nano) FROM gram_reward_ledger WHERE campaign_key=?),0)"
    ).bind(campaignKey,campaignKey),
  ]);
  return (results[0]?.meta.changes ?? 0) > 0 ? amount : 0;
}

export async function getGramCampaignUserStatus(db: GramDb, userId: string) {
  const state = await getRequirementState(db,userId);
  return { requirements: { identity: state.identity, officialChannel: state.channel, tonWallet: state.wallet, threeQualifiedFriends: state.referrals }, requirementsMet: [state.identity,state.channel,state.wallet,state.referrals].filter(Boolean).length, growthCheckins: state.checkins, growthSprintCheckinsRequired: 3 };
}

/**
 * Evaluates one referred user's four Founder Whitelist requirements.
 * GRAM is credited to the direct referrer, never to the referred user.
 * A 3/4 reward is a 0.025 GRAM advance toward the 0.05 GRAM full reward.
 */
export async function evaluateGramCampaignForUser(db: GramDb, referredUserId: string) {
  const attribution = await db.prepare(
    "SELECT id,referrer_user_id,referred_user_id FROM referral_attributions WHERE referred_user_id=? AND attribution_status='attributed' LIMIT 1"
  ).bind(referredUserId).first<{id:string;referrer_user_id:string;referred_user_id:string}>();
  if (!attribution) return { evaluated: false, requirementsMet: 0, fullQualified: false, growthSprintQualified: false };

  const state = await getRequirementState(db,referredUserId);
  const met = [state.identity,state.channel,state.wallet,state.referrals].filter(Boolean).length;
  const full = met === 4;
  const growth = full && state.checkins >= 3;

  await db.prepare(
    "INSERT INTO gram_referral_qualifications(referral_id,referrer_user_id,referred_user_id,identity_discovered,official_channel_joined,ton_wallet_connected,three_qualified_friends,requirements_met,full_qualified_at,growth_checkins,growth_sprint_qualified_at,updated_at) VALUES(?,?,?,?,?,?,?,?,CASE WHEN ?=4 THEN CURRENT_TIMESTAMP ELSE NULL END,?,CASE WHEN ?=1 THEN CURRENT_TIMESTAMP ELSE NULL END,CURRENT_TIMESTAMP) ON CONFLICT(referral_id) DO UPDATE SET identity_discovered=excluded.identity_discovered,official_channel_joined=excluded.official_channel_joined,ton_wallet_connected=excluded.ton_wallet_connected,three_qualified_friends=excluded.three_qualified_friends,requirements_met=excluded.requirements_met,full_qualified_at=COALESCE(gram_referral_qualifications.full_qualified_at,excluded.full_qualified_at),growth_checkins=excluded.growth_checkins,growth_sprint_qualified_at=COALESCE(gram_referral_qualifications.growth_sprint_qualified_at,excluded.growth_sprint_qualified_at),updated_at=CURRENT_TIMESTAMP"
  ).bind(attribution.id,attribution.referrer_user_id,referredUserId,state.identity?1:0,state.channel?1:0,state.wallet?1:0,state.referrals?1:0,met,met,state.checkins,growth?1:0).run();

  const paid = await db.prepare("SELECT COALESCE(SUM(amount_nano),0) AS total FROM gram_reward_ledger WHERE campaign_key='referral' AND reward_type='referral' AND source_reference=?").bind(attribution.id).first<{total:number}>();
  const target = full ? FULL_REFERRAL : met >= 3 ? PARTIAL_REFERRAL : 0;
  const topUp = Math.max(0,target-Number(paid?.total ?? 0));
  const referralCredit = topUp ? await creditGram(
    db,attribution.referrer_user_id,"referral","referral",attribution.id,
    "gram-referral:"+attribution.id+":"+(full?"full":"partial"),topUp,
    { referredUserId, requirementsMet: met, required: 4, totalReward: full ? 0.05 : 0.025 },
    target,
  ) : 0;

  const fullCount = await db.prepare(
    "SELECT COUNT(*) AS total FROM gram_referral_qualifications WHERE referrer_user_id=? AND full_qualified_at IS NOT NULL"
  ).bind(attribution.referrer_user_id).first<{total:number}>();
  const qualifiedReferrals = Number(fullCount?.total ?? 0);
  const awardedMilestones: number[] = [];
  for (const milestone of GRAM_MILESTONES) {
    if (!milestone.reward || qualifiedReferrals < milestone.count) continue;
    const amount = await creditGram(
      db,attribution.referrer_user_id,"milestones","referral_milestone",
      String(milestone.count),"gram-milestone:"+attribution.referrer_user_id+":"+milestone.count,
      Math.round(milestone.reward*NANO),
      { qualifiedReferrals: milestone.count, campaign: "gram_referral" },
    );
    if (amount) awardedMilestones.push(milestone.count);
  }

  let growthCredit = 0;
  if (growth) {
    growthCredit = await creditGram(
      db,attribution.referrer_user_id,"growth_sprint","growth_sprint",
      attribution.id,"gram-growth-sprint:"+attribution.id,GROWTH_SPRINT,
      { referredUserId, requirementsMet: 4, checkins: 3, windowDays: 7 },
    );
  }
  return {
    evaluated: true,
    requirementsMet: met,
    requirements: { identity: state.identity, officialChannel: state.channel, tonWallet: state.wallet, threeQualifiedFriends: state.referrals },
    fullQualified: full,
    qualifiedReferrals,
    growthCheckins: state.checkins,
    growthSprintQualified: growth,
    referralCreditNano: referralCredit,
    growthCreditNano: growthCredit,
    awardedMilestones,
  };
}
