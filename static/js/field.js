// Shared by the browser and Hermes. Downsample to 8 kHz, analyse 128 ms windows.
const N = 1024, RATE = 8000;
const edges = [5,10,15,21,28,37,49,64,83,108,140,182,237,308,400];
const hann = Float32Array.from({length:N}, (_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));

function spectrum(re, im) {
  im.fill(0);
  for(let i=1,j=0;i<N;i++){
    let bit=N>>1;
    while(j&bit){ j^=bit; bit>>=1; }
    j^=bit;
    if(i<j) [re[i],re[j]]=[re[j],re[i]];
  }
  for(let size=2;size<=N;size*=2){
    const angle=-2*Math.PI/size, c=Math.cos(angle), s=Math.sin(angle);
    for(let start=0;start<N;start+=size){
      let x=1,y=0;
      for(let a=start;a<start+size/2;a++){
        const b=a+size/2, u=x*re[b]-y*im[b], v=y*re[b]+x*im[b];
        re[b]=re[a]-u; im[b]=im[a]-v; re[a]+=u; im[a]+=v;
        const next=x*c-y*s; y=x*s+y*c; x=next;
      }
    }
  }
  let peak=0;
  const power=edges.slice(1).map((end,i)=>{
    let sum=0;
    for(let k=edges[i];k<end;k++){
      const bin=re[k]**2+im[k]**2;
      peak=Math.max(peak,bin);
      sum+=bin;
    }
    return sum;
  });
  const total=power.reduce((a,b)=>a+b,0);
  // Broadband noise can fill the widest bands without a stable motor tone.
  if(!(peak>total*.04))return null;
  return power.map(v=>Math.sqrt(v/total));
}

// Hellinger distance between distributions of energy, independent of gain.
function distance(a,b) {
  return Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/2);
}
function median(xs){ return xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)]; }

export function fingerprint(samples, rate) {
  const step=rate/RATE, frames=[], re=new Float32Array(N), im=new Float32Array(N);
  if(!Number.isFinite(rate)||rate<RATE||samples.length<rate*2.5) return null;
  let clipped=0;
  const length=Math.min(samples.length,Math.floor(4*rate));
  for(let i=0;i<length;i++) if(Math.abs(samples[i])>=.99) clipped++;
  if(clipped>length*.015) return null;
  for(let start=0;(start+N)*step<=length;start+=N){
    let energy=0;
    for(let i=0;i<N;i++){
      const a=Math.floor((start+i)*step), b=Math.floor((start+i+1)*step);
      let x=0;
      for(let j=a;j<b;j++) x+=samples[j];
      x/=b-a; energy+=x*x; re[i]=x*hann[i];
    }
    if(energy/N>1e-6){
      const frame=spectrum(re,im);
      if(frame)frames.push(frame);
    }
  }
  if(frames.length<.75*Math.floor(length/step/N)) return null;
  const center=frames[0].map((_,i)=>median(frames.map(f=>f[i])));
  const norm=Math.hypot(...center);
  if(!(norm>0)) return null;
  const bands=center.map(v=>v/norm);
  const spread=median(frames.map(f=>distance(f,bands)));
  if(!(spread<.24)||Math.max(...bands)<.43) return null;
  return {bands,spread,at:Date.now()};
}

export function compareSound(base,now){
  const delta=distance(base.bands,now.bands);
  const threshold=Math.max(.18, 3*base.spread);
  return {score:Math.round(delta*100),status:delta>threshold ? "changed" : delta>threshold*.65 ? "uncertain" : "similar"};
}

export function example(changed){
  const samples=Float32Array.from({length:24000},(_,i)=>{
    const t=i*2*Math.PI/RATE;
    return .18*Math.sin(100*t)+.09*Math.sin(200*t)+(changed ? .21 : .015)*Math.sin(730*t);
  });
  return fingerprint(samples,RATE);
}

// Equal-net bid with the destination's existing transport and deductions.
export function offer(cmp,price){
  const {best,baseline,qty,costs}=cmp;
  const kept=qty*(1-(costs.commission_pct+costs.mandi_fee_pct)/100);
  if(!best||!baseline||best.market===baseline.market||!(kept>0)) return null;
  const target=baseline.net+best.transport+qty*costs.labour_per_qtl;
  return {floor:Math.ceil(target/kept),gain:Math.round(price*kept-target)};
}
