import {test} from "node:test";
import assert from "node:assert/strict";
import {roadShortest,roadMatrix,roadSnap,validateRoadPack,packDepot} from "../static/js/roads.js";

// 0 -> 1 -> 2, reverse unavailable. A costly direct edge must lose.
const graph={name:"test",license:"ODbL-1.0",positions:[2700000,7900000,2700010,7900000,2700020,7900000],
  offsets:[0,2,3,3],edges:[1,12,2,50,2,12],bounds:[26.9,78.9,27.1,79.1],date:"test"};
test("directed shortest path follows real edge weights and respects one-way edges",()=>{
  const result=roadShortest(graph,0,[2]);
  assert.equal(result.dist[2],24);
  assert.equal(result.prior[2],1);
  assert.equal(roadShortest(graph,2,[0]).dist[0],Infinity);
  assert.equal(roadMatrix([{lat:27,lon:79},{lat:27.0002,lon:79}],graph),null);
  assert.equal(roadSnap(graph,26.1,78.1),null);
  const validated=validateRoadPack(JSON.stringify(graph));
  assert.deepEqual(packDepot(validated),[27,79]);
  assert.throws(()=>validateRoadPack(JSON.stringify({...graph,offsets:[0,5,3,3]})));
  assert.throws(()=>validateRoadPack(JSON.stringify({...graph,edges:[1,-12,2,50,2,12]})));
});
