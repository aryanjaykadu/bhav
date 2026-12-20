import produceModel from "./produce-model.js";
import {downside,riskText} from "./risk.js";

// Figures are per scenario, never binding offers. Prices are whole rupees / quintal.
export const farmDefaults={a:20,b:35,c:45,pa:750,pb:770,pc:760,target:100,bid:830,
  freight:4500,budget:85000,acres:2,cost:26000,loss:10,change:15};

export function farmMath(d){
  if(!d||Object.keys(farmDefaults).some(k=>!/^\d{1,7}$/.test(String(d[k]))))return null;
  const n=Object.fromEntries(Object.keys(farmDefaults).map(k=>[k,Number(d[k])]));
  if(!n.a||!n.target||!n.bid||!n.acres||n.loss>100||n.change>100||
    ["a","b","c"].some(k=>n[k]>10000||(n[k]&&(!n["p"+k]||n["p"+k]>99999)))||
    n.target>30000||n.bid>99999||n.acres>10000)return null;
  const members=["a","b","c"].map(k=>({id:k.toUpperCase(),qty:n[k],ask:n["p"+k]})).filter(m=>m.qty);
  const qty=members.reduce((s,m)=>s+m.qty,0);
  let charged=0,units=0;
  const shares=members.map(m=>{
    units+=m.qty;
    const fee=Math.round(n.freight*units/qty)-charged;
    charged+=fee;
    const net=n.bid*m.qty-fee;
    return {...m,fee,net,gain:net-m.ask*m.qty,floor:m.ask+Math.ceil(fee/m.qty)};
  });
  const floor=Math.max(...shares.map(m=>m.floor));
  const gain=shares.reduce((s,m)=>s+m.gain,0);
  // Separate buyer scenario, ex-farm prices, no shared freight.
  let left=n.target,cash=n.budget;
  const purchases=[];
  for(const m of [...members].sort((x,y)=>x.ask-y.ask)){
    const take=Math.min(left,m.qty,Math.floor(cash/m.ask));
    if(take){purchases.push({...m,take});cash-=take*m.ask;left-=take;}
  }
  const profit=(q,p)=>Math.round(q*p-n.cost*n.acres);
  const normal=profit(n.a,n.bid),stress=profit(n.a*(100-n.loss)/100,n.bid*(100-n.change)/100);
  return {n,shares,qty,gain,floor,purchases,left,spent:n.budget-cash,normal,stress,
    counter:Math.max(floor,n.bid),eligible:qty>=n.target&&floor<=n.bid};
}

// A 64x64 centre crop. Estimate dark outliers relative to this sample's
// median brightness. No crop identity, disease or official grade inference.
export function surfaceGrade(data){
  if(data?.length!==16384)return null;
  const y=[];
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<245)return null;
    y.push(Math.round((data[i]*3+data[i+1]*6+data[i+2])/10));
  }
  y.sort((a,b)=>a-b);
  const mid=y[2048];
  if(mid<50||mid>225||y[3891]-y[205]<8||y[410]<8||y[3686]>249)return null;
  const dark=Math.round(100*y.filter(v=>v<mid*.58).length/y.length);
  return {dark,band:dark>=15?2:dark>=5?1:0};
}

// Compact MLP exported from the real conveyor potato dataset.
export function potatoScreen(data){
  if(data?.length!==16384)return null;
  const means=[], deviations=[];
  for(let ty=0;ty<8;ty++)for(let tx=0;tx<8;tx++)for(let channel=0;channel<3;channel++){
    let sum=0,squares=0;
    for(let y=ty*8;y<ty*8+8;y++)for(let x=tx*8;x<tx*8+8;x++){
      const value=data[(y*64+x)*4+channel]/255;
      sum+=value;squares+=value*value;
    }
    const mean=sum/64;
    means.push(mean);deviations.push(Math.sqrt(Math.max(0,squares/64-mean*mean)));
  }
  let values=means.concat(deviations);
  for(let layer=0;layer<produceModel.weights.length;layer++){
    const weights=produceModel.weights[layer];
    values=produceModel.biases[layer].map((bias,j)=>{
      const total=values.reduce((value,x,i)=>value+x*weights[i][j],bias);
      return layer===0?Math.max(total,0):total;
    });
  }
  const best=Math.max(...values),index=values.indexOf(best);
  const score=1/values.reduce((sum,x)=>sum+Math.exp(x-best),0);
  return score>=.85?{label:produceModel.classes[index],score:Math.round(score*100)}:null;
}

