import { describe, expect, it, vi } from "vitest";
import { getMonthlyRewardBudgetStatus, getRewardReconciliation, setMonthlyRewardBudget } from "./reward-audit";

function dbMock(options: {
  reconciliation?: Array<{user_id:string;currency:"TONBYT"|"BYT_POINTS";balance:number;expected_balance:number;difference:number}>;
  issued?: Array<{currency:"TONBYT"|"BYT_POINTS";amount:number;entries:number}>;
  limits?: Array<{currency:"TONBYT"|"BYT_POINTS";monthly_limit:number|null;updated_at:string}>;
} = {}) {
  const calls: Array<{sql:string;values:unknown[]}> = [];
  return {
    calls,
    prepare(sql:string) {
      let values:unknown[]=[];
      return {
        bind(...args:unknown[]){values=args;return this;},
        async all(){calls.push({sql,values});if(sql.includes("WITH movements"))return {results:options.reconciliation??[]};if(sql.includes("SELECT currency,SUM(amount)"))return {results:options.issued??[]};if(sql.includes("FROM reward_budget_limits"))return {results:options.limits??[]};return {results:[]};},
        async run(){calls.push({sql,values});return {meta:{changes:1}};},
      };
    },
  } as unknown as D1Database & {calls:Array<{sql:string;values:unknown[]}>};
}

describe("Phase 3 reward reconciliation",()=>{
  it("reports balanced wallets when canonical reward credits and recorded spends match",async()=>{
    const db=dbMock({reconciliation:[
      {user_id:"u1",currency:"TONBYT",balance:500,expected_balance:500,difference:0},
      {user_id:"u1",currency:"BYT_POINTS",balance:40,expected_balance:40,difference:0},
    ]});
    const result=await getRewardReconciliation(db);
    expect(result.status).toBe("balanced");
    expect(result.usersChecked).toBe(1);
    expect(result.mismatchedEntries).toBe(0);
    expect(result.byCurrency[0].totalBalance).toBe(500);
  });

  it("identifies both missing credits and unexplained wallet amounts",async()=>{
    const db=dbMock({reconciliation:[
      {user_id:"u1",currency:"TONBYT",balance:500,expected_balance:450,difference:50},
      {user_id:"u2",currency:"BYT_POINTS",balance:0,expected_balance:10,difference:-10},
    ]});
    const result=await getRewardReconciliation(db);
    expect(result.status).toBe("mismatch");
    expect(result.mismatchedEntries).toBe(2);
    expect(result.mismatches.map(row=>row.difference)).toEqual([50,-10]);
  });

  it("aggregates current UTC-month issuance and reports unconfigured limits honestly",async()=>{
    const db=dbMock({
      issued:[{currency:"TONBYT",amount:800,entries:4}],
      limits:[{currency:"TONBYT",monthly_limit:1000,updated_at:"2026-12-01"}],
    });
    const result=await getMonthlyRewardBudgetStatus(db,new Date("2026-12-05T12:00:00Z"));
    expect(result.period).toEqual({start:"2026-12-01",endExclusive:"2027-01-01"});
    expect(result.budgets).toEqual([
      {currency:"TONBYT",issued:800,entries:4,monthlyLimit:1000,remaining:200,utilization:0.8,status:"within_budget"},
      {currency:"BYT_POINTS",issued:0,entries:0,monthlyLimit:null,remaining:null,utilization:null,status:"unconfigured"},
    ]);
  });

  it("rejects zero, negative and fractional monthly limits",async()=>{
    const db=dbMock();
    await expect(setMonthlyRewardBudget(db,"TONBYT",0,"admin")).resolves.toBe(false);
    await expect(setMonthlyRewardBudget(db,"TONBYT",-1,"admin")).resolves.toBe(false);
    await expect(setMonthlyRewardBudget(db,"TONBYT",1.5,"admin")).resolves.toBe(false);
    expect(db.calls).toHaveLength(0);
  });

  it("stores valid monthly limits and supports clearing a limit",async()=>{
    const db=dbMock();
    await expect(setMonthlyRewardBudget(db,"TONBYT",10000,"owner")).resolves.toBe(true);
    await expect(setMonthlyRewardBudget(db,"BYT_POINTS",null,"owner")).resolves.toBe(true);
    expect(db.calls).toHaveLength(2);
    expect(db.calls[0].values).toEqual(["TONBYT",10000,"owner"]);
    expect(db.calls[1].values).toEqual(["BYT_POINTS",null,"owner"]);
  });
});
