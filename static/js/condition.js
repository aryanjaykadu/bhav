import {compareSound} from "./field.js";
import {partNames} from "./parts.js";

// Input timestamps in seconds and acceleration in g. Skip the initial tap.
// Use measured sample times instead of assuming the OS delivered 100 Hz.
export function vibration(samples){
  if(!Array.isArray(samples)||samples.length<90)return null;
  const start=samples[0].timestamp;
  const points=samples.filter(p=>p.timestamp>=start+.5&&p.timestamp<=start+4.1);
  if(points.length<80)return null;
  const n=points.length, duration=points[n-1].timestamp-points[0].timestamp;
  const rate=(n-1)/duration;
  if(duration<2.3||rate<38||rate>250)return null;
  const axes=["x","y","z"];
  const gravity=axes.map(k=>points.reduce((sum,p)=>sum+p[k],0)/n);
  if(Math.abs(gravity[2])<.9||!(Math.abs(Math.hypot(...gravity)-1)<.15))return null;
  const centered=points.map(p=>axes.map((k,j)=>p[k]-gravity[j]));
  let total=0,jitter=0;
  for(let i=0;i<n;i++){
    if(i){
      const dt=points[i].timestamp-points[i-1].timestamp;
      if(!(dt>0)||dt>3/rate)return null;
      jitter+=(dt*rate-1)**2;
    }
    const v=Math.hypot(...centered[i]);
    if(v>.55)return null;
    total+=v*v;
  }
  if(jitter/n>.12)return null;
  const rms=Math.sqrt(total/n);
  if(!(rms>=.0015&&rms<=.18))return null;
  // Reject handling, drift and isolated impacts even when the global RMS looks plausible.
  for(let k=0;k<4;k++){
    const block=centered.slice(Math.floor(k*n/4),Math.floor((k+1)*n/4));
    const means=axes.map((_,j)=>block.reduce((s,v)=>s+v[j],0)/block.length);
    const local=Math.sqrt(block.reduce((s,v)=>s+v[0]**2+v[1]**2+v[2]**2,0)/block.length);
    if(Math.hypot(...means)>rms*.4||local<.55*rms||local>1.6*rms)return null;
  }
  let power=0, hz=0;
  for(let f=4;f<=Math.min(40,rate*.4);f+=.25){
    const a=[0,0,0],b=[0,0,0];
    for(let i=0;i<n;i++){
      const phase=2*Math.PI*f*(points[i].timestamp-start);
      const c=Math.cos(phase),s=Math.sin(phase);
      for(let j=0;j<3;j++){a[j]+=centered[i][j]*c;b[j]+=centered[i][j]*s;}
    }
    const p=2*(Math.hypot(...a)**2+Math.hypot(...b)**2)/(n*total);
    if(p>power){power=p;hz=f;}
  }
  if(power<.24)return null;
  return {rms,hz,rate:Math.round(rate),gravity};
}

export function motionChange(ref,now){
  if(!ref||!now)return "missing";
  if(Math.abs(ref.rate/now.rate-1)>.18 ||
     Math.hypot(...now.gravity.map((v,i)=>v-ref.gravity[i]))>.12)return "placement";
  const ratio=now.rms/ref.rms;
  if(Math.abs(now.hz-ref.hz)>Math.max(1.5,ref.hz*.15))return "frequency";
  if(ratio>=1.65 && now.rms-ref.rms>=.002)return "higher";
  if(ratio<=.6)return "lower";
  return ratio>1.35||ratio<.75?"uncertain":"similar";
}

export function motionExample(changed){
  return vibration(Array.from({length:400},(_,i)=>({
    timestamp:i/100,x:(changed ? .026 : .010)*Math.sin(2*Math.PI*12*i/100),y:0,z:1
  })));
}

export function assessment(part,ref,now,hi){
  const t=(en,h)=>hi?h:en;
  const sound=compareSound(ref,now), motion=motionChange(ref.motion,now.motion);
  const messages={
    missing:t("No comparable vibration. Sound only.","कंपन की तुलना नहीं हुई। केवल आवाज़।"),
    placement:t("Phone angle or sample rate changed. Repeat at the original spot.","फ़ोन का कोण या सैंपल दर बदली। उसी जगह दोहराएँ।"),
    frequency:t("Vibration frequency shifted. Check that speed and load match.","कंपन की आवृत्ति बदली। गति और लोड समान रखें।"),
    higher:t("Stronger vibration","कंपन बढ़ा"),
    lower:t("Weaker vibration. Check placement.","कंपन कम है। फ़ोन की जगह जाँचें।"),
    uncertain:t("Vibration change unclear","कंपन का बदलाव अस्पष्ट"),
    similar:t("Similar vibration","कंपन पहले जैसा")
  };
  const changed=sound.status==="changed", stronger=motion==="higher";
  const title=changed?t("Sound changed","आवाज़ बदली"):sound.status==="similar"?t("Similar sound","आवाज़ पहले जैसी"):t("Sound unclear","आवाज़ अस्पष्ट");
  const causes={
    guard:t("fan imbalance or a loose grille","पंखे का असंतुलन या ढीली जाली"),
    housing:t("bearing wear or loose motor mounts","बेयरिंग घिसना या मोटर का आधार ढीला होना"),
    flange:t("loose mounting or shaft misalignment","ढीले जोड़ या शाफ़्ट का गलत संरेखण"),
    belt:t("belt wear or pulley misalignment","बेल्ट घिसना या पुली का संरेखण बिगड़ना"),
    general:t("a loose mount, wear or imbalance","ढीला आधार, घिसाव या असंतुलन")
  };
  const evidence=changed&&stronger?t("Both signals changed.","दोनों संकेत बदले।"):
    changed||stronger?t("One signal stands out. Background noise or floor movement can interfere.","एक संकेत बदला है। आसपास का शोर या ज़मीन की हलचल असर डाल सकती है।"):"";
  const caution=t("A match cannot rule out faults.","समानता से खराबी को नकार नहीं सकते।");
  const advice=changed||stronger?
    evidence+" "+t("If repeated at the same speed and load, ask a mechanic about ","उसी गति और लोड पर दोबारा ऐसा हो तो मिस्त्री से जाँच कराएँ। संभावित कारण ")+causes[part]+".":caution;
  const fmt=m=>(1000*m.rms).toFixed(1)+" mg · "+m.hz.toFixed(2)+" Hz";
  const trend=ref.motion&&now.motion&&motion!=="placement"?"\n"+fmt(ref.motion)+" → "+fmt(now.motion):"";
  return [partNames[part][hi?1:0]+" · "+title+" ("+sound.score+"/100)",messages[motion]+trend,advice].join("\n");
}
