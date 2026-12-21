import {kannaujRoadPack} from "./road-pack.js";

const toRad=Math.PI/180;
function roadDistance(lat1,lon1,lat2,lon2){
  const y=(lat2-lat1)*toRad,x=(lon2-lon1)*toRad;
  const a=Math.sin(y/2)**2+Math.cos(lat1*toRad)*Math.cos(lat2*toRad)*Math.sin(x/2)**2;
  return 6371000*2*Math.asin(Math.min(1,Math.sqrt(a)));
}
export function validateRoadPack(raw){
  if(typeof raw!=="string"||raw.length>1500000)throw Error("road pack size");
  const p=JSON.parse(raw);
  if(!p||p.license!=="ODbL-1.0"||typeof p.date!=="string"||p.date.length>40||typeof p.name!=="string"||p.name.length>60||!Array.isArray(p.bounds)||p.bounds.length!==4||!p.bounds.every(Number.isFinite))throw Error("road metadata");
  const [south,west,north,east]=p.bounds;
  if(south < -90||north>90||west < -180||east>180||north<=south||east<=west||north-south>.5||east-west>.5)throw Error("road bounds");
  if(!Array.isArray(p.positions)||p.positions.length%2||p.positions.length<4||p.positions.length>100000||!Array.isArray(p.edges)||p.edges.length%2||p.edges.length>300000)throw Error("road arrays");
  const n=p.positions.length/2,m=p.edges.length/2;
  if(!Array.isArray(p.offsets)||p.offsets.length!==n+1||p.offsets[0]!==0||p.offsets[n]!==m)throw Error("road offsets");
  if(p.offsets.some((x,i)=>!Number.isInteger(x)||x<0||x>m||(i>0&&x<p.offsets[i-1])))throw Error("road offsets");
  if(p.positions.some((x,i)=>!Number.isInteger(x)||Math.abs(x)>(i%2?180:90)*1e5))throw Error("road coordinates");
  if(p.edges.some((x,i)=>!Number.isInteger(x)||(i%2?x<1||x>1000000:x<0||x>=n)))throw Error("road edges");
  return p;
}
export function packDepot(pack){
  const [south,west,north,east]=pack.bounds,lat=(south+north)/2,lon=(west+east)/2;
  let node=-1,best=Infinity;
  for(let i=0;i<pack.positions.length/2;i++){
    const [y,x]=coordinate(pack,i);
    if(y<south||y>north||x<west||x>east||pack.offsets[i]===pack.offsets[i+1])continue;
    const distance=(y-lat)**2+(x-lon)**2;
    if(distance<best){node=i;best=distance;}
  }
  if(node<0)throw Error("map has no depot candidate");
  return coordinate(pack,node);
}
function coordinate(pack,node){return [pack.positions[node*2]/1e5,pack.positions[node*2+1]/1e5];}
export function roadSnap(pack,lat,lon){
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
  const [south,west,north,east]=pack.bounds;
  if(lat<south||lat>north||lon<west||lon>east)return null;
  const cosine=Math.cos(lat*toRad);
  let best=-1,score=Infinity;
  for(let i=0;i<pack.positions.length;i+=2){
    const dy=pack.positions[i]/1e5-lat,dx=(pack.positions[i+1]/1e5-lon)*cosine;
    const d=dy*dy+dx*dx;
    if(d<score){score=d;best=i/2;}
  }
  if(best<0)return null;
  const [roadLat,roadLon]=coordinate(pack,best);
  const access=roadDistance(lat,lon,roadLat,roadLon);
  return access<=500?{node:best,access,position:[roadLat,roadLon]}:null;
}

