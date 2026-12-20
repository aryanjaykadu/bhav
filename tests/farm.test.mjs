import {test} from "node:test";
import assert from "node:assert/strict";
import {farmMath,farmDefaults as d,farmView,surfaceGrade} from "../static/js/farm.js";

test("protect all three farmers and account for every rupee",()=>{
  const p=farmMath(d);
  assert.deepEqual([p.qty,p.floor,p.gain,p.eligible],[100,815,2350,true]);
  const weak=farmMath({...d,bid:810});
  assert.ok(weak.gain>0&&!weak.eligible);
  assert.equal(weak.counter,815);
  for(let fee=0;fee<200;fee++){
    const plan=farmMath({...d,freight:fee});
    assert.equal(plan.shares.reduce((s,x)=>s+x.fee,0),fee);
    assert.ok(plan.shares.every(m=>plan.floor*m.qty-m.fee>=m.ask*m.qty));
  }
});
test("short orders suppress negotiation and impossible inputs stop planning",()=>{
  const v=farmView({...d,b:0},false,"Test","Potato",[],null,null);
  assert.equal(v.message,undefined);
  assert.match(v.cards[0][0][0],/35/);
  for(const bad of [{a:0},{pa:""},{cost:-1},{change:101},{a:"1.2"}])assert.equal(farmMath({...d,...bad}),null);
});
test("procurement limits, twin stress and language",()=>{
  const m=farmMath({...d,budget:16000});
  assert.deepEqual([m.left,m.spent,m.purchases[1].id],[79,15760,"C"]);
  assert.deepEqual([m.normal,m.stress],[-35400,-39301]);
  assert.match(farmView(d,true,"आलू","Potato",[],null,null).passport,/आलू/);
});
test("camera rejects flat, clipped or undersized samples and bins dark patches",()=>{
  const a=new Uint8Array(16384).fill(255);
  assert.equal(surfaceGrade(a),null);
  assert.equal(surfaceGrade(a.slice(8)),null);
  for(let i=0;i<4096;i++)a.fill(i<820?45:120+i%30,i*4,i*4+3);
  assert.deepEqual(surfaceGrade(a),{dark:20,band:2});
});
