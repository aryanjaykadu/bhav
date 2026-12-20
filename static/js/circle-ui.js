import {downside,riskText} from "./risk.js";
import {planLots,planCopy,circleText,localBoard,visibleLots,listingText,validLot,priceCheck} from "./circle.js";
import {badgeArt} from "./pastel.js";
import {esc,inr} from "./ui.js";

export function circle(root,meta,s,api){
  const hi=s.lang==="hi",w=circleText(hi),online=!!meta.circle;
  const host=document.createElement("section");
  host.className="circle fade-in";
  root.replaceChildren(host);
  const options=(rows,key,selected)=>rows.map(r=>`<option value="${esc(r[key])}" ${r[key]===selected?"selected":""}>${esc(hi?r.hi:r.name)}</option>`).join("");
  const crops=options(meta.crops,"name",s.crop||"Potato"),districts=options(meta.districts,"key",s.district||"Kannuj");
  const filters=[["all",w.all],["sell",w.sell],["buy",w.buy],["mine",w.mine]];
  host.innerHTML=`<header><a href="#home">‹ ${w.back}</a><button id="refreshLots">${w.refresh} ↻</button></header>
    <div class="circle-hero"><div><h1>${w.title}</h1>${w.intro}</div>${badgeArt(true)}</div>
    <p>${online?w.online:w.local}</p>
    <button class="post-toggle">${w.newPost} ＋</button>
    <form id="lotForm" hidden>
      <label>${w.sell} / ${w.buy}<select name="side"><option value="sell">${w.sell}</option><option value="buy">${w.buy}</option></select></label>
      <label>${w.district}<select name="district">${districts}</select></label>
      <label>${w.crop}<select name="crop">${crops}</select></label>
      <label>${w.qty}<input required name="qty" type="number" min="1" max="10000" value="${esc(s.qty||50)}"></label>
      <label>${w.price}<input required name="price" type="number" min="1" max="99999"></label>
      <section id="tradePlan" hidden aria-live="polite"></section>
      <div id="priceCheck" role="status" hidden></div>
      <button>${online?w.publish:w.draft}</button>
    </form>
    <div class="lot-tabs">${filters.map(([id,text])=>`<button data-filter="${id}">${text}</button>`).join("")}</div>
    <div class="lot-filters">
      <select id="area" aria-label="${w.district}"><option value="">${w.district} · ${w.all}</option>${options(meta.districts,"key","")}</select>
      <select id="product" aria-label="${w.crop}"><option value="">${w.crop} · ${w.all}</option>${options(meta.crops,"name","")}</select>
    </div>
    <p role="status" id="lotStatus"></p><div id="lots"></div>
    <p>${online?w.hint+" ":""}${w.safety}</p>`;
  const $=s=>host.querySelector(s),list=$("#lots"),form=$("#lotForm"),status=$("#lotStatus");
  let items=[],filter="all",busy=false;
  const label=(arr,k,v)=>{const a=arr.find(x=>x[k]===v);return (hi?a?.hi:a?.name)||v;};
  const crop=r=>label(meta.crops,"name",r.crop),district=r=>label(meta.districts,"key",r.district);
  function render(){
    updatePlan();
    host.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===filter)));
    const rows=visibleLots(items,filter,$("#area").value,$("#product").value);
    list.innerHTML=rows.map(r=>{
      const icon=meta.crops.find(c=>c.name===r.crop)?.emoji||"🌱";
      const actions=r.deal?`<b>${r.deal==="agreed"?w.agreed:w.cancelled} · #${Number(r.deal_id)}</b>
        <p>${w.agreementNote}</p>${r.deal==="agreed"&&r.contact_open?`<p>${w.phoneNote}</p>${r.contact?`<p>${w.partnerPhone}: <a href="tel:${esc(r.contact)}">${esc(r.contact)}</a></p>`:""}<input aria-label="${w.phone}" data-phone type="tel" maxlength="16" value="${esc(r.own_contact||"")}"><button data-op="contact">${w.sendPhone}</button>${r.own_contact?`<button data-op="remove_contact">${w.removePhone}</button>`:""}`:""}${r.deal==="agreed"?`<button data-op="cancel_deal">${w.cancelDeal}</button>`:""}`:r.mine?`
        ${online&&!r.replies.length?`<p>${w.waiting}</p>`:""}
        ${(r.replies||[]).map(b=>`<button data-op="select" data-reply="${+b.id}">${inr(b.price)} · ${b.chosen?w.selected:w.select}</button>`).join("")}
        <div class="lot-actions"><button data-op="share">${navigator.share?w.share:w.copy}</button><button data-op="close">${online?w.close:w.remove}</button></div>`:
        r.example?"":`
        ${r.reserved?`<b>${r.matched?w.selected:w.paused}</b>`:""}
        ${r.matched?`<button data-op="confirm">${w.agree} · ${inr(r.offered)}</button>`:""}
        ${r.offered?`<button data-op="withdraw">${w.offered} · ${inr(r.offered)} · ${w.withdraw}</button>`:""}
        ${r.reserved?"":`<div class="lot-actions"><input aria-label="${w.price}" type="number" min="1" max="99999" value="${Number(r.offered||r.price)}"><button data-op="reply">${r.offered?w.edit:w.reply}</button></div>`}`;
      return `<article data-lot="${Number(r.id)}" class="${r.side==="sell"?"selling":"buying"}">
        <div class="lot-row"><span>${esc(icon)}</span><div><small>${r.side==="sell"?w.sell:w.buy} · ${r.example?w.example:!online?w.private:r.mine?w.post:"#"+Number(r.id)}</small>
        <h2>${esc(crop(r))} · ${Number(r.qty)} ${w.unit}</h2></div></div>
        <strong>${esc(district(r))} · ${inr(r.price)}/${w.unit}</strong>${actions}</article>`;
    }).join("")||`<p>${w.empty}</p>`;
  }
  let history,request=0;
  function updatePlan(){
    const box=$("#tradePlan"),draft=Object.fromEntries(new FormData(form));
    const p=planLots(items,draft);
    box.hidden=!p;
    if(!p)return;
    const copy=planCopy(p,hi,online,draft.side==="sell");
    const risk=downside(draft.crop,history,meta.data_end);
    box.innerHTML=`<b>${esc(copy.title)}</b><progress value="${p.filled}" max="${p.left+p.filled}"></progress>
      <strong>${esc(copy.total)}</strong>${copy.lines.map(line=>"<span>"+esc(line)+"</span>").join("")}
      <small>${esc(copy.note)}</small>${risk?"<small>"+esc(riskText(risk,hi))+"</small>":""}`;
  }
  form.elements.side.onchange=form.elements.qty.oninput=updatePlan;
  function checkPrice(){
    updatePlan();
    const result=priceCheck(history,meta.data_end,form.elements.price.value,hi);
    const hint=$("#priceCheck");
    hint.hidden=!result;
    hint.textContent=result?.text||"";
    hint.classList.toggle("unusual",!!result?.flag);
  }
  async function benchmark(){
    const token=++request;
    history=[];checkPrice();
    const params=new URLSearchParams({district:form.elements.district.value,commodity:form.elements.crop.value});
    try{
      const res=await api("/api/pulse?"+params);
      if(token===request){history=res.history;checkPrice();}
    }catch{if(token===request)checkPrice();}
  }
  form.elements.price.oninput=checkPrice;
  form.elements.district.onchange=form.elements.crop.onchange=benchmark;
  function toggle(on){if(on)benchmark();form.hidden=!on;$(".post-toggle").textContent=on?w.cancel:w.newPost+" ＋";}
  async function run(action){
    if(busy)return;
    busy=true;host.setAttribute("aria-busy","true");status.textContent="…";
    try{
      if(online){
        let key=localStorage.getItem("bhav.circle.key");
        if(!key){
          key=(await api("/api/circle/key",{})).key;
          localStorage.setItem("bhav.circle.key",key);
        }
        items=(await api("/api/circle",{...action,key})).items;
      }else{
        const slot="bhav.circle.drafts.v1";
        const data=localBoard(JSON.parse(localStorage.getItem(slot)||"[]"),action);
        if(action.op!=="list")localStorage.setItem(slot,JSON.stringify(data.drafts));
        items=data.items;
      }
      status.textContent="";
      if(action.op==="post"){
        filter="mine";$("#area").value=$("#product").value="";
        toggle(false);form.reset();checkPrice();
        if(!online)status.textContent=w.saved;
      }
      render();
    }catch{status.textContent=w.error;}
    finally{busy=false;host.setAttribute("aria-busy","false");}
  }
  $(".post-toggle").onclick=()=>toggle(form.hidden);
  $("#refreshLots").onclick=()=>run({op:"list"});
  $("#area").onchange=$("#product").onchange=render;
  host.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render();});
  form.onsubmit=e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(form));
    if(!validLot(data.qty,data.price)){status.textContent=w.invalid;return;}
    run({...data,op:"post",price:+data.price,qty:+data.qty});
  };
  list.onclick=async e=>{
    const button=e.target.closest("[data-op]");
    if(!button||busy)return;
    const card=button.closest("article"),op=button.dataset.op,id=Number(card.dataset.lot);
    if(op==="share"){
      const r=items.find(x=>x.id===id),text=listingText(r,w,crop(r),district(r));
      try{
        if(navigator.share)await navigator.share({text});
        else{await navigator.clipboard.writeText(text);status.textContent=w.copied;}
      }catch(err){if(err.name!=="AbortError")status.textContent=text;}
    }else if(op==="contact"){
      const contact=card.querySelector("[data-phone]").value.trim();
      if(!/^\+?\d{10,15}$/.test(contact)){status.textContent=w.phone;return;}
      if(confirm(w.phoneNote))run({op,id,contact});
    }else if(op==="remove_contact"){run({op:"contact",id});}
    else if(op==="reply"){
      const price=card.querySelector("input").value;
      if(!validLot(1,price)){status.textContent=w.invalid;return;}
      run({op,id,price:+price});
    }else if(!["close","cancel_deal","confirm"].includes(op)||confirm(op==="confirm"?w.agreementNote:op==="cancel_deal"?w.cancelDeal:w.confirm))run({op,id,reply:Number(button.dataset.reply||0)});
  };
  run({op:"list"});
}
