export type RewardCurrency = "TONBYT" | "BYT_POINTS";

type ReconciliationRow = {
  user_id: string;
  currency: RewardCurrency;
  balance: number;
  expected_balance: number;
  difference: number;
};

export async function getRewardReconciliation(db: D1Database) {
  const rows = await db.prepare(`
    WITH movements AS (
      SELECT user_id,currency,amount AS delta FROM reward_ledger
      UNION ALL
      SELECT user_id,currency,amount AS delta FROM task_reward_ledger
      UNION ALL
      SELECT user_id,'BYT_POINTS' AS currency,-byt_points_cost AS delta FROM core_auto_claims
      UNION ALL
      SELECT user_id,'BYT_POINTS' AS currency,-price_byt_points AS delta FROM mystery_box_openings
    ),
    expected AS (
      SELECT user_id,currency,SUM(delta) AS expected_balance
      FROM movements GROUP BY user_id,currency
    ),
    keys AS (
      SELECT user_id,currency FROM wallet_balances
      UNION
      SELECT user_id,currency FROM expected
    )
    SELECT k.user_id,k.currency,
      COALESCE(b.balance,0) AS balance,
      COALESCE(e.expected_balance,0) AS expected_balance,
      COALESCE(b.balance,0)-COALESCE(e.expected_balance,0) AS difference
    FROM keys k
    LEFT JOIN wallet_balances b ON b.user_id=k.user_id AND b.currency=k.currency
    LEFT JOIN expected e ON e.user_id=k.user_id AND e.currency=k.currency
    ORDER BY ABS(COALESCE(b.balance,0)-COALESCE(e.expected_balance,0)) DESC,k.user_id,k.currency
  `).all<ReconciliationRow>();
  const details = rows.results ?? [];
  const byCurrency = (["TONBYT","BYT_POINTS"] as const).map(currency => {
    const matching = details.filter(row => row.currency === currency);
    return {
      currency,
      usersChecked: matching.length,
      mismatchedUsers: matching.filter(row => row.difference !== 0).length,
      totalBalance: matching.reduce((sum,row) => sum + row.balance,0),
      totalExpected: matching.reduce((sum,row) => sum + row.expected_balance,0),
      totalDifference: matching.reduce((sum,row) => sum + row.difference,0),
    };
  });
  return {
    status: details.some(row => row.difference !== 0) ? "mismatch" as const : "balanced" as const,
    checkedAt: new Date().toISOString(),
    usersChecked: new Set(details.map(row => row.user_id)).size,
    mismatchedEntries: details.filter(row => row.difference !== 0).length,
    byCurrency,
    mismatches: details.filter(row => row.difference !== 0).slice(0,100),
  };
}

export async function getMonthlyRewardBudgetStatus(db: D1Database, now = new Date()) {
  const periodStart = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)).toISOString().slice(0,10);
  const periodEnd = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,1)).toISOString().slice(0,10);
  const [issued,limits] = await Promise.all([
    db.prepare(`
      SELECT currency,SUM(amount) AS amount,COUNT(*) AS entries
      FROM (
        SELECT currency,amount,created_at FROM reward_ledger
        UNION ALL
        SELECT currency,amount,created_at FROM task_reward_ledger
      )
      WHERE date(created_at)>=date(?) AND date(created_at)<date(?)
      GROUP BY currency
    `).bind(periodStart,periodEnd).all<{currency:RewardCurrency;amount:number;entries:number}>(),
    db.prepare("SELECT currency,monthly_limit,updated_at FROM reward_budget_limits ORDER BY currency")
      .all<{currency:RewardCurrency;monthly_limit:number|null;updated_at:string}>(),
  ]);
  const issuedByCurrency = new Map((issued.results??[]).map(row => [row.currency,row]));
  const limitByCurrency = new Map((limits.results??[]).map(row => [row.currency,row]));
  return {
    period: { start: periodStart, endExclusive: periodEnd },
    budgets: (["TONBYT","BYT_POINTS"] as const).map(currency => {
      const total = issuedByCurrency.get(currency)?.amount ?? 0;
      const limit = limitByCurrency.get(currency)?.monthly_limit ?? null;
      return {
        currency,
        issued: total,
        entries: issuedByCurrency.get(currency)?.entries ?? 0,
        monthlyLimit: limit,
        remaining: limit === null ? null : Math.max(0,limit-total),
        utilization: limit === null ? null : total/limit,
        status: limit === null ? "unconfigured" as const : total >= limit ? "limit_reached" as const : "within_budget" as const,
      };
    }),
  };
}

export async function setMonthlyRewardBudget(
  db: D1Database,
  currency: RewardCurrency,
  monthlyLimit: number | null,
  adminId: string,
) {
  if (monthlyLimit !== null && (!Number.isSafeInteger(monthlyLimit) || monthlyLimit <= 0)) return false;
  await db.prepare(`
    INSERT INTO reward_budget_limits(currency,monthly_limit,updated_by,updated_at)
    VALUES(?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(currency) DO UPDATE SET
      monthly_limit=excluded.monthly_limit,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP
  `).bind(currency,monthlyLimit,adminId).run();
  return true;
}
