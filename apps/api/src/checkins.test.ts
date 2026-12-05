import { describe, expect, it } from "vitest";
import { CHECKIN_SCHEDULE, getCheckinMilestoneReward } from "./checkins";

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
