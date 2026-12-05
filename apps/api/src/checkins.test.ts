import { describe, expect, it } from "vitest";
import { CHECKIN_SCHEDULE, getCheckinMilestoneReward, calculateCheckinTransition, resolveCheckinRewardSettings, getCheckinScheduleStatuses } from "./checkins";

describe("TONBYT daily check-in blueprint rewards", () => {
  it("uses the published seven-day final reward schedule", () => {
    expect(CHECKIN_SCHEDULE).toEqual([
      {day:1,tonbyt:95,bytPoints:0},
      {day:2,tonbyt:119,bytPoints:0},
      {day:3,tonbyt:143,bytPoints:24},
      {day:4,tonbyt:119,bytPoints:0},
      {day:5,tonbyt:143,bytPoints:0},
      {day:6,tonbyt:166,bytPoints:0},
      {day:7,tonbyt:190,bytPoints:95},
    ]);
  });
  it("awards the Day 14 and Day 30 streak milestones", () => {
    expect(getCheckinMilestoneReward(14)).toEqual({tonbyt:285,bytPoints:143});
    expect(getCheckinMilestoneReward(30)).toEqual({tonbyt:713,bytPoints:285});
  });
  it("does not award a milestone on other streak days", () => {
    expect(getCheckinMilestoneReward(13)).toEqual({tonbyt:0,bytPoints:0});
    expect(getCheckinMilestoneReward(31)).toEqual({tonbyt:0,bytPoints:0});
  });
});

describe("TONBYT check-in streak and grace-day rules", () => {
  const state = (overrides: Partial<{current_streak:number;last_checkin_date:string|null;grace_days:number;successes_since_grace:number;version:number}> = {}) => ({
    current_streak: 6, last_checkin_date: "2026-12-04", grace_days: 0, successes_since_grace: 6, version: 1, ...overrides
  });
  it("continues a streak on the next UTC calendar day", () => {
    expect(calculateCheckinTransition(state(), "2026-12-05")).toMatchObject({streak:7,reset:false,graceEarned:true,graceDays:1});
  });
  it("uses one available grace day for exactly one missed day without counting a missed reward", () => {
    expect(calculateCheckinTransition(state({current_streak:7,grace_days:1,successes_since_grace:7}), "2026-12-06")).toMatchObject({streak:8,graceUsed:true,graceDays:0,successes:1});
  });
  it("resets after more than one consecutive missed day", () => {
    expect(calculateCheckinTransition(state({current_streak:12,grace_days:1}), "2026-12-07")).toMatchObject({streak:1,reset:true,graceUsed:false});
  });
  it("does not accumulate a second grace day while one remains unused", () => {
    expect(calculateCheckinTransition(state({current_streak:13,grace_days:1,successes_since_grace:6}), "2026-12-05")).toMatchObject({streak:14,graceEarned:false,graceDays:1});
  });
});


describe("TONBYT configurable check-in rewards", () => {
  it("uses the blueprint defaults when no admin overrides exist", () => {
    const configured = resolveCheckinRewardSettings([]);
    expect(configured.schedule).toEqual(CHECKIN_SCHEDULE);
    expect(configured.milestones[14]).toEqual({ tonbyt: 285, bytPoints: 143 });
  });

  it("applies valid zero and positive admin overrides to daily and milestone rewards", () => {
    const configured = resolveCheckinRewardSettings([
      { setting_key: "checkin_day_1_tonbyt", setting_value: "0" },
      { setting_key: "checkin_day_1_byt_points", setting_value: "50" },
      { setting_key: "checkin_milestone_14_tonbyt", setting_value: "400" },
    ]);
    expect(configured.schedule[0]).toEqual({ day: 1, tonbyt: 0, bytPoints: 50 });
    expect(configured.milestones[14]).toEqual({ tonbyt: 400, bytPoints: 143 });
  });

  it("falls back to blueprint values for malformed or out-of-range settings", () => {
    const configured = resolveCheckinRewardSettings([
      { setting_key: "checkin_day_1_tonbyt", setting_value: "-1" },
      { setting_key: "checkin_day_2_byt_points", setting_value: "1.5" },
      { setting_key: "checkin_milestone_30_tonbyt", setting_value: "1000001" },
    ]);
    expect(configured.schedule[0].tonbyt).toBe(95);
    expect(configured.schedule[1].bytPoints).toBe(0);
    expect(configured.milestones[30].tonbyt).toBe(713);
  });
});

describe("TONBYT check-in schedule presentation", () => {
  it("marks the first reward as current before the first claim", () => {
    const schedule = getCheckinScheduleStatuses(0, null);
    expect(schedule[0].status).toBe("current");
    expect(schedule.slice(1).every((day) => day.status === "upcoming")).toBe(true);
  });

  it("marks the next cycle day as current after an unclaimed streak day", () => {
    const schedule = getCheckinScheduleStatuses(7, null);
    expect(schedule.slice(0, 6).every((day) => day.status === "completed")).toBe(true);
    expect(schedule[6].status).toBe("current");
  });

  it("marks all days through the claimed schedule day as completed", () => {
    const fullWeek = getCheckinScheduleStatuses(7, 7);
    expect(fullWeek.every((day) => day.status === "completed")).toBe(true);
    const newWeek = getCheckinScheduleStatuses(8, 1);
    expect(newWeek[0].status).toBe("completed");
    expect(newWeek.slice(1).every((day) => day.status === "upcoming")).toBe(true);
  });
});
