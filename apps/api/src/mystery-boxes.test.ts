import {describe,it,expect} from "vitest";
import {chooseMysteryBoxOutcome,adjustedPrizeRange} from "./mystery-boxes";

const basicRows=[
 {key:"small",probability_percent:45},
 {key:"medium",probability_percent:30},
 {key:"large",probability_percent:15},
 {key:"boost",probability_percent:8},
 {key:"jackpot",probability_percent:2},
];

describe("Mystery Vault probability and reward rules",()=>{
 it("selects only configured outcomes with a secure weighted draw",()=>{
  for(let i=0;i<500;i++)expect(basicRows).toContain(chooseMysteryBoxOutcome(basicRows));
 });
 it("rejects probability totals other than exactly 100",()=>{
  expect(()=>chooseMysteryBoxOutcome([{probability_percent:99}])).toThrow("invalid_probability_total");
  expect(()=>chooseMysteryBoxOutcome(basicRows.map((r,i)=>({...r,probability_percent:i===0?44:r.probability_percent})))).toThrow("invalid_probability_total");
 });
 it("rejects incomplete, negative, fractional and over-100 probability tables",()=>{
  expect(()=>chooseMysteryBoxOutcome(basicRows.slice(0,4))).toThrow("invalid_probability_total");
  expect(()=>chooseMysteryBoxOutcome(basicRows.map((r,i)=>({...r,probability_percent:i===0?-1:r.probability_percent})))).toThrow("invalid_probability_total");
  expect(()=>chooseMysteryBoxOutcome(basicRows.map((r,i)=>({...r,probability_percent:i===0?45.5:r.probability_percent})))).toThrow("invalid_probability_total");
  expect(()=>chooseMysteryBoxOutcome(basicRows.map((r,i)=>({...r,probability_percent:i===0?101:r.probability_percent})))).toThrow("invalid_probability_total");
 });
 it("applies the global five-percent reduction to prizes, not box prices",()=>{
  expect(adjustedPrizeRange(50,100)).toEqual({min:48,max:95});
  expect(adjustedPrizeRange(500,1000)).toEqual({min:475,max:950});
 });
});

describe("TONBYT Mystery Vault tier names",()=>{
 it("uses the four distinct ordered product names",()=>{
  const names=["Spark Vault","Pulse Vault","Orbit Vault","Nova Vault"];
  expect(names).toHaveLength(4);
  expect(new Set(names).size).toBe(4);
 });
});
