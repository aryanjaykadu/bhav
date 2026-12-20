import {test} from "node:test";
import assert from "node:assert/strict";
import {planLots,planCopy,validLot,localBoard,visibleLots,warning,priceCheck} from "../static/js/circle.js";

test("drafts are private and examples are excluded from My activity",()=>{
  const a=localBoard([],{op:"post",side:"buy",price:680,qty:20,crop:"Potato",district:"Kannuj"});
  assert.equal(visibleLots(a.items,"mine","","").length,1);
  assert.equal(visibleLots(a.items,"sell","Kannuj","Potato").length,1);
  assert.equal(localBoard(a.drafts,{op:"close",id:a.drafts[0].id}).drafts.length,0);
  for(const invalid of ["1.5","-3","","900000","2e2"])assert.equal(validLot(invalid,710),false);
});

test("bid warning overrides historical signal, missing evidence stays explicit",()=>{
  const risk={percent:23,date:"2026-12-19"},quote={floor:769};
  assert.equal(warning(risk,quote,760,false).kind,"bid");
  assert.equal(warning(risk,quote,769,false).kind,"watch");
  assert.equal(warning({...risk,percent:19},quote,800,true).kind,"info");
  assert.equal(warning(null,quote,800,true).kind,"missing");
});

test("listing price check resists one outlier and abstains on old or missing data",()=>{
  const rows=Array.from({length:15},(_,i)=>({date:"2026-12-"+String(i+1).padStart(2,"0"),price:i===4?8500:700}));
  assert.equal(priceCheck(rows,"2026-12-16",799,false).flag,false);
  assert.equal(priceCheck(rows,"2026-12-16",900,false).flag,true);
  assert.equal(priceCheck(rows,"2026-12-16",480,true).mid,700);
  assert.equal(priceCheck(rows,"2026-12-25",480,false).mid,undefined);
  assert.equal(priceCheck([],"2026-12-16",480,false).mid,undefined);
  assert.equal(priceCheck(rows,"2026-12-16","",false),null);
  const gap=[...rows.slice(0,6),...rows.slice(-4)];
  assert.equal(priceCheck(gap,"2026-12-16",9999,false).mid,undefined);
  const resumed=[...rows.slice(0,2),...rows.slice(-8)];
  assert.equal(priceCheck(resumed,"2026-12-16",9999,false).flag,true);
});

test("split sales prioritise higher bids, respect the floor and show the next gap",()=>{
  const draft={side:"sell",district:"Kannuj",crop:"Potato",qty:50,price:800};
  const {items}=localBoard([],{op:"list"});
  const p=planLots(items,draft);
  assert.deepEqual([p.filled,p.left,p.total,p.gap],[40,10,32575,0]);
  assert.equal(planLots(items,{...draft,price:810}).gap,5);
  assert.equal(planLots(items,{...draft,qty:26}).total,21305);
  assert.equal(planLots(items,{...draft,qty:""}),null);
  assert.match(planCopy(p,true,false,true).title,/उदाहरण/);
});

test("buyers skip their own, reserved and unrelated lots and take cheap supply first",()=>{
  const ask={side:"sell",district:"Kannuj",crop:"Potato",qty:10,price:500};
  const items=[{...ask,price:700},...[{mine:true},{reserved:true},{matched:true},{crop:"Onion"},
    {district:"Agra"},{side:"buy"},{price:800},{}].map(x=>({...ask,...x}))];
  const p=planLots(items,{...ask,side:"buy",qty:25,price:730});
  assert.deepEqual([p.filled,p.total,p.gap],[20,12000,70]);
  assert.equal(p.legs[0].price,500);
});
