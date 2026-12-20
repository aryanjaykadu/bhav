import {test} from 'node:test';
import assert from 'node:assert/strict';
import {identify,rememberView} from '../static/js/parts.js';
import {vibration,motionChange,motionExample,assessment} from '../static/js/condition.js';
import {example} from '../static/js/field.js';

const wave=(rate=100,hz=12,amp=.01)=>Array.from({length:4*rate},(_,i)=>({
  x:amp*Math.cos(2*Math.PI*hz*i/rate),y:0,z:1,timestamp:i/rate
}));

test('weak, missing, tilted, low-rate and interrupted motion is rejected',()=>{
  for(const sample of [[],wave(30),wave(100,12,.0001),wave().map(p=>({...p,z:.5})),
    wave().filter((_,i)=>i<130||i>145),wave().map((p,i)=>i===201?{...p,y:.35}:p)]){
    assert.equal(vibration(sample),null);
  }
});
test('use actual sample times, detect changes and separate placement from strength',()=>{
  for(const rate of [50,60,100]){
    const ref=vibration(wave(rate));
    assert.equal(ref.hz,12);
    assert.ok(Math.abs(ref.rms-.00707)<.0001);
    assert.equal(motionChange(ref,ref),'similar');
    assert.equal(motionChange(ref,vibration(wave(rate,12,.023))),'higher');
    assert.equal(motionChange(ref,vibration(wave(rate,16))),'frequency');
    assert.equal(motionChange(ref,{...ref,gravity:[.2,0,.98]}),'placement');
    assert.equal(motionChange(ref,null),'missing');
  }
});
test('part-specific hypotheses require a change and distinguish unavailable data',()=>{
  const ref={...example(false),motion:motionExample(false)};
  const change={...example(true),motion:motionExample(true)};
  assert.match(assessment('belt',ref,change,false),/Both signals changed.*pulley/);
  assert.match(assessment('housing',ref,{...ref,motion:change.motion},false),/One signal.*bearing/);
  assert.match(assessment('guard',ref,example(true),false),/Sound only/);
  assert.doesNotMatch(assessment('guard',ref,ref,false),/imbalance/);
  assert.match(assessment('flange',ref,change,true),/कंपन बढ़ा/);
});
test('low contrast is rejected and ambiguous personal patterns abstain',()=>{
  const pixels=new Uint8ClampedArray(64*64*4);
  assert.equal(identify(pixels),null);
  for(let i=0;i<4096;i++)pixels.fill((i%8<4)?210:60,i*4,i*4+3);
  const {vector}=identify(pixels);
  assert.equal(vector.length,256);
  const bank=rememberView(vector,vector);
  assert.equal(bank.length,256);
  const alt=Array(256).fill(0);
  alt[1]=1000;
  assert.equal(identify(pixels,{housing:rememberView(bank,alt)}).personal,true);
  assert.equal(rememberView([...alt,...alt,...alt],vector).length,768);
  assert.equal(identify(pixels,{housing:vector}).personal,true);
  assert.equal(identify(pixels,{housing:vector,belt:vector}).part,null);
});
