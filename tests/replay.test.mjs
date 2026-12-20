import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {replay,exposure,lossLimit} from "../static/js/replay.js";
import {archive} from "../static/js/replay-data.js";

const pack=JSON.parse(readFileSync(new URL("../mobile/src/pack.json",import.meta.url)));
const prices=pack.history.Kannuj_Potato.map(([date,price])=>({date,price}));
const report=replay("Potato",prices,"2026-12-20");

test("distinct historical weeks end before the query window",()=>{
  assert.equal(report.matches.length,9);
  for(const [i,r] of report.matches.entries()){
    assert.ok(r.day+7<Date.parse(prices.at(-7).date)/86400000);
    assert.ok(report.matches.slice(i+1).every(x=>Math.abs(r.day-x.day)>7));
    assert.ok(r.distance<=75);
  }
  assert.ok(Object.values(archive.cases).flat().every(r=>r[0]+7<Date.parse("2026-10-06")/86400000));
});
test("Kannauj example and the proportion withheld",()=>{
  assert.deepEqual(exposure(report,50,50),{held:25,changes:[-1142,-838,-447]});
  assert.deepEqual(exposure(report,50,0).changes,[0,0,0]);
  assert.equal(exposure(report,50,120),null);
});
test("loss limit respects every case and rounds down to whole quintals",()=>{
  for(const limit of [0,100,500,1000,2000,10000]){
    const {max,over}=lossLimit(report,50,limit,25,false);
    const fits=q=>report.matches.every(r=>q*report.price*(r.start-r.end)<=limit*r.start);
    assert.ok(fits(max));
    assert.equal(over,!fits(25));
    if(max<50)assert.equal(fits(max+1),false);
  }
  assert.equal(lossLimit(report,50,-1,25,true),null);
  const up={price:100,matches:Array(9).fill({start:5,end:6,change:.2})};
  assert.equal(lossLimit(up,12.5,0,5,true).max,12);
});
test("no range for stale, missing, reordered, unprecedented or unsupported prices",()=>{
  for(const rows of [[],prices.slice(-6),prices.slice().reverse(),prices.slice(0,-1).concat({date:"2026-12-19",price:99999})]){
    assert.equal(replay("Potato",rows,"2026-12-20"),null);
  }
  assert.equal(replay("Potato",prices,"2027-01-01"),null);
  assert.equal(replay("Other",prices,"2026-12-20"),null);
});
