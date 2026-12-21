import {test} from "node:test";
import assert from "node:assert/strict";
import {newBulletin,meshPacket,mergePacket,visibleMesh,routeDefaults,routeWithBulletin,optimizeRoutes,parseLedger,newLedger,financeDefaults,financeSummary,loadVillage,bulletinQR} from "../static/js/village.js";

const now=1700000000000;
const bulletin={side:"sell",crop:"Potato",district:"Kannuj",qty:"20",price:"800"};

test("village packets forward offline, deduplicate and expire",()=>{
  const record=newBulletin(bulletin,now);
  const packet=meshPacket([record],now);
  const first=mergePacket([],packet,now);
  assert.equal(first.added,1);
  assert.deepEqual(first.rows,[record]);
  assert.equal(mergePacket(first.rows,packet,now).added,0);
  assert.equal(mergePacket([],meshPacket(first.rows,now),now).rows[0].id,record.id);
  assert.equal(mergePacket([],packet,now+7*86400000).expired,1);
  assert.deepEqual(visibleMesh(first.rows,now+7*86400000),[]);
  assert.throws(()=>mergePacket(first.rows,packet.replace('"price":800','"price":900'),now),/conflict/);
  assert.throws(()=>mergePacket([],packet.replace('"price":800','"price":0'),now),/packet/);
  assert.throws(()=>newBulletin({...bulletin,qty:"0"},now));
  assert.match(bulletinQR(record,now),/<svg/);
});
test("optimizer satisfies capacity and conserves charges",()=>{
  const result=optimizeRoutes(routeDefaults);
  assert.equal(result.cost,1309);
  assert.equal(result.standalone,2308);
  assert.equal(result.saving,999);
  assert.equal(result.trips.length,2);
  assert.ok(result.trips.every(trip=>trip.qty<=60));
  assert.equal(result.trips.flatMap(t=>t.path.map(p=>p.name)).sort().join(""),"ABCD");
  assert.equal(result.shares.reduce((sum,s)=>sum+s.cost,0),result.cost);
  assert.equal(optimizeRoutes({...routeDefaults,capacity:"19"}),null);
  const imported=routeWithBulletin(routeDefaults,newBulletin(bulletin,now));
  assert.equal(imported.stops.length,5);
  assert.equal(optimizeRoutes(imported),null);
  imported.stops[4].x="2";imported.stops[4].y="3";
  assert.equal(optimizeRoutes(imported).qty,110);
  assert.equal(optimizeRoutes({...routeDefaults,stops:[{name:"A",x:"0",y:"0",qty:"0"}]}),null);
});
test("reviewed ledger recognizes Devanagari numbers and rejects ambiguity",()=>{
  const expense=parseLedger("डीज़ल ८५०");
  assert.equal(expense.amount,850);
  assert.equal(expense.category,"fuel");
  const income=parseLedger("sold 12000");
  assert.equal(income.kind,"income");
  assert.equal(parseLedger("fuel 100 and seeds 20"),null);
  assert.equal(parseLedger("fuel 8.5"),null);
  const rows=[newLedger(expense,now),newLedger(income,now)];
  const plan=financeSummary(rows,{...financeDefaults,due:"1000"});
  assert.deepEqual([plan.income,plan.expenses,plan.balance,plan.projected,plan.breakEven,plan.gap],[12000,850,16150,13150,97,0]);
  assert.equal(financeSummary(rows,{...financeDefaults,yieldQty:"0"}),null);
  assert.equal(loadVillage({mesh:"bad",ledger:rows,route:null},now).ledger.length,2);
});