class RoadHeap {
  constructor(){this.nodes=[];this.cost=[];}
  push(node,cost){
    let i=this.nodes.length;
    this.nodes.push(node);this.cost.push(cost);
    while(i>0){
      const p=(i-1)>>1;
      if(this.cost[p]<=cost)break;
      this.cost[i]=this.cost[p];this.nodes[i]=this.nodes[p];i=p;
    }
    this.nodes[i]=node;this.cost[i]=cost;
  }
  pop(){
    const result=[this.nodes[0],this.cost[0]];
    const lastNode=this.nodes.pop(),lastCost=this.cost.pop();
    if(this.nodes.length){
      let i=0;
      while(i*2+1<this.nodes.length){
        let c=i*2+1;
        if(c+1<this.nodes.length&&this.cost[c+1]<this.cost[c])c++;
        if(this.cost[c]>=lastCost)break;
        this.nodes[i]=this.nodes[c];this.cost[i]=this.cost[c];i=c;
      }
      this.nodes[i]=lastNode;this.cost[i]=lastCost;
    }
    return result;
  }
}
export function roadShortest(pack,start,targets){
  const n=pack.positions.length/2,dist=new Float64Array(n).fill(Infinity),prior=new Int32Array(n).fill(-1);
  const queue=new RoadHeap(),unvisited=new Set(targets);
  dist[start]=0;queue.push(start,0);
  while(queue.nodes.length&&unvisited.size){
    const [node,cost]=queue.pop();
    if(cost!==dist[node])continue;
    unvisited.delete(node);
    for(let e=pack.offsets[node];e<pack.offsets[node+1];e++){
      const next=pack.edges[e*2],nextCost=cost+pack.edges[e*2+1];
      if(nextCost<dist[next]){dist[next]=nextCost;prior[next]=node;queue.push(next,nextCost);}
    }
  }
  return {dist,prior};
}
export function roadMatrix(points,pack=kannaujRoadPack){
  const snaps=points.map(p=>roadSnap(pack,p.lat,p.lon));
  if(snaps.some(s=>!s))return null;
  const nodes=snaps.map(s=>s.node);
  const searches=new Map([...new Set(nodes)].map(n=>[n,roadShortest(pack,n,nodes)]));
  const distances=snaps.map((a,i)=>snaps.map((b,j)=>{
    if(i===j)return 0;
    return (searches.get(a.node).dist[b.node]+a.access+b.access)/1000;
  }));
  if(distances.some(row=>row.some(d=>!Number.isFinite(d))))return null;
  function path(a,b){
    const start=snaps[a],end=snaps[b],prior=searches.get(start.node).prior;
    if(start.node===end.node)return [coordinate(pack,start.node)];
    let node=end.node,points=[];
    while(node!==start.node&&node>=0){points.push(coordinate(pack,node));node=prior[node];}
    if(node<0)return [];
    points.push(coordinate(pack,start.node));
    return points.reverse();
  }
  return {distances,snaps,path,date:pack.date};
}
export function roadSketch(trips){
  const points=trips.flatMap(t=>t.roadPoints||[]);
  if(!points.length)return "";
  let minLat=Infinity,maxLat=-Infinity,minLon=Infinity,maxLon=-Infinity;
  for(const [lat,lon] of points){minLat=Math.min(minLat,lat);maxLat=Math.max(maxLat,lat);minLon=Math.min(minLon,lon);maxLon=Math.max(maxLon,lon);}
  const width=320,height=220,latSpan=Math.max(.00001,maxLat-minLat),lonSpan=Math.max(.00001,maxLon-minLon);
  const sx=(width-28)/lonSpan,sy=(height-28)/latSpan,scale=Math.min(sx,sy/Math.cos(minLat*toRad));
  const project=p=>[(width-lonSpan*scale)/2+(p[1]-minLon)*scale,
    (height-latSpan*scale*Math.cos(minLat*toRad))/2+(maxLat-p[0])*scale*Math.cos(minLat*toRad)];
  const colors=["#18765f","#92623c","#5c62a8","#ad5275","#12668b","#836d20"];
  const paths=trips.map((trip,i)=>{
    const list=trip.roadPoints||[];
    const stride=Math.max(1,Math.floor(list.length/220));
    const simple=list.filter((_,j)=>j%stride===0||j===list.length-1);
    return '<polyline fill="none" stroke="'+colors[i%colors.length]+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="'+simple.map(p=>project(p).map(v=>v.toFixed(1)).join(",")).join(" ")+'"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220"><rect width="320" height="220" rx="18" fill="#e3f2e9"/>'+paths.join("")+'</svg>';
}

