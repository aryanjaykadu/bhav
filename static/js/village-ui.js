import {validateRoadPack} from "./roads.js";
import {loadVillage,bulletinQR,readBulletinQR,newBulletin,meshPacket,mergePacket,visibleMesh,routeDefaults,roadRouteDefaults,routeForPack,routeWithBulletin,optimizeRoutes,parseLedger,newLedger,financeDefaults,financeSummary,villageText} from "./village.js";
import {esc,inr} from "./ui.js";

export function villageScreen(root,settings){
  const hi=settings.lang==="hi",w=villageText(hi),slot="bhav.village.v1",packSlot="bhav.roadpack.v1";
  let state=loadVillage(null),customPack;
  try{const raw=localStorage.getItem(packSlot);if(raw)customPack=validateRoadPack(raw);}catch{}
  try{const saved=JSON.parse(localStorage.getItem(slot));if(saved)state=loadVillage(saved,Date.now(),customPack);}catch{}
  let tab=0,pending=null,notice="";
  const defaults={side:"sell",crop:settings.crop||"Potato",district:settings.district||"Kannuj",qty:"20",price:"800"};
  let draft={...defaults},packet="",entry="",qr="";
  const host=document.createElement("section");
  host.className="pilot village";
  root.replaceChildren(host);
  const patch=next=>{
    try{localStorage.setItem(slot,JSON.stringify(next));state=next;return true;}
    catch{notice=w.error;return false;}
  };
  const field=(key,label,value,type="text")=>`<label>${esc(label)}<input data-field="${esc(key)}" type="${type}" value="${esc(value)}" maxlength="48"></label>`;
  const money=n=>inr(n);
  function draw(){
    const title=[w.mesh,w.route,w.money][tab];
    host.innerHTML=`<div class="pilot-head"><a href="#home">‹ ${w.back}</a></div>
      <div class="pilot-hero"><h1>${w.title}</h1><p>${w.sub}</p></div>
      <nav class="pilot-nav">${[w.mesh,w.route,w.money].map((label,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${label}</button>`).join("")}</nav>
      <h2>${title}</h2><section id="villageBody"></section><p role="status">${esc(notice)}</p>`;
    const body=host.querySelector("#villageBody");
    if(tab===0){
      const rows=visibleMesh(state.mesh);
      body.innerHTML=`<p>${w.meshNote}</p><div class="village-fields">
      <label>${w.sale} / ${w.buy}<select data-field="side"><option value="sell" ${draft.side==="sell"?"selected":""}>${w.sale}</option><option value="buy" ${draft.side==="buy"?"selected":""}>${w.buy}</option></select></label>
      ${field("crop",w.crop,draft.crop)}${field("district",w.district,draft.district)}
      ${field("qty",w.qty,draft.qty,"number")}${field("price",w.price,draft.price,"number")}</div>
      <button data-action="bulletin">${w.post}</button><button data-action="share">${w.share}</button>
      <button data-action="qr" ${rows.length?"":"disabled"}>${w.qr}</button><button data-action="scan">${w.scan}</button>
      <input type="file" id="villageScan" accept="image/*" capture="environment" hidden>
      ${qr?`<div class="village-qr">${qr}<p>${w.qrNote}</p></div>`:""}
      <label class="village-packet">${w.packet}<textarea data-field="packet" maxlength="24000">${esc(packet)}</textarea></label>
      <button data-action="import">${w.import}</button>
      ${rows.map(r=>`<article><h2>${esc(r.crop)} · ${r.qty} q · ${money(r.price)}/q</h2><p>${r.side==="sell"?w.sale:w.buy} · ${esc(r.district)} · ${new Date(r.created).toLocaleDateString()}</p><button data-action="qr" data-id="${esc(r.id)}">${w.qr}</button>${r.side==="sell"?`<button data-action="route-mesh" data-id="${esc(r.id)}">${w.useRoute}</button>`:""}<button data-action="delete-mesh" data-id="${esc(r.id)}">${w.clear}</button></article>`).join("")||`<p>${w.empty}</p>`}`;
    }else if(tab===1){
      const r=state.route,p=optimizeRoutes(r,customPack);
      body.innerHTML=`<button data-action="road-mode">${w.roadMode}</button><button data-action="estimate-mode">${w.estimateMode}</button><button data-action="import-road">${w.importRoad}</button><input id="roadFile" type="file" accept=".json,application/json" hidden>${customPack?`<button data-action="custom-road">${w.customRoad} · ${esc(customPack.name)}</button>`:""}<p>${r.mode==="road"?w.roadNote:w.routeNote}</p><div class="village-fields">${r.mode==="road"?field("depotLat",w.depotLat,r.depotLat)+field("depotLon",w.depotLon,r.depotLon):""}${field("capacity",w.cap,r.capacity,"number")}${field("perKm",w.km,r.perKm,"number")}${field("dispatch",w.dispatch,r.dispatch,"number")}${r.mode==="road"?"":field("factor",w.factor,r.factor,"number")}</div>
      ${r.stops.map((s,i)=>`<article><h2>${w.stop} ${i+1}</h2><div class="village-fields">${field("stop:"+i+":name",w.name,s.name)}${field("stop:"+i+":x",r.mode==="road"?w.lat:w.x,s.x,r.mode==="road"?"text":"number")}${field("stop:"+i+":y",r.mode==="road"?w.lon:w.y,s.y,r.mode==="road"?"text":"number")}${field("stop:"+i+":qty",w.qty,s.qty,"number")}</div><button data-action="remove-stop" data-id="${i}">${w.clear}</button></article>`).join("")}
      ${r.stops.length<6?`<button data-action="add-stop">${w.addStop}</button>`:""}<button data-action="route">${hi?"योजना बनाएँ":"Calculate & save"}</button>
      <section id="routeResult">${p?routeResult(p):`<p>${r.mode==="road"?w.roadError:w.error}</p>`}</section>${p?`<button data-action="route-ledger">${w.routeLedger}</button>`:""}`;
    }else{
      const f=state.finance,p=financeSummary(state.ledger,f);
      body.innerHTML=`<p>${w.financeNote}</p><div class="village-fields">${field("cash",w.cash,f.cash,"number")}${field("due",w.due,f.due,"number")}${field("future",w.future,f.future,"number")}${field("yieldQty",w.yieldQty,f.yieldQty,"number")}</div>
      <button data-action="finance">${hi?"हिसाब बनाएँ":"Calculate & save"}</button><section>${p?financeResult(p):`<p>${w.error}</p>`}</section>
      ${field("entry",w.entry,entry)}<small>${w.example}</small><button data-action="review">${w.review}</button>
      ${pending?`<article><h2>${pending.kind==="income"?w.income:w.expense} · ${money(pending.amount)}</h2><p>${esc(pending.note)} · ${esc(w.categoryNames[pending.category]||pending.category)}</p><button data-action="save-entry">${w.add}</button></article>`:""}
      ${state.ledger.slice().reverse().map(r=>`<article><h2>${r.kind==="income"?"+":"−"}${money(r.amount)}</h2><p>${esc(r.note)} · ${new Date(r.created).toLocaleDateString()}</p><button data-action="delete-ledger" data-id="${esc(r.id)}">${w.clear}</button></article>`).join("")||`<p>${w.empty}</p>`}`;
    }
  }
  function routeResult(p){
    return `<article><h2>${w.saving} ${money(p.saving)}</h2><p>${w.routeCost} ${money(p.cost)} · ${w.separate} ${money(p.standalone)}</p>
    ${p.trips.map((r,i)=>`<p>${i+1}. Depot → ${r.path.map(s=>esc(s.name)).join(" → ")} → Depot · ${r.qty} q · ${r.km.toFixed(1)} km · ${money(r.cost)}</p>`).join("")}
    <p>${w.shares} · ${p.shares.map(s=>esc(s.name)+" "+money(s.cost)).join(" · ")}</p>${p.roadSvg?`<div class="village-qr">${p.roadSvg}<p><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a> · ${p.roadDate.slice(0,10)} · ${hi?"अधिकतम सड़क दूरी":"Max access offset"} ${p.accessMeters} m</p></div>`:""}</article>`;
  }
  function financeResult(p){
    return `<article><h2>${w.balance} ${money(p.balance)}</h2><p>${w.income} ${money(p.income)} · ${w.expense} ${money(p.expenses)}</p><p>${w.projected} ${money(p.projected)}</p><p>${w.breakEven} ${money(p.breakEven)} · ${w.gap} ${money(p.gap)}</p><button data-action="read">${w.read}</button></article>`;
  }
  host.onchange=async e=>{
    if(e.target.id==="roadFile"){
      const file=e.target.files[0];if(!file)return;
      try{if(file.size>1500000)throw Error();const raw=await file.text();const pack=validateRoadPack(raw);const next=routeForPack(state.route,pack);localStorage.setItem(packSlot,raw);customPack=pack;state.route=next;notice=w.saved;}catch{notice=w.error;}
      draw();return;
    }
    if(e.target.id!=="villageScan")return;
    const file=e.target.files[0];if(!file)return;
    const url=URL.createObjectURL(file);
    try{
      if(file.size>12*1024*1024)throw Error("size");
      const image=new Image();image.src=url;await image.decode();
      const ratio=Math.min(1,1024/Math.max(image.width,image.height));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
      const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const received=readBulletinQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
      if(patch({...state,mesh:mergePacket(state.mesh,received).rows}))notice=w.saved;
    }catch{notice=w.error;}finally{URL.revokeObjectURL(url);draw();}
  };
  host.oninput=e=>{
    const k=e.target.dataset.field;if(!k)return;
    const v=e.target.value;
    if(tab===0){if(k==="packet")packet=v;else draft[k]=v;}
    else if(tab===1){if(k.startsWith("stop:")){const [,i,prop]=k.split(":");state.route.stops[+i][prop]=v;}else state.route[k]=v;}
    else if(k==="entry"){entry=v;pending=null;host.querySelector('[data-action="save-entry"]')?.closest("article")?.remove();}
    else state.finance[k]=v;
  };
  host.onclick=async e=>{
    const button=e.target.closest("button");if(!button)return;
    if(button.dataset.tab!==undefined){tab=+button.dataset.tab;notice="";qr="";draw();return;}
    const action=button.dataset.action;notice="";
    try{
      if(action==="import-road"){host.querySelector("#roadFile").click();return;}
      if(action==="custom-road"){if(customPack&&confirm(hi?"उदाहरण लोड करें?":"Load imported road map?"))state.route=routeForPack(state.route,customPack);}
      else if(action==="scan"){host.querySelector("#villageScan").click();return;}
      if(action==="qr"){const rows=visibleMesh(state.mesh);qr=bulletinQR(button.dataset.id?rows.find(r=>r.id===button.dataset.id):rows[0]);}
      else if(action==="road-mode"||action==="estimate-mode"){if(confirm(hi?"उदाहरण लोड करें?":"Load this route example?"))state.route=JSON.parse(JSON.stringify(action==="road-mode"?roadRouteDefaults:routeDefaults));}
      else if(action==="route-mesh"){state.route=routeWithBulletin(state.route,visibleMesh(state.mesh).find(r=>r.id===button.dataset.id));tab=1;notice=w.routeFromMesh;}
      else if(action==="add-stop"){if(state.route.stops.length<6)state.route={...state.route,stops:[...state.route.stops,{name:"",x:"",y:"",qty:""}]};}
      else if(action==="remove-stop"){state.route={...state.route,stops:state.route.stops.filter((_,i)=>i!==+button.dataset.id)};}
      else if(action==="route-ledger"){const result=optimizeRoutes(state.route,customPack);if(!result)throw Error();entry="freight "+result.cost;pending=parseLedger(entry);tab=2;}
      else if(action==="bulletin"){
        const row=newBulletin(draft);
        if(patch({...state,mesh:visibleMesh([row,...state.mesh])})){notice=w.saved;qr="";}
      }else if(action==="share"){
        packet=meshPacket(state.mesh);
        if(navigator.share){await navigator.share({text:packet});}
        else if(navigator.clipboard)await navigator.clipboard.writeText(packet);
      }else if(action==="import"){
        const result=mergePacket(state.mesh,packet);
        if(patch({...state,mesh:result.rows})){notice=w.imported+" · "+result.added;packet="";}
      }else if(action==="delete-mesh"){
        if(confirm(w.clear)){patch({...state,mesh:state.mesh.filter(r=>r.id!==button.dataset.id)});qr="";}
      }else if(action==="route"||action==="finance"){
        if((action==="route"?optimizeRoutes(state.route,customPack):financeSummary(state.ledger,state.finance))&&patch(state))notice=w.saved;
        else notice=w.error;
      }else if(action==="review"){pending=parseLedger(entry);if(!pending)notice=w.error;}
      else if(action==="save-entry"&&pending){
        if(state.ledger.length>=500)throw Error("full");
        if(patch({...state,ledger:[...state.ledger,newLedger(pending)]})){notice=w.saved;pending=null;entry="";}
      }else if(action==="delete-ledger"){
        if(confirm(w.clear))patch({...state,ledger:state.ledger.filter(r=>r.id!==button.dataset.id)});
      }else if(action==="read"){
        const p=financeSummary(state.ledger,state.finance);
        if(!p||!window.speechSynthesis)throw Error();
        const utterance=new SpeechSynthesisUtterance(w.balance+" "+money(p.balance)+". "+w.projected+" "+money(p.projected));
        utterance.lang=hi?"hi-IN":"en-IN";speechSynthesis.speak(utterance);
      }
    }catch(err){if(err.name!=="AbortError")notice=w.error;}
    draw();
    if(action==="qr")host.querySelector(".village-qr")?.scrollIntoView({block:"center"});
  };
  draw();
}
