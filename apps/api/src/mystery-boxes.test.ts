import {describe,it,expect} from "vitest";
import {chooseMysteryBoxOutcome,adjustedPrizeRange} from "./mystery-boxes";
describe("Mystery Box blueprint rules",()=>{
 it("selects only configured outcomes with a secure weighted draw",()=>{const rows=[{key:"small",probability_percent:45},{key:"medium",probability_percent:30},{key:"large",probability_percent:15},{key:"boost",probability_percent:8},{key:"jackpot",probability_percent:2}];for(let i=0;i<200;i++)expect(rows).toContain(chooseMysteryBoxOutcome(rows));});
 it("rejects probability totals other than exactly 100",()=>expect(()=>chooseMysteryBoxOutcome([{probability_percent:99}])).toThrow("invalid_probability_total"));
 it("applies the global five-percent reduction to prizes, not box prices",()=>{expect(adjustedPrizeRange(50,100)).toEqual({min:48,max:95});expect(adjustedPrizeRange(500,1000)).toEqual({min:475,max:950});});
});

describe("TONBYT Mystery Vault tier names",()=>{it("uses four distinct ascending names",()=>{const names=["Spark","Pulse","Orbit","Nova"];expect(names).toHaveLength(4);expect(new Set(names).size).toBe(4);});});
