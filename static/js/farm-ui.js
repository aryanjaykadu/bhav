import {farmDefaults,farmView,farmMath,surfaceGrade,potatoScreen} from "./farm.js";
import {esc} from "./ui.js";

export function farmScreen(root,meta,s,api){
  const hi=s.lang==="hi",t=(a,b)=>hi?b:a;
  const crop=s.crop||"Potato",district=s.district||"Kannuj";
  const name=(obj,value)=>(hi?obj?.hi:obj?.name)||value;
  const place=name(meta.crops.find(x=>x.name===crop),crop)+" · "+name(meta.districts.find(x=>x.key===district),district);
  const key="farm.3."+district+"."+crop;
  let d={...farmDefaults},tab=0,scan=null,preview="",history=[],seq=0;
  try{
    const r=JSON.parse(localStorage.getItem(key));
    if(r&&farmMath(r.d)){
      d=r.d;scan=r.scan;
      if(/^data:image\/jpeg;base64,/.test(r.preview))preview=r.preview;
    }
  }catch{}
  const section=document.createElement("section");
  section.className="pilot";
  root.replaceChildren(section);
  const $=sel=>section.querySelector(sel);
  const view=()=>farmView(d,hi,place,crop,history,meta.data_end,scan);
  const initial=view();
  section.innerHTML=`<div class="pilot-head"><a href="#home">‹ ${t("Home","होम")}</a>
    <a href="#motor">${t("Motor profiles","मशीन प्रोफ़ाइल")} ↗</a></div>
    <div class="pilot-hero"><small>BHAV　/　3.0</small><h1>${t("Farm Autopilot","खेत साथी")}</h1>
    <strong>${esc(place)}</strong><p>${initial.note}</p></div>
    <div class="pilot-nav">${initial.tabs.map((x,i)=>`<button data-panel="${i}">${x}</button>`).join("")}</div>
    <div id="pilotCards" aria-live="polite"></div>
    <div id="sampleBox" hidden>
      <p>${t("Fill the centre with one sample in even light. Save keeps a tiny photo. Sharing sends text only.","समान रोशनी में बीच में एक नमूना रखें। छोटी फ़ोटो सेव होगी। केवल विवरण साझा होगा।")}</p>
      <img width="80" height="80" alt="${t("Sample","नमूना")}" hidden>
      <button id="sampleCamera">${t("Camera","कैमरा")}</button><button id="sampleFile">${t("Choose photo","फ़ोटो चुनें")}</button>
      <input type="file" id="pilotCamera" accept="image/*" capture="environment" hidden>
      <input type="file" id="pilotFile" accept="image/*" hidden>
      <button id="clearPhoto">${t("Clear photo","फ़ोटो हटाएँ")}</button>
    </div>
    <div id="pilotInputs"></div>
    <div class="pilot-foot"><button id="savePilot">${t("Save plan locally","फ़ोन पर सेव करें")}</button>
      <button id="sendPilot">${t("Share text","साझा करें")}</button>
      <button id="clearPilot">${t("Clear saved plan & reset","सेव योजना हटाएँ")}</button></div>
    <p id="pilotNotice" role="status"></p>`;
  const say=x=>$("#pilotNotice").textContent=x;
  function paint(){
    const v=view();
    $("#pilotCards").innerHTML=v.cards[tab].map(lines=>`<article><h2>${esc(lines[0])}</h2>${lines.slice(1).map(x=>"<p>"+esc(x)+"</p>").join("")}</article>`).join("");
    $("#savePilot").hidden=!v.passport||!tab;
    $("#sendPilot").hidden=!(tab===1?v.message:tab===4&&v.passport);
    $("#sampleBox img").hidden=$("#clearPhoto").hidden=!preview;
    if(preview)$("#sampleBox img").src=preview;
    else $("#sampleBox img").removeAttribute("src");
  }
  function panel(i){
    tab=i;say("");
    section.querySelectorAll("[data-panel]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.panel===tab)));
    $("#sampleBox").hidden=tab!==4;
    $("#pilotInputs").innerHTML=initial.keys[tab].map(index=>{
      const [k,label]=initial.fields[index];
      return `<label>${label}<input inputmode="numeric" maxlength="7" name="${k}" value="${esc(d[k])}"></label>`;
    }).join("");
    paint();
  }
  section.querySelectorAll("[data-panel]").forEach(b=>b.onclick=()=>panel(+b.dataset.panel));
  $("#pilotInputs").oninput=e=>{d[e.target.name]=e.target.value;say("");paint();};
  const failed=t("Could not finish. Check permissions.","अनुमति जाँचें।");
  $("#savePilot").onclick=()=>{
    try{localStorage.setItem(key,JSON.stringify({d,scan,preview}));say(t("Saved locally","फ़ोन पर सेव हुआ"));}
    catch{say(failed);}
  };
  $("#clearPilot").onclick=()=>{
    try{
      localStorage.removeItem(key);seq++;scan=null;preview="";d={...farmDefaults};panel(tab);
      say(t("Example restored","उदाहरण वापस"));
    }catch{say(failed);}
  };
  $("#sendPilot").onclick=async()=>{
    const v=view(),text=tab===4?v.passport:v.message;
    if(!text)return;
    try{
      if(navigator.share)await navigator.share({text});
      else{await navigator.clipboard.writeText(text);say(t("Copied","कॉपी हुआ"));}
    }catch(e){if(e.name!=="AbortError")say(text);}
  };
  $("#clearPhoto").onclick=()=>{seq++;scan=null;preview="";say("");paint();};
  for(const suffix of ["Camera","File"]){
    const input=$("#pilot"+suffix);
    $("#sample"+suffix).onclick=()=>input.click();
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      input.value="";
      const token=++seq,url=URL.createObjectURL(file);
      try{
        if(file.size>12*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))throw Error();
        const image=new Image();image.src=url;await image.decode();
        if(token!==seq)return;
        const w=image.naturalWidth,h=image.naturalHeight,size=Math.min(w,h);
        if(size<64)throw Error();
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=64;
        const ctx=canvas.getContext("2d");
        ctx.drawImage(image,(w-size)/2,(h-size)/2,size,size,0,0,64,64);
        const result=surfaceGrade(ctx.getImageData(0,0,64,64).data);
        if(!result)throw Error();
        scan={...result,potato:crop==="Potato"?potatoScreen(ctx.getImageData(0,0,64,64).data):null,date:new Date().toISOString().slice(0,10)};
        preview=canvas.toDataURL("image/jpeg",.9);say("");
      }catch{
        if(token!==seq)return;
        scan=null;preview="";say(t("Use a clear photo in even light, up to 12 MB.","साफ़ रोशनी में 12 MB तक की फ़ोटो लें।"));
      }finally{URL.revokeObjectURL(url);paint();}
    };
  }
  panel(0);
  api("/api/pulse?"+new URLSearchParams({district,commodity:crop})).then(r=>{
    history=r.history;paint();
  }).catch(()=>{});
}
