import {partModel} from "./part-model.js";

export const partNames = {
  general:["Whole machine","पूरी मशीन"],
  guard:["Fan grille","पंखे की जाली"],
  housing:["Finned motor case","धारीदार मोटर बॉडी"],
  flange:["Bolted flange","बोल्ट वाला फ्लैंज"],
  belt:["Belt drive","बेल्ट और पुली"]
};

// CHW layout, 3x3 stride-two cross-correlation. Decode int8 weights once.
const layers=partModel.weights.map(([scale,w,b])=>({
  weights:Float32Array.from(w,x=>x*scale), bias:b
}));
function conv(input,n,channels,layer){
  const size=n/2, plane=(n+2)**2;
  const buffer=new Float32Array(channels*plane);
  for(let c=0;c<channels;c++)for(let y=0;y<n;y++){
    const i=c*n*n+y*n;
    buffer.set(input.subarray(i,i+n),c*plane+(y+1)*(n+2)+1);
  }
  const out=new Float32Array(size*size*layer.bias.length);
  const w=layer.weights;
  let at=0;
  for(let f=0;f<layer.bias.length;f++)for(let y=0;y<n;y+=2)for(let x=0;x<n;x+=2){
    let sum=layer.bias[f], k=f*channels*9;
    for(let c=0;c<channels;c++){
      let i=c*plane+y*(n+2)+x;
      for(let row=0;row<3;row++,i+=n+2){
        sum+=buffer[i]*w[k++]+buffer[i+1]*w[k++]+buffer[i+2]*w[k++];
      }
    }
    out[at++]=Math.max(0,sum);
  }
  return out;
}

function classify(pixels){
  let n=64, channels=1;
  for(let i=0;i<4;i++){
    pixels=conv(pixels,n,channels,layers[i]);
    channels=layers[i].bias.length;
    n/=2;
  }
  const last=layers[4], scores=last.bias.slice();
  for(let j=0;j<96;j++){
    const a=(j>>2)*16+((j>>1)&1)*8+(j&1)*2;
    const pooled=(pixels[a]+pixels[a+1]+pixels[a+4]+pixels[a+5])/4;
    for(let f=0;f<scores.length;f++)scores[f]+=last.weights[96*f+j]*pooled;
  }
  const top=Math.max(...scores), idx=scores.indexOf(top);
  const strength=1/scores.reduce((sum,x)=>sum+Math.exp(x-top),0);
  return strength>=.90 && partModel.labels[idx]!=="unknown"?partModel.labels[idx]:null;
}

// A personal template retains coarse local edge orientations, never the pixels.
function signature(pixels){
  const bins=new Array(256).fill(0);
  for(let y=1;y<63;y++)for(let x=1;x<63;x++){
    const i=y*64+x, dx=pixels[i+1]-pixels[i-1], dy=pixels[i+64]-pixels[i-64];
    const bin=Math.round(Math.atan2(dy,dx)*4/Math.PI)&3;
    // Interpolate across cells to tolerate small framing shifts.
    const cx=(x-3.5)/8,cy=(y-3.5)/8,m=Math.hypot(dx,dy);
    for(let j=Math.floor(cy);j<Math.floor(cy)+2;j++)for(let k=Math.floor(cx);k<Math.floor(cx)+2;k++){
      if(j>=0&&j<8&&k>=0&&k<8)bins[(8*j+k)*4+bin]+=m*(1-Math.abs(cx-k))*(1-Math.abs(cy-j));
    }
  }
  const length=Math.hypot(...bins);
  return bins.map(x=>Math.round(1000*x/length));
}

export function identify(rgba,templates={}){
  if(rgba.length!==64*64*4)return null;
  const p=new Float32Array(4096);
  let total=0,squares=0;
  for(let i=0;i<p.length;i++){
    const x=.299*rgba[4*i]+.587*rgba[4*i+1]+.114*rgba[4*i+2];
    p[i]=x;total+=x;squares+=x*x;
  }
  const mean=total/p.length, sd=Math.sqrt(squares/p.length-mean**2);
  if(!(sd>=10)||mean<18||mean>237)return null;
  for(let i=0;i<p.length;i++)p[i]=(p[i]-mean)/sd;
  const vector=signature(p);
  if(!vector.every(Number.isFinite))return null;
  const matches=[];
  for(const [part,bank] of Object.entries(templates)){
    if(!Object.prototype.hasOwnProperty.call(partNames,part)||!Array.isArray(bank)||bank.length%256)continue;
    let sim=0;
    for(let offset=0;offset<Math.min(768,bank.length);offset+=256){
      sim=Math.max(sim,vector.reduce((s,x,i)=>s+x*bank[offset+i],0)/1e6);
    }
    matches.push({part,sim});
  }
  matches.sort((a,b)=>b.sim-a.sim);
  if(matches[0]?.sim>.92){
    if(matches[1]&&matches[0].sim-matches[1].sim<.05)return {part:null,vector,personal:false};
    return {part:matches[0].part,vector,personal:true};
  }
  // Require agreement under a flip and a quarter turn for unfamiliar parts.
  let part=classify(p);
  if(part){
    const flipped=new Float32Array(4096),turned=new Float32Array(4096);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      flipped[64*y+63-x]=p[64*y+x];
      turned[64*x+63-y]=p[64*y+x];
    }
    if(classify(flipped)!==part||classify(turned)!==part)part=null;
  }
  return {part,vector,personal:false};
}

export function rememberView(bank,vector){
  // Keep three distinct confirmed angles per part, newest first.
  const kept=vector.slice();
  if(Array.isArray(bank))for(let i=0;i+256<=bank.length&&kept.length<768;i+=256){
    if(vector.reduce((s,x,j)=>s+x*bank[i+j],0)<975000)kept.push(...bank.slice(i,i+256));
  }
  return kept;
}
