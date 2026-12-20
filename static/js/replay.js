import {archive} from "./replay-data.js";

// Nearest neighbours of the last seven reports, with non-overlapping outcome weeks.
export function replay(crop,history,asOf){
  const rows=archive.cases[crop];
  if(!Array.isArray(rows)||!Array.isArray(history)||history.length<7)return null;
  const tail=history.slice(-7),prices=tail.map(h=>h.price);
  const days=tail.map(h=>Date.parse(h.date)/86400000),day=days[6];
  const age=Date.parse(asOf)/86400000-day;
  if(!(age>=0&&age<=3&&day-days[0]<=10)||
    days.some((d,i)=>!Number.isFinite(d)||(i>0&&d<=days[i-1]))||
    prices.some(p=>!Number.isFinite(p)||p<=0))return null;
  const middle=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
  const price=prices[6],m=middle(prices);
  const x=1000*(price/m-1),y=1000*(middle(prices.slice(4))/middle(prices.slice(0,3))-1);
  const z=1000*(Math.max(...prices)-Math.min(...prices))/m;
  const nearby=rows.filter(r=>r[0]+7<days[0]).map(r=>({
    distance:Math.hypot(x-r[2],y-r[3],z-r[4]),day:r[0],district:archive.districts[r[1]],
    start:r[5],end:r[6],change:r[6]/r[5]-1,date:new Date(r[0]*86400000).toISOString().slice(0,10)
  })).filter(r=>r.distance<=75).sort((a,b)=>a.distance-b.distance);
  const matches=[];
  for(const r of nearby){
    if(matches.every(v=>Math.abs(v.day-r.day)>7))matches.push(r);
    if(matches.length===9)break;
  }
  if(matches.length<9)return null;
  const ranked=[...matches].sort((a,b)=>a.change-b.change);
  return {price,date:tail[6].date,matches,scenarios:[ranked[1],ranked[4],ranked[7]]};
}

export function exposure(report,qty,percent){
  if(!report||!(qty>0&&Number.isFinite(qty))||![0,25,50,75,100].includes(percent))return null;
  const held=qty*percent/100;
  return {held,changes:report.scenarios.map(r=>Math.round(held*report.price*r.change)||0)};
}

export function replayWords(hi){
  return hi?{
    budget:"नुकसान की सीमा जाँचें",title:"एक हफ़्ता रुकें तो?",tag:"9 मिलते-जुलते हफ़्ते",hold:"रोकें",unit:"क्विंटल",
    labels:["कम","बीच","ज़्यादा"],more:"पुराने भाव देखें",close:"विवरण छिपाएँ",
    note:"कुल बिक्री में नौ बदलावों में दूसरा, पाँचवाँ और आठवाँ (कम से ज़्यादा)। भंडारण, खराबा और खर्च शामिल नहीं हैं। पुराने उदाहरण हैं, भविष्यवाणी नहीं।",
    unavailable:"नौ मिलते-जुलते हफ़्ते नहीं मिले।",base:"ज़िले का भाव",week:"7 दिन बाद"
  }:{
    budget:"Test a loss limit",title:"What if I wait a week?",tag:"9 similar weeks",hold:"Hold back",unit:"q",
    labels:["Lower","Middle","Higher"],more:"See all nine weeks",close:"Hide past weeks",
    note:"2nd, 5th and 8th of nine changes in gross sales, ranked low to high. Before storage, spoilage and fees.",
    unavailable:"Too few comparable weeks to show a range.",base:"District price",week:"7 days later"
  };
}

// Reprice the largest historical percentage loss at the reference price.
// Work in whole quintals and compare integer ratios at the boundary.
export function lossLimit(report,qty,limit,held,hi){
  if(!report||!Number.isSafeInteger(limit)||limit<0||!(qty>0&&Number.isFinite(qty))||
     !(held>=0&&held<=qty)||report.matches.length!==9)return null;
  const worst=report.matches.reduce((a,b)=>a.change<b.change?a:b);
  const drop=report.price*Math.max(0,worst.start-worst.end);
  const max=Math.floor(Math.min(qty,drop?limit*worst.start/drop:qty));
  const rupees="₹"+Math.ceil(held*drop/worst.start).toLocaleString("en-IN");
  const message=hi?
    `चुने हिस्से पर सबसे बड़ी गिरावट ${rupees}। इन 9 हफ़्तों में ${max} क्विंटल तक सीमा में रहते। आगे नुकसान ज़्यादा हो सकता है।`:
    `Largest loss for this share was ${rupees}. Up to ${max} whole q stayed within the limit in all nine examples. Future losses can be higher.`;
  return {max,message,over:held*drop>limit*worst.start};
}