export function farmView(d,hi,place,crop,history,date,scan){
  const t=(a,b)=>hi?b:a, rs=x=>"₹"+x.toLocaleString("en-IN"),q=t(" q"," क्विंटल");
  const tabs=[t("Today","आज"),t("Group","समूह"),t("Buyer","खरीद"),t("Twin","खेत"),t("Passport","पहचान")];
  const fields=[
    ["a",t("A · My crop (q)","A · मेरी फ़सल (क्विंटल)")],["pa",t("A · Local ₹/q","A · स्थानीय ₹/क्विंटल")],
    ["b",t("B · Quantity","B · मात्रा")],["pb",t("B · Local ₹/q","B · स्थानीय भाव")],
    ["c",t("C · Quantity","C · मात्रा")],["pc",t("C · Local ₹/q","C · स्थानीय भाव")],
    ["target",t("Order minimum (q)","न्यूनतम ऑर्डर")],["bid",t("Group bid ₹/q","समूह भाव ₹/क्विंटल")],
    ["freight",t("Shared freight ₹","कुल भाड़ा ₹")],["budget",t("Buyer budget ₹","खरीद बजट ₹")],
    ["acres",t("Area (acres)","एकड़")],["cost",t("Cost ₹/acre","लागत ₹/एकड़")],
    ["loss",t("Yield loss %","उपज घटे %")],["change",t("Price fall %","भाव घटे %")]
  ];
  const keys=[[],[0,1,2,3,4,5,6,7,8],[6,9,0,1,2,3,4,5],[0,7,10,11,12,13],[0,1]];
  const note=t("Editable example · Set your own figures. Same crop and grade. No orders are placed.",
    "बदलने योग्य उदाहरण · अपने आँकड़े भरें। एक ही फ़सल और गुणवत्ता। ऑर्डर नहीं होता।");
  const m=farmMath(d);
  const base={tabs,fields,keys,note};
  if(!m)return {...base,message:undefined,passport:undefined,cards:tabs.map(()=>[[t("Check inputs","आँकड़े जाँचें"),t("Whole numbers only. A, area, order and active rates must be positive. Percentages 0–100. Up to 10,000 q per farm and ₹99,999/q.","पूर्ण अंक भरें। A, क्षेत्र, ऑर्डर और भाव शून्य से अधिक हों। प्रतिशत 0–100। प्रति खेत 10,000 क्विंटल और ₹99,999/क्विंटल तक।")]])};
  const {n,qty,shares,floor,gain,left,spent,purchases,normal,stress,counter}=m;
  const risk=downside(crop,history,date);
  const gap=n.target-qty;
  const priority=gap>0?t("Find another "+gap+q,"और "+gap+q+" जोड़ें"):
    floor>n.bid?t("Counter at "+rs(floor)+"/q",rs(floor)+" प्रति क्विंटल माँगें"):
    t("Confirm the group bid","समूह का भाव पक्का करें");
  const decision=[priority,qty+q+" · "+t("Group change after freight ","भाड़े के बाद अंतर ")+rs(gain),
    t("Minimum for every member to break even ","हर सदस्य का घाटा रोकने का भाव ")+rs(floor)+"/q"];
  const passport=[t("Lot passport","खेप का विवरण"),place+" · A · "+n.a+q+" · "+rs(n.pa)+"/q",
    scan?(scan.date?scan.date+" · ":"")+[t("Few dark areas","कम गहरे धब्बे"),t("Mixed surface","मिश्रित सतह"),t("Inspect sample","नमूना जाँचें")][scan.band]+" · "+scan.dark+t("% dark pixels","% गहरे पिक्सेल"):t("No image assessment","फ़ोटो जाँच नहीं हुई"),
    ...(scan&&crop==="Potato"?[scan.potato?t("Research model suggestion: ","शोध मॉडल का संकेत: ")+
      ({"Damaged":t("visible damage pattern","नुकसान का संकेत"),"Good":t("apparently intact surface · inspect in person","सतह ठीक दिखती है · स्वयं जाँचें"),"Plant":t("plant-like object","पौधे जैसा"),"Stone":t("stone-like object","पत्थर जैसा")}[scan.potato.label])+
      " · "+scan.potato.score+t("% model score","% मॉडल स्कोर"):t("Potato model uncertain. Retake or inspect in person.","आलू मॉडल अनिश्चित है। फिर फ़ोटो लें या खुद जाँचें।")]:[]),
    t("Self-reported. The model was tested on conveyor photos. Phone accuracy, grade and safety are unverified.","स्वघोषित। मॉडल की जाँच कन्वेयर फ़ोटो पर हुई। फ़ोन की सटीकता, गुणवत्ता और सुरक्षा अप्रमाणित।")];
  const message=t("Can you confirm "+qty+" q of "+place+" at "+rs(counter)+"/q? Please confirm grade, pickup and payment terms.",
    place+" की "+qty+q+" के लिए "+rs(counter)+" प्रति क्विंटल मंज़ूर है? गुणवत्ता, उठान और भुगतान की शर्तें बताएँ।");
  return {...base,message:gap>0?undefined:message,passport:passport.join("\n"),cards:[
    [decision,...(risk?.percent>=20?[[t("Review price risk","भाव जोखिम देखें"),riskText(risk,hi)]]:[]),
      [left?t("Review supply gap","आपूर्ति जाँचें"):t("Buyer plan fits","खरीद संभव"),(n.target-left)+"/"+n.target+q+" · "+rs(spent)],
      [stress<0?t("Review potential loss","संभावित घाटा देखें"):t("Stress test","जोखिम जाँच"),rs(stress)],
      ...(!risk||risk.percent<20?[[t("Historical price risk","पुराना भाव जोखिम"),riskText(risk,hi)]]:[])],
    [decision,[t("After shared freight","भाड़े के बाद"),...shares.map(s=>s.id+" · "+s.qty+q+" · "+rs(s.net)+" ("+(s.gain>=0?"+":"")+rs(s.gain)+")"),
      t("Freight split by weight. Local prices are net alternatives. Zero B or C removes that member.","भाड़ा वज़न अनुसार। स्थानीय भाव शुद्ध हैं। B या C हटाने के लिए मात्रा शून्य करें।")],
      [t("Negotiator","मोलभाव"),gap>0?priority:message]],
    [[rs(spent)+" / "+rs(n.budget),...purchases.map(p=>p.id+" · "+p.take+q+" × "+rs(p.ask)+" = "+rs(p.take*p.ask)),
      left+q+t(" still needed"," और चाहिए")],[t("Lowest cost first","कम लागत पहले"),t("Separate farm-gate plan using local rates as asks. Split loads allowed. Transport extra.","स्थानीय भाव पर अलग खरीद योजना। आंशिक खेप संभव। भाड़ा अलग।")]],
    [[t("Farm twin · A","खेत मॉडल · A"),t("Base profit ","मूल लाभ ")+rs(normal),t("Stress profit ","जोखिम में लाभ ")+rs(stress),
      t("Break-even ","लागत वसूली ")+rs(Math.ceil(n.cost*n.acres/n.a))+"/q"],
      [t("What if both fall?","दोनों घटें तो?"),t("A’s yield and group bid fall together. Cost per acre includes all expenses. Scenario only.","A की उपज और समूह भाव एक साथ घटते हैं। प्रति एकड़ सभी खर्च शामिल करें। केवल अनुमान।")]],
    [passport]
  ]};
}
