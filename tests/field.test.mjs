import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareSound, fingerprint, example, offer } from "../static/js/field.js";
import { downside } from "../static/js/risk.js";
import model from "../static/js/risk-model.js";

test("sound change responds to a new tone, tolerates gain and sample rate",()=>{
  const tone=(rate,gain)=>fingerprint(Float32Array.from({length:rate*3},(_,i)=>gain*Math.sin(200*Math.PI*i/rate)),rate);
  assert.equal(compareSound(tone(44100,.25),tone(48000,.08)).status,"similar");
  assert.equal(compareSound(example(false),example(true)).status,"changed");
  assert.equal(compareSound(example(false),example(false)).score,0);
});
test("poor signals do not create a reference",()=>{
  let seed=2026;
  const noise=Float32Array.from({length:32000},()=>((seed=seed*16807%2147483647)/2147483647-.5)*.2);
  for(const samples of [noise,new Float32Array(24000),new Float32Array(24000).fill(1),new Float32Array(1200),
    Float32Array.from({length:24000},(_,i)=>.2*Math.sin(i*(Math.floor(i/1024)%5+1)*.12345))]){
    assert.equal(fingerprint(samples,8000),null);
  }
});
test("an offer below the break-even bid flips the sign",()=>{
  const cmp={best:{market:"Jalalabad",transport:5688},baseline:{market:"Kannauj",net:31172},qty:50,
    costs:{commission_pct:2,mandi_fee_pct:1,labour_per_qtl:8}};
  assert.deepEqual(offer(cmp,900),{floor:769,gain:6390});
  assert.equal(offer(cmp,760).gain,-400);
  assert.ok(offer(cmp,769).gain>=0);
  assert.ok(offer(cmp,768).gain<0);
  assert.equal(offer({...cmp,baseline:cmp.best},900),null);
});
test("district risk abstains on sparse, unordered and stale data",()=>{
  const history=Array.from({length:7},(_,i)=>({date:"2026-12-1"+i,price:600}));
  const run=h=>downside("Potato",h,"2026-12-17");
  assert.ok(run(history));
  assert.equal(run(history.slice(1)),null);
  assert.equal(run(history.slice().reverse()),null);
  assert.equal(downside("Potato",history,"2026-12-21"),null);
  assert.equal(run([{date:"2026-11-10",price:600},...history.slice(1)]),null);
});
test("the shipped model accounts for every training case",()=>{
  const count=n=>n.length===2?n[0]:count(n[2])+count(n[3]);
  assert.equal(count(model.tree),model.metrics.train);
  const pack=JSON.parse(readFileSync(new URL("../mobile/src/pack.json",import.meta.url)));
  let available=0;
  for(const [key,rows] of Object.entries(pack.history)){
    const r=downside(key.split("_").pop(),rows.map(([date,price])=>({date,price})),pack.meta.data_end);
    if(r){available++;assert.ok(r.count>=300&&r.drops<=r.count);}
  }
  assert.ok(available>0);
  console.log(available,"district-crop histories qualify");
});
