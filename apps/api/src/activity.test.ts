import { describe, expect, it } from "vitest";
import { recordActivityEvent } from "./activity";

function fakeDb() {
  const batches: string[][]=[];
  const singles: string[]=[];
  const db={
    prepare(sql:string) { return {sql,bind(){return this;},async run(){singles.push(sql);return {meta:{changes:1}};}}; },
    async batch(statements:Array<{sql:string}>) { batches.push(statements.map(s=>s.sql)); return [{meta:{changes:1}},{meta:{changes:1}}]; }
  };
  return {db:db as unknown as D1Database,batches,singles};
}

describe("Core progression event integration",()=>{
  it("increments verified check-in progress in the same idempotent batch",async()=>{
    const f=fakeDb();
    await recordActivityEvent(f.db,{userId:"u1",eventType:"checkin_completed",sourceType:"checkin",sourceReference:"checkin-1",idempotencyKey:"checkin:u1:1"});
    expect(f.batches).toHaveLength(1);
    expect(f.batches[0][0]).toContain("INSERT OR IGNORE INTO activity_events");
    expect(f.batches[0][1]).toContain("checkin_count");
  });
  it("does not count unqualified tasks toward Core levels",async()=>{
    const f=fakeDb();
    await recordActivityEvent(f.db,{userId:"u1",eventType:"task_completed",sourceType:"optional_task",idempotencyKey:"task:u1:1"});
    expect(f.batches).toHaveLength(0);
    expect(f.singles).toHaveLength(1);
  });
  it("counts only verified direct referrals",async()=>{
    const f=fakeDb();
    await recordActivityEvent(f.db,{userId:"u1",eventType:"referral_qualified",sourceType:"verified_direct_referral",idempotencyKey:"referral:u1:1"});
    expect(f.batches[0][1]).toContain("verified_direct_referral_count");
  });
});

  it("records tracked invitation clicks without counting them as qualified referrals",async()=>{
    const f=fakeDb();
    await recordActivityEvent(f.db,{userId:"u1",eventType:"referral_invitation_clicked",sourceType:"tracked_referral_share",idempotencyKey:"referral-click:u1:1"});
    expect(f.batches).toHaveLength(0);
    expect(f.singles[0]).toContain("INSERT OR IGNORE INTO activity_events");
  });
