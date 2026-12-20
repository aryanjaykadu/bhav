import model from "./risk-model.js";

// Exactly the same 7 observations and float32 comparisons as ml/field_risk.py.
function median(values) {
  const xs = [...values].sort((a,b)=>a-b), i=Math.floor(xs.length/2);
  return xs.length%2 ? xs[i] : (xs[i-1]+xs[i])/2;
}

export function downside(crop,history,asOf){
  if(!model.crops.includes(crop)||!history||history.length<7)return null;
  const recent=history.slice(-7).reverse();
  const days=recent.map(r=>Date.parse(r.date)/86400000);
  const age=Date.parse(asOf)/86400000-days[0];
  if(!(age>=0 && age<=3) || days[0]-days[6]>10 ||
     days.some((d,i)=>!Number.isFinite(d)||(i>0&&d>=days[i-1])))return null;
  const xs=recent.map(r=>r.price);
  if(!xs.every(x=>Number.isFinite(x)&&x>0))return null;
  const mid=median(xs);
  const features=[...model.crops.map(c=>Number(c===crop)),xs[0]/mid-1,
    median(xs.slice(0,3))/median(xs.slice(4))-1,(Math.max(...xs)-Math.min(...xs))/mid];
  let node=model.tree;
  while(node.length>2)node=node[Math.fround(features[node[0]])<=node[1]?2:3];
  const [count,drops]=node;
  return {count,drops,percent:Math.round(100*drops/count),date:recent[0].date};
}

export function riskText(r,hi){
  if(!r)return hi?"हाल की पर्याप्त रिपोर्ट नहीं हैं।":"Too few recent reports to compare.";
  return hi?`मॉडल के इस समूह में ${r.count} पुराने मामलों में से ${r.drops} (${r.percent}%) में ज़िले का भाव 7 दिन बाद कम से कम 5% गिरा। आधार ${r.date}।`:
    `In ${r.drops} of ${r.count} historical cases in this model group (${r.percent}%), the district price fell at least 5% in seven days. Based on reports through ${r.date}.`;
}
