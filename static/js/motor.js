import {fingerprint,compareSound,example} from "./field.js";

export function motor(root,hi){
  const l=(en,h)=>hi?h:en;
  root.innerHTML=`<div class="sound">
    <header><a href="#home">‹ ${l("Home","होम")}</a><span>BHAV / 02</span></header>
    <h1>${l("Motor check","मोटर जाँच")}</h1>
    <div class="types">${[l("Pump","पंप"),l("Tractor","ट्रैक्टर"),l("Other","अन्य")].map(x=>`<button>${x}</button>`).join("")}</div>
    <article>
      <div class="stamp"></div>
      <div class="spectrum" aria-hidden="true"></div>
      <small>${l("Mint · reference　 Gold · new sound","हरा · सामान्य　 पीला · नई आवाज़")}</small>
      <h2 role="status"></h2>
      <p id="next"></p>
    </article>
    <p>${l("Stay clear of moving parts. Never touch the machine. Use the same phone, distance and load. This cannot certify safety.","मशीन से दूरी रखें। चलते हिस्से न छुएँ। हर बार वही फ़ोन, दूरी और लोड रखें। यह सुरक्षा का प्रमाण नहीं है।")}</p>
    <button id="listen"></button>
    <div class="samples"><button id="normal">${l("Demo · steady","डेमो · सामान्य")}</button><button id="change">${l("Demo · changed","डेमो · बदलाव")}</button></div>
    <button id="forget">${l("Delete reference","सामान्य आवाज़ हटाएँ")}</button>
    <p>${l("Only the sound pattern stays on this device. No audio is saved or uploaded. The change score is not a fault probability.","इस फ़ोन में केवल आवाज़ का पैटर्न रहता है। रिकॉर्डिंग न सेव होती है न भेजी जाती है। अंक खराबी की संभावना नहीं बताते।")}</p>
  </div>`;
  const $=s=>root.querySelector(s), types=[...root.querySelectorAll(".types button")];
  let key,base,cancel;
  function paint(a,b,tag,title,next){
    $(".stamp").textContent=tag;
    $("h2").textContent=title;
    $("#next").textContent=next;
    $(".spectrum").innerHTML=Array.from({length:14},(_,i)=>
      `<i style="height:${4+95*(a?.bands[i]||0)}%"></i>${b?`<b style="height:${4+95*b.bands[i]}%"></b>`:""}`).join("");
  }
  function ready(i){
    types.forEach((el,j)=>el.setAttribute("aria-pressed",String(i===j)));
    key="bhav.motor.v1."+i;
    try{base=JSON.parse(localStorage.getItem(key));}catch{base=null;}
    $("#forget").hidden=!base;
    $("#listen").textContent=base?l("Compare sound · 4 s","आवाज़ जाँचें · 4 सेकंड"):l("Save normal sound · 4 s","सामान्य आवाज़ सेव करें · 4 सेकंड");
    paint(base,null,base?new Date(base.at).toLocaleDateString():l("ON DEVICE","ऑफ़लाइन"),
      base?l("Reference saved","सामान्य आवाज़ सेव हुई"):l("What’s normal?","सामान्य आवाज़ कैसी है?"),
      base?l("Record the same machine again to measure change.","बदलाव जाँचने के लिए उसी मशीन की आवाज़ फिर लें।"):l("Start with a machine you know is running normally.","पहले सही चलती मशीन की आवाज़ सेव करें।"));
  }
  function result(a,b,demo){
    const {score,status}=compareSound(a,b);
    paint(a,b,demo?l("SIMULATED SIGNAL","डेमो"):l("MICROPHONE","माइक"),score+" / 100 · "+l("Sound change","आवाज़ में बदलाव"),
      status==="changed"?l("Different sound. Repeat under the same load. If it persists, ask a mechanic.","आवाज़ बदली है। उसी लोड पर दोहराएँ। फिर भी अंतर हो तो मिस्त्री से पूछें।"):
      status==="similar"?l("Similar to reference. A fault may still be present.","पहले जैसी आवाज़। खराबी फिर भी हो सकती है।"):l("Unclear. Try again.","स्पष्ट नहीं। फिर जाँचें।"));
  }
  types.forEach((el,i)=>el.onclick=()=>ready(i));
  $("#normal").onclick=()=>result(example(false),example(false),true);
  $("#change").onclick=()=>result(example(false),example(true),true);
  $("#forget").onclick=()=>{localStorage.removeItem(key);ready(+key.slice(-1));};
  ready(0);
  const leave=()=>cancel?.();
  const hide=()=>{if(document.hidden)leave();};
  $("#listen").onclick=async()=>{
    if(cancel){cancel();return;}
    let ctx,stream,source,processor,done=false,wake=()=>{};
    const ui=$(".sound"),btn=$("#listen"),i=+key.slice(-1);
    const enable=()=>{ui.querySelectorAll("button").forEach(b=>b.disabled=false);};
    const stop=()=>{
      stream?.getTracks().forEach(t=>t.stop());
      source?.disconnect();processor?.disconnect();
      if(ctx&&ctx.state!=="closed")ctx.close().catch(()=>{});
    };
    cancel=()=>{done=true;stop();wake();};
    addEventListener("pagehide",leave);document.addEventListener("visibilitychange",hide);
    ui.querySelectorAll("button").forEach(b=>b.disabled=b!==btn);
    btn.textContent=l("Cancel","रद्द करें");
    try{
      ctx=new AudioContext();
      await ctx.resume();
      if(done)return;
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(done)return;
      const rate=ctx.sampleRate,data=new Float32Array(rate*4);
      let n=0;
      source=ctx.createMediaStreamSource(stream);
      processor=ctx.createScriptProcessor(4096,1,1);
      processor.onaudioprocess=e=>{
        if(done)return;
        const audio=e.inputBuffer.getChannelData(0).subarray(0,data.length-n);
        data.set(audio,n);n+=audio.length;
        btn.textContent=l("Cancel · ","रद्द करें · ")+Math.ceil((data.length-n)/rate)+" s";
        if(n===data.length)wake();
      };
      source.connect(processor);processor.connect(ctx.destination);
      paint(base,null,l("MICROPHONE","माइक"),l("Listening…","सुन रहे हैं…"),l("Keep the phone still.","फ़ोन स्थिर रखें।"));
      await new Promise(resolve=>{wake=resolve;setTimeout(resolve,5200);});
      if(done)return;
      const b=fingerprint(data.subarray(0,n),rate);
      ready(i);
      if(!b)paint(base,null,l("RETRY","फिर जाँचें"),l("No steady signal","आवाज़ साफ़ नहीं है"),l("Avoid voices, wind and distortion.","बातचीत और हवा से दूर दोहराएँ।"));
      else if(base)result(base,b,false);
      else{localStorage.setItem(key,JSON.stringify(b));ready(i);}
    }catch{
      if(!done){ready(i);$("h2").textContent=l("Check microphone and storage permissions","माइक और स्टोरेज की अनुमति जाँचें");}
    }finally{
      done=done||!ui.isConnected;stop();enable();if(done&&ui.isConnected)ready(i);
      cancel=null;removeEventListener("pagehide",leave);document.removeEventListener("visibilitychange",hide);
    }
  };
  return leave;
}
