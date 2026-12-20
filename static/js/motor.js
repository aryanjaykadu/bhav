import {fingerprint,compareSound,example} from "./field.js";

import {identify,partNames,rememberView} from "./parts.js";
import {vibration,assessment,motionExample} from "./condition.js";

async function readPart(file,canvas,views){
  if(!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)||file.size>16*1024*1024)throw Error();
  const image=new Image(), url=URL.createObjectURL(file);
  try{
    image.src=url;
    await image.decode();
    const w=image.naturalWidth,h=image.naturalHeight,d=Math.min(w,h);
    if(d<64)throw Error();
    const ctx=canvas.getContext("2d");
    ctx.drawImage(image,(w-d)/2,(h-d)/2,d,d,0,0,64,64);
    return identify(ctx.getImageData(0,0,64,64).data,views);
  }finally{URL.revokeObjectURL(url);}
}

export function motor(root,hi){
  const l=(en,h)=>hi?h:en;
  root.innerHTML=`<div class="sound">
    <header><a href="#home">‹ ${l("Home","होम")}</a><span>BHAV / 02</span></header>
    <h1>${l("Motor check","मोटर जाँच")}</h1>
    <div class="types">${[l("Pump","पंप"),l("Tractor","ट्रैक्टर"),l("Other","अन्य")].map(x=>`<button>${x}</button>`).join("")}</div>
    <label>${l("Machine profile","मशीन प्रोफ़ाइल")}
      <select id="unitProfile">${[1,2,3].map(i=>`<option value="${i}">${l("Unit ","मशीन ")}${i}</option>`).join("")}</select>
    </label>
    <div class="part-box">
      <label for="part">${l("01   Identify part","01   पुर्ज़ा पहचानें")}</label>
      <p>${l("Machine off. Centre one visible part. Leave guards in place.","मशीन बंद हो तो एक बाहरी पुर्ज़ा बीच में रखें। सुरक्षा कवर न हटाएँ।")}</p>
      <div class="samples">
        <button id="camera">${l("Scan part","कैमरा")}</button><button id="library">${l("Choose photo","फ़ोटो चुनें")}</button>
        <input hidden type="file" id="capture" accept="image/*" capture="environment">
        <input hidden type="file" id="photo" accept="image/*">
      </div>
      <div id="match" role="status"></div><canvas width="64" height="64" hidden></canvas>
      <select id="part">${Object.entries(partNames).map(([id,text])=>`<option value="${id}">${text[hi?1:0]}</option>`).join("")}</select>
      <div id="confirm" hidden><button>${l("Confirm part","पक्का करें")}</button><button>${l("Cancel","रद्द करें")}</button></div>
      <button id="forget-view" hidden>${l("Forget view","फ़ोटो पैटर्न हटाएँ")}</button>
    </div>
    <article>
      <div class="stamp"></div>
      <div class="spectrum" aria-hidden="true"></div>
      <small>${l("Mint · reference　 Gold · new sound","हरा · सामान्य　 पीला · नई आवाज़")}</small>
      <h2 role="status"></h2>
      <p id="next"></p>
    </article>
    <p>${l("Lay the phone flat on the same dry, solid floor spot well away from machinery. Never on the machine. Keep speed and load the same. A sound match cannot certify safety.","फ़ोन मशीन से दूर उसी ठोस सूखी ज़मीन पर सपाट रखें। मशीन पर कभी न रखें। गति और लोड समान रखें। यह सुरक्षा का प्रमाण नहीं है।")}</p>
    <button id="listen"></button>
    <div class="samples"><button id="normal">${l("Demo · steady","डेमो · सामान्य")}</button><button id="change">${l("Demo · changed","डेमो · बदलाव")}</button></div>
    <button id="forget">${l("Delete reference","सामान्य आवाज़ हटाएँ")}</button>
    <p>${l("Only measurement summaries and confirmed edge patterns stay here. Choose the same unit for repeat readings. Scores measure change, not fault probability.","केवल माप और पुर्ज़े का पैटर्न इसी फ़ोन पर रहता है। हर मशीन की अलग प्रोफ़ाइल चुनें। अंक खराबी की संभावना नहीं बताते।")}</p>
  </div>`;
  const $=s=>root.querySelector(s), types=[...root.querySelectorAll(".types button")];
  const ui=$(".sound"), menu=$("#part"),canvas=$("canvas"), match=$("#match");
  let key,base,cancel,machine=0,part="general",candidate,views={};
  function lock(on,allowed=[]){
    ui.querySelectorAll("button,select").forEach(el=>el.disabled=on&&!allowed.includes(el));
  }
  const unit=()=>$("#unitProfile").value==="1"?"":"."+$("#unitProfile").value;
  const viewKey=()=>"bhav.views.v1."+machine+unit();
  function saveViews(){
    try{localStorage.setItem(viewKey(),JSON.stringify(views));}
    catch{match.textContent=l("Storage unavailable.","स्टोरेज उपलब्ध नहीं।");}
  }
  function clearPhoto(){
    candidate=null;canvas.hidden=true;canvas.width=64;
    $("#confirm").hidden=true;match.textContent="";lock(false);
  }
  $("#camera").onclick=()=>$("#capture").click();
  $("#library").onclick=()=>$("#photo").click();
  for(const input of [$("#capture"),$("#photo")])input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    input.value="";lock(true);
    match.textContent=l("Analysing locally…","फ़ोन पर जाँच जारी…");
    try{
      candidate=await readPart(file,canvas,views);
      if(!ui.isConnected)return;
      if(!candidate)throw Error();
      menu.value=candidate.part||"general";
      match.textContent=(candidate.part?(candidate.personal?l("Saved view","पुरानी पहचान"):l("Possible match","संभावित पहचान"))+" · "+partNames[candidate.part][hi?1:0]:l("Unsure. Select a part.","पहचान स्पष्ट नहीं। पुर्ज़ा चुनें।"))+
        l(" Confirm or correct to remember its pattern."," पैटर्न सेव करने के लिए पहचान पक्की करें या बदलें।");
      canvas.hidden=false;$("#confirm").hidden=false;
      lock(true,[menu,...ui.querySelectorAll("#confirm button")]);
    }catch{if(ui.isConnected){clearPhoto();match.textContent=l("Try a clearer, centred JPEG.","साफ़ JPEG फ़ोटो फिर लें।");}}
  };
  $("#confirm button").onclick=()=>{
    part=menu.value;
    if(part!=="general")views[part]=rememberView(views[part],candidate.vector);
    clearPhoto();saveViews();ready(machine);
  };
  $("#confirm button:last-child").onclick=()=>{clearPhoto();menu.value=part;};
  $("#forget-view").onclick=()=>{delete views[part];saveViews();ready(machine);};
  menu.onchange=()=>{if(!candidate){part=menu.value;match.textContent="";ready(machine);}};
  function paint(a,b,tag,title,next){
    $(".stamp").textContent=tag;
    $("h2").textContent=title;
    $("#next").textContent=next;
    $(".spectrum").innerHTML=Array.from({length:14},(_,i)=>
      `<i style="height:${4+95*(a?.bands[i]||0)}%"></i>${b?`<b style="height:${4+95*b.bands[i]}%"></b>`:""}`).join("");
  }
  function ready(i){
    types.forEach((el,j)=>el.setAttribute("aria-pressed",String(i===j)));
    machine=i;
    key="bhav.motor.v1."+i+unit()+(part==="general"?"":"."+part);
    menu.value=part;
    try{views=JSON.parse(localStorage.getItem(viewKey()))||{};}catch{views={};}
    $("#forget-view").hidden=!views[part];
    try{base=JSON.parse(localStorage.getItem(key));}catch{base=null;}
    $("#forget").hidden=!base;
    $("#listen").textContent=base?l("Compare both · 4 s","दोनों जाँचें · 4 सेकंड"):l("Save normal run · 4 s","सामान्य नमूना लें · 4 सेकंड");
    paint(base,null,base?new Date(base.at).toLocaleDateString():l("ON DEVICE","ऑफ़लाइन"),
      base?l("Reference saved","सामान्य आवाज़ सेव हुई"):l("What’s normal?","सामान्य आवाज़ कैसी है?"),
      base?(base.motion?l("Reference vibration","सामान्य कंपन")+" · "+(base.motion.rms*1000).toFixed(1)+" mg · "+base.motion.hz+" Hz":
      l("Sound only. Delete and retake to add vibration.","केवल आवाज़। कंपन जोड़ने के लिए नमूना फिर लें।")):l("Start with a machine you know is running normally.","पहले सही चलती मशीन की आवाज़ सेव करें।"));
  }
  function result(a,b,demo){
    const {score}=compareSound(a,b);
    const lines=assessment(part,a,b,hi).split("\n");
    paint(a,b,demo?l("SIMULATED SIGNAL","डेमो"):l("ON DEVICE","फ़ोन पर"),
      score+" / 100 · "+l("Sound change","आवाज़ में बदलाव"),lines.join("\n"));
  }
  $("#unitProfile").onchange=()=>{part="general";clearPhoto();ready(machine);};
  types.forEach((el,i)=>el.onclick=()=>{part="general";clearPhoto();ready(i);});
  const demo=changed=>({...example(changed),motion:motionExample(changed)});
  $("#normal").onclick=()=>result(demo(false),demo(false),true);
  $("#change").onclick=()=>result(demo(false),demo(true),true);
  $("#forget").onclick=()=>{try{localStorage.removeItem(key);ready(machine);}catch{match.textContent=l("Storage unavailable.","स्टोरेज उपलब्ध नहीं।");}};
  ready(0);
  const leave=()=>cancel?.();
  const hide=()=>{if(document.hidden)leave();};
  $("#listen").onclick=async()=>{
    if(cancel){cancel();return;}
    let ctx,stream,source,processor,done=false,wake=()=>{};
    const btn=$("#listen"),i=machine, samples=[];
    const motion=e=>{
      const a=e.accelerationIncludingGravity;
      if(samples.length<1050&&a&&[a.x,a.y,a.z].every(Number.isFinite)){
        samples.push({timestamp:e.timeStamp/1000,x:a.x/9.80665,y:a.y/9.80665,z:a.z/9.80665});
      }
    };
    const enable=()=>lock(false);
    const stop=()=>{
      removeEventListener("devicemotion",motion);
      stream?.getTracks().forEach(t=>t.stop());
      source?.disconnect();processor?.disconnect();
      if(ctx&&ctx.state!=="closed")ctx.close().catch(()=>{});
    };
    cancel=()=>{done=true;stop();wake();};
    addEventListener("pagehide",leave);document.addEventListener("visibilitychange",hide);
    lock(true,[btn]);
    btn.textContent=l("Cancel","रद्द करें");
    try{
      ctx=new AudioContext();
      const resumed=ctx.resume();
      let allowed=true;
      try{
        if(window.DeviceMotionEvent?.requestPermission)allowed=await DeviceMotionEvent.requestPermission()==="granted";
      }catch{allowed=false;}
      await resumed;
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
      if(allowed)addEventListener("devicemotion",motion);
      source.connect(processor);processor.connect(ctx.destination);
      paint(base,null,l("MICROPHONE","माइक"),l("Listening…","सुन रहे हैं…"),l("Keep the phone still.","फ़ोन स्थिर रखें।"));
      await new Promise(resolve=>{wake=resolve;setTimeout(resolve,5200);});
      if(done)return;
      const print=fingerprint(data.subarray(0,n),rate);
      const b=print&&{...print,motion:vibration(samples)};
      ready(i);
      if(!b)paint(base,null,l("RETRY","फिर जाँचें"),l("No steady signal","आवाज़ साफ़ नहीं है"),l("Avoid voices, wind and distortion.","बातचीत और हवा से दूर दोहराएँ।"));
      else if(base)result(base,b,false);
      else{localStorage.setItem(key,JSON.stringify(b));ready(i);}
    }catch{
      if(!done){ready(i);$("h2").textContent=l("Check microphone and storage permissions","माइक और स्टोरेज की अनुमति जाँचें");}
    }finally{
      const cancelled=done;done=true;stop();enable();if(cancelled&&ui.isConnected)ready(i);
      cancel=null;removeEventListener("pagehide",leave);document.removeEventListener("visibilitychange",hide);
    }
  };
  return leave;
}
