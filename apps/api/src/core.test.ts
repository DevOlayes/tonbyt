import { describe, expect, it } from "vitest";
import { CORE_LEVELS, getCoreProgress, getActiveCoreBoost, getAutoClaimPricing } from "./core";

function mockDb(options: {
  progress?: {checkin_count:number;qualifying_task_count:number;verified_direct_referral_count:number}|null;
  boosts?: Array<{id:string;boost_type:string;percentage:number;starts_at:string;expires_at:string}>;
  settings?: Array<{setting_key:string;setting_value:string}>;
}) {
  return {
    prepare(sql:string) {
      let values:unknown[]=[];
      return {
        bind(...args:unknown[]){values=args;return this;},
        async first(){ if(sql.includes("core_user_progress"))return options.progress??null; return null; },
        async all(){ if(sql.includes("core_boosts"))return {results:options.boosts??[]}; if(sql.includes("core_settings"))return {results:options.settings??[]}; return {results:[]}; },
        async run(){return {meta:{changes:1}};}
      };
    }
  } as unknown as D1Database;
}

describe("TONBYT Core progression",()=>{
  it("uses Starter when there is no verified progress",async()=>{
    const result=await getCoreProgress(mockDb({progress:null}),"u1");
    expect(result.level).toBe("Starter");
    expect(result.ratePerCycle).toBe(380);
  });
  it("advances only when all level requirements are met",async()=>{
    const result=await getCoreProgress(mockDb({progress:{checkin_count:14,qualifying_task_count:15,verified_direct_referral_count:2}}),"u1");
    expect(result.level).toBe("Active");
    expect(result.ratePerCycle).toBe(428);
  });
  it("selects Legend / OG from the verified direct referral threshold",async()=>{
    const result=await getCoreProgress(mockDb({progress:{checkin_count:0,qualifying_task_count:0,verified_direct_referral_count:1000}}),"u1");
    expect(result.level).toBe("Legend / OG");
    expect(result.ratePerCycle).toBe(760);
  });
  it("keeps the published level rate table ordered",()=>{
    expect(CORE_LEVELS.map(level=>level.rate)).toEqual([380,428,475,546,618,760]);
  });
});

describe("TONBYT Core boosts and Auto-Claim configuration",()=>{
  it("caps combined active boosts at fifty percent",async()=>{
    const result=await getActiveCoreBoost(mockDb({boosts:[
      {id:"a",boost_type:"standard",percentage:10,starts_at:"2026-12-01 00:00:00",expires_at:"2026-12-10 00:00:00"},
      {id:"b",boost_type:"strong",percentage:20,starts_at:"2026-12-01 00:00:00",expires_at:"2026-12-10 00:00:00"},
      {id:"c",boost_type:"special_event",percentage:30,starts_at:"2026-12-01 00:00:00",expires_at:"2026-12-10 00:00:00"}
    ]}),"u1","2026-12-05 00:00:00");
    expect(result.percentage).toBe(50);
    expect(result.capped).toBe(true);
  });
  it("does not invent missing Auto-Claim prices",async()=>{
    const result=await getAutoClaimPricing(mockDb({settings:[]}));
    expect(result).toEqual([
      {durationDays:1,bytPointsCost:null},{durationDays:2,bytPointsCost:null},
      {durationDays:3,bytPointsCost:null},{durationDays:4,bytPointsCost:null}
    ]);
  });
});
