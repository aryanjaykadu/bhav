import {replay,exposure,replayWords,lossLimit} from "./replay.js";

export function renderReplay(root,crop,history,asOf,qty,hi){
  if(!root)return;
  const report=replay(crop,history,asOf),w=replayWords(hi);
  if(!report){root.textContent="";return;}
  const cash=n=>"₹"+Math.abs(n).toLocaleString("en-IN");
  const limit=Math.max(1,...exposure(report,qty,100).changes.map(Math.abs));
  root.innerHTML=`<section class="replay">
    <div class="replay-head"><small>${w.tag} · ${report.date}</small>
    <h2>${w.title}</h2><span>${w.base} · ${cash(report.price)}/${w.unit}</span></div>
    <div class="replay-controls" role="group" aria-label="${w.hold}">
      ${[0,25,50,75,100].map(n=>`<button type="button" data-share="${n}">${n}%</button>`).join("")}
    </div>
    <output aria-live="polite"></output>
    <div class="scenarios">${w.labels.map(label=>`<div><span>${label}</span><i><b></b></i><strong></strong></div>`).join("")}</div>
    <p>${w.note}</p>
    <div class="loss-limit"><label>${w.budget} · ₹ <input type="number" min="0" max="1000000" step="1" value="1000"></label><div role="status"></div></div>
    <details><summary>${w.more}</summary>
      <p>${w.base} → ${w.week}</p>
      ${report.matches.map(r=>`<div><span>${r.district} · ${r.date}</span><b>${cash(r.start)} → ${cash(r.end)}</b></div>`).join("")}
    </details></section>`;
  const choices=root.querySelectorAll("[data-share]");
  const amount=root.querySelector(".loss-limit input"),status=root.querySelector(".loss-limit div");
  let share=50;
  function choose(n){
    share=n;
    const {held,changes}=exposure(report,qty,n);
    const check=amount.validity.valid&&lossLimit(report,qty,amount.valueAsNumber,held,hi);
    status.textContent=check?.message||"—";
    status.style.color=check?.over?"var(--negative)":"inherit";
    choices.forEach(btn=>btn.setAttribute("aria-pressed",String(Number(btn.dataset.share)===n)));
    root.querySelector("output").textContent=w.hold+" · "+held+" / "+qty+" "+w.unit;
    root.querySelectorAll(".scenarios div").forEach((el,i)=>{
      const v=changes[i];
      el.style.setProperty("--tone",v<0?"var(--negative,#a13222)":v>0?"var(--positive,#176649)":"inherit");
      el.querySelector("b").style.width=100*Math.abs(v)/limit+"%";
      el.querySelector("strong").textContent=(v<0?"−":v>0?"+":"")+cash(v);
    });
  }
  choices.forEach(btn=>btn.onclick=()=>choose(Number(btn.dataset.share)));
  amount.oninput=()=>choose(share);
  choose(50);
}
