import { describe, expect, it } from "vitest";
import { createInitialRewardPolicyVersion, getInitialRewardAmount } from "./rewards";

function policyDb(policyAmount:number|null=null) {
 const writes:Array<{sql:string;values:unknown[]}>=[];
 return {
  writes,
  prepare(sql:string) {
   let values:unknown[]=[];
   return {
    bind(...args:unknown[]){values=args;return this;},
    async first(){return sql.includes("reward_policy_versions")&&policyAmount!==null?{amount:policyAmount}:null;},
    async run(){writes.push({sql,values});return {meta:{changes:1}};},
   };
  },
 } as unknown as D1Database & {writes:Array<{sql:string;values:unknown[]}>};
}

describe("Phase 3 effective-dated initial reward policies",()=>{
 it("keeps blueprint reward values as the fallback when no policy version is active",async()=>{
  const db=policyDb();
  await expect(getInitialRewardAmount(db,"onboarding_completed","TONBYT",new Date("2026-12-05T00:00:00Z"))).resolves.toBe(48);
  await expect(getInitialRewardAmount(db,"identity_discovery_completed","TONBYT",new Date("2026-12-05T00:00:00Z"))).resolves.toBe(238);
  await expect(getInitialRewardAmount(db,"identity_discovery_completed","BYT_POINTS",new Date("2026-12-05T00:00:00Z"))).resolves.toBe(24);
 });

 it("uses an active policy version without applying the global adjustment twice",async()=>{
  const db=policyDb(50);
  await expect(getInitialRewardAmount(db,"onboarding_completed","TONBYT",new Date("2026-12-05T00:00:00Z"))).resolves.toBe(50);
 });

 it("rejects invalid amounts and invalid effective date windows",async()=>{
  const db=policyDb();
  const base={rewardType:"onboarding_completed" as const,currency:"TONBYT" as const,effectiveFrom:"2026-12-05T00:00:00Z",effectiveUntil:null,adminId:"owner"};
  await expect(createInitialRewardPolicyVersion(db,{...base,amount:0})).resolves.toBe(false);
  await expect(createInitialRewardPolicyVersion(db,{...base,amount:1.5})).resolves.toBe(false);
  await expect(createInitialRewardPolicyVersion(db,{...base,amount:10,effectiveUntil:"2026-12-04T00:00:00Z"})).resolves.toBe(false);
  expect(db.writes).toHaveLength(0);
 });

 it("stores a valid immutable version with its effective window and creator",async()=>{
  const db=policyDb();
  await expect(createInitialRewardPolicyVersion(db,{
   rewardType:"identity_discovery_completed",currency:"BYT_POINTS",amount:30,
   effectiveFrom:"2027-01-01T00:00:00Z",effectiveUntil:"2027-02-01T00:00:00Z",adminId:"owner-1",
  })).resolves.toBe(true);
  expect(db.writes).toHaveLength(1);
  expect(db.writes[0].sql).toContain("INSERT INTO reward_policy_versions");
  expect(db.writes[0].values.slice(1)).toEqual([
   "identity_discovery_completed","BYT_POINTS",30,"2027-01-01T00:00:00.000Z","2027-02-01T00:00:00.000Z","owner-1",
  ]);
 });
});
