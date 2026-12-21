import {villageScreen} from "./village-ui.js";
import {farmScreen} from "./farm-ui.js";
import {circle} from "./circle-ui.js";
import {warning,circleText} from "./circle.js";
import {badgeArt} from "./pastel.js";
import {landscape} from "./landscape.js";
import {renderReplay} from "./replay-ui.js";
import { downside, riskText } from "./risk.js";
import { motor } from "./motor.js";
import { offer } from "./field.js";
import { S, save, applyPrefs, costs, answerLang } from "./store.js";
import { t, esc, inr, fmtDate, market, icon, tile, section, row, seg, placeThumbs, sw, stepper, openSheet, closeSheet, toast, priceChart, median, countUp, TILE } from "./ui.js";
import { ICONS } from "./icons.js";
import { STRINGS } from "./strings.js";
import { refract } from "./glass.js";
import { TOKENS } from "./tokens.js";

/* crop identity colour drives the whole UI tint (like Music tints by album art) */
function applyCrop(crop) {
  const k = TOKENS.crop[crop || S.crop || "Potato"] || TOKENS.crop.Potato, r = document.documentElement.style;
  r.setProperty("--crop", k.color); r.setProperty("--crop-tint", k.tint);
  r.setProperty("--crop-g1", k.grad[0]); r.setProperty("--crop-g2", k.grad[1]); r.setProperty("--crop-ink", k.ink);
}
const cdot = c => `<span class="cdot" style="background:${(TOKENS.crop[c] || {}).color}"></span>`;
function skyNow() {
  const h = new Date().getHours(), part = h < 5 || h >= 20 ? "night" : h < 10 ? "dawn" : h < 17 ? "day" : "dusk";
  const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  const [a, b] = TOKENS.sky[dark ? "dark" : "light"][part];
  const sun = { dawn: "rgba(255,236,190,.9)", day: "rgba(255,255,255,.75)", dusk: "rgba(255,214,160,.9)", night: "rgba(220,228,255,.35)" }[part];
  return `--sky1:${a};--sky2:${b};--sun:${sun}`;
}

applyPrefs();
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
async function api(path, body) {
  const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail || m; } catch {} throw new Error(m); }
  return r.json();
}
let META = null;
const D = k => META?.districts.find(d => d.key === k) || { name: k, hi: k };
const dname = k => (S.lang === "hi" ? D(k).hi : D(k).name);
const C = k => META?.crops.find(c => c.name === k) || { name: k, hi: k };
const cname = k => (S.lang === "hi" ? C(k).hi : C(k).name);
const qtyLabel = q => S.unit === "bori" ? `${Math.round(q * 2)} ${t("units.bori")}` : `${q} ${t("common.q")}`;
const offline = () => `<div class="card empty">${icon("server", 28)}<div class="headline" style="margin-top:8px;color:var(--label)">${t("common.offline")}</div><div class="subhead">${t("common.offline_body")}</div></div>`;
const skeleton = (h = 120) => `<div class="skeleton" style="height:${h}px;margin-bottom:12px"></div>`;

/* ===================== shell ===================== */
const NAV = [["home", "home"], ["markets", "markets"], ["prices", "prices"], ["slip", "slip"], ["circle", "people"], ["whatsapp", "chat"], ["atlas", "atlas"], ["settings", "settings"]];
const TABS = ["home", "markets", "prices", "slip", "settings"];
function renderShell() {
  $("#side-nav").innerHTML = NAV.map(([k, ic]) => `<a href="#${k}" data-nav="${k}">${icon(ic, 21)}<span>${k==="circle"?circleText(S.lang==="hi").title:t("tab." + k)}</span></a>`).join("");
  $("#tabbar").innerHTML = TABS.map(k => `<a href="#${k}" data-nav="${k}">${icon(NAV.find(n => n[0] === k)[1], 24)}<span>${k==="circle"?circleText(S.lang==="hi").title:t("tab." + k)}</span></a>`).join("");
  $("#side-foot").innerHTML = META ? `<span class="dot"></span>${S.lang==="hi"?"भाव":"Prices"} · ${fmtDate(META.data_end)}` : "";
  $(".brand-word").textContent = S.lang === "hi" ? "भाव" : "Bhav";
  document.title = S.lang === "hi" ? "भाव" : "Bhav";
}
$("#scrim").onclick = closeSheet;
$("#sheet-done").onclick = closeSheet;
addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
addEventListener("scroll", () => {
  const h = $(".page-head .large-title");
  $("#navbar").classList.toggle("show", !!h && h.getBoundingClientRect().bottom < 52);
}, { passive: true });
addEventListener("resize", () => { placeThumbs(); refract(); });

let leaveMotor;
const VIEWS = { village:()=>villageScreen($("#view"),S), farm:()=>farmScreen($("#view"),META,S,api), circle:()=>circle($("#view"),META,S,api), motor: () => { leaveMotor=motor($("#view"), S.lang==="hi"); }, whatsapp: vWhatsapp, home: vHome, markets: vMarkets, prices: vPrices, slip: vSlip, atlas: vAtlas, settings: vSettings, about: vAbout, design: vDesign };
let H = {};   // per-view control handlers: H[id](value)
document.fonts?.ready.then(()=>placeThumbs());
let glassDrag;
document.addEventListener("pointerdown",e=>{
  const seg=e.target.closest('[data-seg="glass"]');
  if(seg&&e.isPrimary&&e.button===0)glassDrag={seg,id:e.pointerId,x:e.clientX};
});
document.addEventListener("pointercancel",()=>{glassDrag=null;});
document.addEventListener("pointermove",e=>{
  if(glassDrag?.id!==e.pointerId||Math.abs(e.clientX-glassDrag.x)<8)return;
  const seg=glassDrag.seg;
  if(!seg.isConnected)return;
  seg.setPointerCapture(e.pointerId);
  const buttons=[...seg.querySelectorAll("button")];
  const target=buttons.find(b=>e.clientX<b.getBoundingClientRect().right)||buttons.at(-1);
  if(!target.classList.contains("on"))target.click();
});
document.addEventListener("pointerup",()=>{glassDrag=null;});
document.addEventListener("keydown",e=>{
  const button=e.target.closest(".seg button");
  if(!button||!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
  e.preventDefault();
  const group=button.parentElement.dataset.seg;
  const opts=[...button.parentElement.querySelectorAll("button")];
  const i=e.key==="Home"?0:e.key==="End"?opts.length-1:
    Math.max(0,Math.min(opts.length-1,opts.indexOf(button)+(e.key==="ArrowLeft"?-1:1)));
  opts[i].click();
  document.querySelector(`[data-seg="${group}"] button.on`)?.focus({preventScroll:true});
});
function route() {
  leaveMotor?.(); leaveMotor=null;
  const v = (location.hash || "#home").slice(1);
  const view = VIEWS[v] ? v : "home";
  if ($("#sheet").classList.contains("show")) closeSheet();
  $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === view || (view === "about" || view === "design") && a.dataset.nav === "settings"));
  H = {};
  $("#view").innerHTML = "";
  $("#navbar-title").textContent = t("tab." + view) === "tab." + view ? "" : t("tab." + view);
  applyCrop();
  VIEWS[view]();
  scrollTo(0, 0);
  requestAnimationFrame(() => { placeThumbs(); refract(); });
}
addEventListener("hashchange", route);
function page(title, sub, body) {
  $("#view").innerHTML = `<div class="page-head"><h1 class="large-title">${title}</h1>${sub ? `<div class="sub subhead l2">${sub}</div>` : ""}</div><div id="body" class="fade-in">${body}</div>`;
  $("#navbar-title").textContent = title;
}
const setBody = html => { $("#body").innerHTML = html; requestAnimationFrame(() => placeThumbs($("#body"))); };

/* delegated controls */
document.addEventListener("click", e => {
  const sb = e.target.closest(".seg button");
  if (sb) {
    const s = sb.closest(".seg"); $$("button", s).forEach(b => b.classList.toggle("on", b === sb)); placeThumbs(s.parentElement);
    H[s.dataset.seg]?.(sb.dataset.val); return;
  }
  const st = e.target.closest(".stepper button");
  if (st) { H[st.closest(".stepper").dataset.stepper]?.(+st.dataset.d); return; }
  const ac = e.target.closest("[data-action]");
  if (ac) { e.preventDefault(); H[ac.dataset.action]?.(ac.dataset.v, ac); }
});
document.addEventListener("change", e => { const s = e.target.closest("[data-switch]"); if (s) H[s.dataset.switch]?.(s.checked); });

/* ===================== pickers ===================== */
function pickDistrict(after) {
  const list = [...META.districts].sort((a, b) => (S.lang === "hi" ? a.hi.localeCompare(b.hi, "hi") : a.name.localeCompare(b.name)));
  openSheet(t("settings.district"), `<div class="search" style="margin-bottom:14px">${icon("pin", 18)}<input id="dsearch" placeholder="${t("common.search")}" autocomplete="off"></div>
    <div class="list" id="dlist">${list.map(d => row({ title: S.lang === "hi" ? d.hi : d.name, sub: S.lang === "hi" ? d.name : d.hi, action: "pickd", data: d.key, right: d.key === S.district ? `<span class="acc">${icon("checkSmall", 20, 2.2)}</span>` : "", chev: false })).join("")}</div>`);
  H.pickd = k => { save({ district: k }); closeSheet(); after?.(); };
  $("#dsearch").addEventListener("input", e => {
    const q = e.target.value.toLowerCase();
    $$("#dlist .row").forEach(r => r.style.display = r.textContent.toLowerCase().includes(q) ? "" : "none");
  });
}
function pickCrop(after) {
  openSheet(t("settings.crop"), `<div class="list">${META.crops.map(c => row({ title: cname(c.name), sub: S.lang === "hi" ? c.name : c.hi, action: "pickc", data: c.name, right: c.name === S.crop ? `<span class="acc">${icon("checkSmall", 20, 2.2)}</span>` : "", chev: false })).join("")}</div>`);
  H.pickc = k => { save({ crop: k }); closeSheet(); after?.(); };
}

/* ===================== HOME ===================== */
function greeting() { const h = new Date().getHours(); return t(h < 12 ? "home.morning" : h < 17 ? "home.afternoon" : "home.evening"); }
const EXAMPLES = {
  hi: ["कन्नौज में 60 क्विंटल आलू है, आज बेचूँ या रुकूँ?", "हरदोई में 80 बोरी धान है, कहाँ बेचूँ?", "बरेली में 30 क्विंटल गेहूं, MSP मिलेगा?"],
  en: ["I have 60 quintal potato in Kannauj. Sell today or wait?", "80 bags of paddy in Hardoi, where should I sell?", "30 quintal wheat in Bareilly, will I get MSP?"],
};
const QUICK = [["markets", "markets", "#markets"], ["prices", "prices", "#prices"], ["slip", "slip", "#slip"], ["truck", "truck", "#markets"]];
function vHome() {
  const words=circleText(S.lang==="hi");
  const today = new Date().toLocaleDateString(S.lang === "hi" ? "hi-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long" });
  const name = (S.name || "").trim();
  const title = name ? t("home.hello_name", { greet: greeting(), name: esc(name) }) : greeting();
  const initial = (name || (S.lang === "hi" ? "भ" : "B")).slice(0, 1).toUpperCase();
  $("#view").innerHTML = `<div class="sky" style="${skyNow()}"></div>
    <div class="home-head"><div style="flex:1"><div class="brand-line"><img src="/static/brand/mark.svg" alt=""> Bhav</div><h1 class="large-title">${title}</h1><div class="subhead l2" style="margin-top:4px">${today}${S.district ? ` · ${dname(S.district)}` : ""}</div></div>
      <a class="avatar" href="#settings" aria-label="${t("tab.settings")}">${esc(initial)}</a></div>
    <div id="body" class="stagger">
      <form class="search" id="ask" autocomplete="off" style="--i:0;margin-bottom:22px">
        <span class="ic">${icon("leaf", 20)}</span><input id="q" placeholder="${t("home.ask")}" aria-label="${t("home.ask")}">
        <button type="button" class="icon-btn" id="mic" aria-label="mic">${icon("mic", 22)}</button>
        <button class="icon-btn filled" aria-label="ask">${icon("send", 20, 2.2)}</button></form>
      <div id="best" style="--i:1">${S.crop && S.district ? `<div class="skeleton" style="height:210px;border-radius:22px"></div>` : setupCard()}</div>
      <a href="#village" class="pilot-hero village-link">
        <h2>${S.lang==="hi"?"गाँव साथी":"Village hub"} ↗</h2>
        ${S.lang==="hi"?"गाँव नेटवर्क · ढुलाई · हिसाब":"Village Mesh · Route planning · Financial Copilot"}</a>
      <a href="#farm" class="pilot-hero"><small>BHAV　/　3.0</small>
        <h2>${S.lang==="hi"?"खेत साथी":"Farm Autopilot"} ↗</h2>
        ${S.lang==="hi"?"समूह बिक्री · खरीद · खेत मॉडल · खेप":"Group sales · Procurement · Farm twin · Passport"}</a>
      <div class="tool-grid">
        <a href="#circle" class="circle-link">${badgeArt(true)}<strong>${words.title}</strong><small>${words.intro}</small></a>
        <a class="motor-link" href="#motor">${badgeArt(false)}<strong>${S.lang==="hi"?"मोटर जाँच":"Motor check"}</strong><small>${S.lang==="hi"?"फ़ोटो, आवाज़ और कंपन":"Photo, sound & vibration"}</small></a>
      </div>
      <div id="bid"></div>
      <div id="warning" aria-live="polite"></div>
      <div id="replay"></div>
      <nav class="quick" style="--i:2">${QUICK.map(([k, ic, href]) => `<a href="${href}"><i style="background:${TOKENS.action[k]};color:${TOKENS.action[k]}"><span style="color:#fff;display:grid">${icon(ic, 26, 1.9)}</span></i>${t("home.quick_" + k)}</a>`).join("")}</nav>
      <div id="risk"></div>
      <div id="best-rows" style="--i:3"></div>
      <div style="--i:4">${section(t("home.try"), EXAMPLES[S.lang].map(q => row({ title: esc(q), action: "ex", data: q, tile: tile("leaf", "green") })))}</div>
    </div>`;
  $("#navbar-title").textContent = greeting();
  $("#ask").onsubmit = e => { e.preventDefault(); const v = $("#q").value.trim(); if (v) ask(v); };
  H.ex = q => ask(q);
  H.setup = () => setupFlow();
  wireMic();
  if (S.crop && S.district) loadBest();
}
function setupCard() {
  return `<div class="pass welcome" style="margin-bottom:6px">${FURROWS}
    <div class="pass-top">${icon("leaf", 18, 2)}<span>${t("home.pass")}</span></div>
    <div class="pass-amt" style="font-size:30px;line-height:1.2">${t("home.setup_title")}</div>
    <p style="position:relative;margin:4px 0 16px;opacity:.9">${t("home.setup_body")}</p>
    <button class="btn" style="position:relative;background:#fff;color:var(--crop-g2)" data-action="setup">${t("home.setup_cta")}</button></div>`;
}
function setupFlow() { pickDistrict(() => pickCrop(() => { toast("✓"); route(); })); }
function sparkSvg(hist) {
  const ys = hist.map(h => h.price); if (ys.length < 3) return "";
  const lo = Math.min(...ys), hi = Math.max(...ys), W = 200, Hh = 60;
  const pts = ys.map((y, i) => [i / (ys.length - 1) * W, Hh - 6 - (y - lo) / (hi - lo || 1) * (Hh - 12)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
  const last = pts.at(-1);
  return `<svg class="spark" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><path class="area" d="${d}L${W} ${Hh}L0 ${Hh}Z"/><path d="${d}" pathLength="1"/><circle cx="${last[0]}" cy="${last[1]}" r="3.5"/></svg>`;
}
const FURROWS = `<div class="farm-art" aria-hidden="true">${landscape()}</div>`;
async function loadBest() {
  try {
    const [c, p] = await Promise.all([
      api("/api/compare", { commodity: S.crop, qty: S.qty, home: S.district, costs: costs() }),
      api(`/api/pulse?commodity=${S.crop}&district=${encodeURIComponent(S.district)}`).catch(() => null)]);
    if (!$("#best")) return;
    const b = c.best;
    if (!b) { $("#best").innerHTML = `<div class="card empty">${t("verdict.abstain_body")}</div>`; return; }
    const hist = (p?.history || []).slice(-30);
    $("#best").innerHTML = `
      <a class="pass" href="#markets">${FURROWS}
        <div class="pass-top">${icon("pin", 17, 2)}<span>${c.data_end}</span><span class="pill">${cdot(S.crop).replace('class="cdot"', 'class="cdot" style="background:#fff;display:inline-block;margin-right:6px;vertical-align:1px"')}${t("home.for_qty", { qty: S.qty, crop: cname(S.crop) })}</span></div>
        <div class="pass-amt" id="bestAmt">₹0</div>
        <div class="pass-where">${esc(market(b.market))} <span>· ${dname(b.district)} · ${b.km} km</span></div>
        ${c.gain_vs_home > 0 ? `<div class="pass-gain">${icon("arrowUp", 15, 2.4)}${t("home.more_than", { amount: inr(c.gain_vs_home), market: esc(market(c.baseline.market)) })}</div>` : `<div class="pass-gain">${icon("check", 15, 2.2)}${t("home.home_is_best")}</div>`}
        ${sparkSvg(hist)}
      </a>`;
    const quote=offer(c,b.price);
    const risk=downside(c.commodity,p?.history,c.data_end);
    const showWarning=price=>{
      const el=$("#warning");
      if(!el)return;
      const message=warning(risk,quote,price,S.lang==="hi");
      if(el.dataset.kind===message.kind)return;
      el.dataset.kind=message.kind;
      el.innerHTML=`<aside>${icon(message.kind==="info"?"info":"warning",22)}<div><strong>${esc(message.title)}</strong><p>${esc(message.body)}</p></div></aside>`;
    };
    showWarning(b.price);
    if(quote&&$("#bid")){
      const hi=S.lang==="hi", bid=$("#bid");
      bid.innerHTML=`<div class="bid"><div><strong>${hi?"बराबरी का भाव":"Break-even bid"} · ${inr(quote.floor)}/q</strong>
        <small>${esc(market(b.market))} · ${c.qty} q · ${c.data_end}</small></div>
        <label>${hi?"खरीदार का भाव":"Buyer’s bid"} <input type="number" min="0" max="999999" value="${b.price}"></label>
        <output aria-live="polite"></output></div>`;
      const input=$("input",bid),out=$("output",bid);
      input.oninput=()=>{
        showWarning(input.validity.valid?input.valueAsNumber:NaN);
        const gain=offer(c,input.valueAsNumber).gain;
        out.textContent=input.value&&input.validity.valid?inr(c.baseline.net+gain)+" "+(hi?"हाथ में":"net")+" · "+inr(gain)+" "+(hi?"अंतर":"vs")+" "+market(c.baseline.market):"—";
        out.style.color=gain<0?"var(--negative)":"var(--positive)";
      };
      input.oninput();
    }
    renderReplay($("#replay"),c.commodity,p?.history,c.data_end,c.qty,S.lang==="hi");

    if($("#risk")){
      $("#risk").innerHTML=`<details class="risk"><summary>${S.lang==="hi"?"ज़िले के भाव का जोखिम":"District price risk"} · ${risk?risk.percent+"%":"—"} ${S.lang==="hi"?"पुराने मामले":"historical rate"}</summary><p></p></details>`;
      $("#risk p").textContent=riskText(risk,S.lang==="hi");
    }
    countUp($("#bestAmt"), b.net, inr, 900);
    const hold = await api(`/api/hold?commodity=${S.crop}&market=${encodeURIComponent(b.market)}&qty=${S.qty}`).catch(() => null);
    const v = hold?.verdict || "abstain";
    if (!$("#best-rows")) return;
    $("#best-rows").innerHTML = section("", [
      row({ tile: tile("clock", "orange"), title: t("verdict." + v), sub: hold?.best ? t("verdict.range", { lo: inr(hold.best.low), hi: inr(hold.best.high), days: hold.best.days }) : t("verdict." + v + "_body"), href: "#prices" }),
      row({ tile: tile("rupee", "green"), title: `${inr(b.price)}${t("common.per_q")}`, sub: `${t("markets.reported")} ${fmtDate(b.price_date)}`, value: cname(S.crop), action: "editcrop" }),
      ...(b.surge ? [row({ tile: tile("warning", "red"), title: t("markets.surge", { x: b.arrival_x }), chev: false })] : []),
    ], t("markets.updated", { date: fmtDate(c.data_end) }));
    H.editcrop = () => pickCrop(vHome);
  } catch { if ($("#best")) $("#best").innerHTML = offline(); }
}

/* ---- ask ---- */
async function ask(text) {
  openSheet(t("tab.home"), `<div class="answer-text l2">${t("answer.thinking")}</div>${skeleton(48)}${skeleton(160)}`);
  try {
    const r = await api("/api/ask", { text, home: S.district || "Kannuj", lang: answerLang(), costs: costs() });
    if (!r.compare) { $("#sheet-body").innerHTML = `<div class="answer-text">${esc(r.reply)}</div>`; return; }
    if (!S.district) save({ district: r.parsed.home });
    renderAnswer(r);
  } catch { $("#sheet-body").innerHTML = offline(); }
}
function renderAnswer(r) {
  const c = r.compare, h = r.hold, m = r.msp, best = c.best;
  const html = `
    <div class="answer-text">${esc(r.reply).replace(/\*(.+?)\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</div>
    <div class="btns" style="margin:-6px 4px 26px"><button class="btn small tinted" data-action="speak">${icon("speaker", 18)}${t("answer.listen")}</button></div>
    ${best ? section(t("answer.nearby"), c.rows.filter(x => !x.stale).slice(0, 4).map((x, i) => row({
      lead: `<span class="rank">${i + 1}</span>`, title: esc(market(x.market)) + (i === 0 ? ` <span class="badge">${t("markets.best")}</span>` : ""),
      sub: `${dname(x.district)} · ${x.km} km`, valueHtml: `<b>${inr(x.net)}</b><small>${inr(x.price)}${t("common.per_q")}</small>`,
      action: "mk", data: x.market })), `${t("markets.in_hand")} · ${t("markets.updated", { date: fmtDate(c.data_end) })}`) : ""}
    ${section(t("answer.sell_or_hold"), [row({ tile: tile("clock", "orange"), title: t("verdict." + h.verdict), sub: h.best ? t("verdict.range", { lo: inr(h.best.low), hi: inr(h.best.high), days: h.best.days }) : t("verdict." + h.verdict + "_body") })])}
    ${section(t("answer.msp"), [row({ tile: tile("building", "indigo"), title: m.has_msp ? `${inr(m.price)}${t("common.per_q")}` : t("answer.no_msp"),
      sub: m.has_msp ? (best && best.price < m.price ? `<span class="neg">${t("answer.below_msp", { gap: inr(m.price - best.price) })}</span>` : esc(m.season)) : "" })])}`;
  $("#sheet-body").innerHTML = html;
  H.speak = () => speak(r.reply);
  H.mk = name => { closeSheet(); setTimeout(() => marketSheet(c.rows.find(x => x.market === name), c), 350); };
  if (S.speak) speak(r.reply);
}
function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\*/g, ""));
  u.lang = answerLang() === "en" ? "en-IN" : "hi-IN"; u.rate = .96;
  speechSynthesis.speak(u);
}
function wireMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, b = $("#mic");
  if (!SR) { b.style.display = "none"; return; }
  b.onclick = () => {
    const rec = new SR(); rec.lang = S.lang === "en" ? "en-IN" : "hi-IN"; b.classList.add("rec");
    rec.onresult = e => { const v = e.results[0][0].transcript; $("#q").value = v; ask(v); };
    rec.onend = () => b.classList.remove("rec"); rec.start();
  };
}

/* ===================== MARKETS ===================== */
let MK = null;
function vMarkets() {
  const crop = S.crop || "Potato", home = S.district || "Kannuj";
  page(t("markets.title"), `${icon("pin", 14)} ${dname(home)}`, `
    <div class="chip-row" style="margin-bottom:14px">${META.crops.map(c => `<button class="chip ${c.name === crop ? "on" : ""}" data-action="crop" data-v="${c.name}">${cdot(c.name)}${cname(c.name)}</button>`).join("")}</div>
    ${section("", [row({ tile: tile("scale", "orange"), title: t("markets.quantity"), right: stepper("qty", S.qty, qtyLabel(S.qty)), chev: false }),
                   row({ tile: tile("pin", "blue"), title: t("settings.district"), value: dname(home), action: "dist" })])}
    <div id="mk">${skeleton(300)}</div>`);
  H.crop = c => { save({ crop: c }); applyCrop(c); vMarkets(); };
  H.qty = d => { save({ qty: Math.max(1, S.qty + d * (S.qty >= 50 ? 10 : 5)) }); $("[data-stepper=qty] span").textContent = qtyLabel(S.qty); loadMarkets(); };
  H.dist = () => pickDistrict(vMarkets);
  loadMarkets();
}
async function loadMarkets() {
  const crop = S.crop || "Potato", home = S.district || "Kannuj";
  try {
    const c = MK = await api("/api/compare", { commodity: crop, qty: S.qty, home, costs: costs() });
    const fresh = c.rows.filter(x => !x.stale);
    $("#mk").innerHTML = `
      ${c.quote_trap ? `<div class="card" style="margin-bottom:24px;display:flex;gap:12px;align-items:flex-start"><span class="warn">${icon("info", 22)}</span><span class="subhead">${t("markets.quote_trap", { market: esc(market(c.highest_quote.market)) })}</span></div>` : ""}
      ${section(t("markets.within", { count: c.count_fresh, km: 160 }), fresh.map((x, i) => row({
        lead: `<span class="rank ${i === 0 ? "gold" : ""}">${i + 1}</span>`,
        title: esc(market(x.market)) + (i === 0 ? ` <span class="badge crop">${t("markets.best")}</span>` : "") + (x.surge ? ` <span class="badge warn">${x.arrival_x}×</span>` : ""),
        sub: `${dname(x.district)} · ${x.km} km<span class="rel"><i style="width:${Math.max(4, x.net / fresh[0].net * 100).toFixed(1)}%;animation-delay:${i * 30}ms"></i></span>`,
        valueHtml: `<b>${inr(x.net)}</b><small>${inr(x.price)}${t("common.per_q")}</small>`, action: "mk", data: x.market })),
        `${t("markets.in_hand")} · ${t("markets.updated", { date: fmtDate(c.data_end) })}`)}`;
    H.mk = name => marketSheet(c.rows.find(x => x.market === name), c);
  } catch { $("#mk").innerHTML = offline(); }
}
function marketSheet(x, c) {
  if (!x) return;
  let nb = [10, 8];
  const body = () => `
    <div style="text-align:center;margin:6px 0 22px"><div class="subhead l2">${t("markets.in_hand")}</div><div class="hero-amount">${inr(x.net)}</div><div class="subhead l2">${dname(x.district)} · ${x.km} km</div></div>
    ${x.surge ? `<div class="card" style="margin-bottom:24px;display:flex;gap:12px"><span class="warn">${icon("warning", 22)}</span><span class="subhead">${t("markets.surge", { x: x.arrival_x })}</span></div>` : ""}
    ${section(t("markets.breakdown"), [
      row({ title: t("markets.gross"), sub: `${c.qty} ${t("common.q")} × ${inr(x.price)}`, value: inr(x.gross) }),
      row({ title: t("markets.freight"), sub: `${x.vehicle.trips}× ${S.lang === "hi" ? x.vehicle.hi : x.vehicle.label}`, value: "− " + inr(x.transport) }),
      row({ title: t("markets.commission"), value: "− " + inr(x.commission) }),
      row({ title: t("markets.fee"), value: "− " + inr(x.mandi_fee) }),
      row({ title: t("markets.labour"), value: "− " + inr(x.labour) }),
      row({ title: `<b>${t("markets.net")}</b>`, valueHtml: `<b>${inr(x.net)}</b>` }),
    ], `${t("markets.reported")} ${fmtDate(x.price_date)}`)}
    ${section(t("markets.share"), [
      ...nb.map((q, i) => row({ tile: tile("people", "teal"), title: `${t("markets.neighbours")} ${i + 1}`, right: stepper("nb" + i, q, qtyLabel(q)), chev: false })),
      row({ tile: tile("plus", "gray"), title: `<span class="acc">${t("markets.add_neighbour")}</span>`, action: "addnb", chev: false }),
      `<div class="row" id="saath"><span class="main"><span class="title">${t("markets.you_save")}</span></span><span class="value">…</span></div>`,
    ], t("markets.share_body"))}`;
  const draw = () => {
    $("#sheet-body").innerHTML = body();
    nb.forEach((q, i) => H["nb" + i] = d => { nb[i] = Math.max(1, nb[i] + d * 2); draw(); });
    H.addnb = () => { nb.push(10); draw(); };
    api("/api/saath", { commodity: c.commodity, market_district: x.district, home: c.home, my_qty: c.qty, neighbours: nb }).then(s => {
      $("#saath .value").innerHTML = `<b class="pos">${inr(s.my_saving)}</b><small>${t("markets.group_saves", { amount: inr(s.village_saving) })}</small>`;
    }).catch(() => {});
  };
  openSheet(market(x.market), "");
  draw();
}

/* ===================== PRICES ===================== */
let PERIOD = 90;
function vPrices() {
  const crop = S.crop || "Potato", home = S.district || "Kannuj";
  page(t("prices.title"), `${icon("pin", 14)} ${dname(home)}`, `
    <div class="chip-row" style="margin-bottom:18px">${META.crops.map(c => `<button class="chip ${c.name === crop ? "on" : ""}" data-action="crop" data-v="${c.name}">${cdot(c.name)}${cname(c.name)}</button>`).join("")}</div>
    <div id="pr">${skeleton(380)}</div>`);
  H.crop = c => { save({ crop: c }); applyCrop(c); vPrices(); };
  loadPrices();
}
async function loadPrices() {
  const crop = S.crop || "Potato", home = S.district || "Kannuj";
  try {
    const p = await api(`/api/pulse?commodity=${crop}&district=${encodeURIComponent(home)}`);
    const hist = p.history;
    if (!hist.length) { $("#pr").innerHTML = `<div class="card empty">${t("verdict.abstain_body")}</div>`; return; }
    const fan = [7, 14, 28].map(h => ({ h, lo: median(p.markets.map(m => m[`p${h}`]?.[0])), mid: median(p.markets.map(m => m[`p${h}`]?.[1])), hi: median(p.markets.map(m => m[`p${h}`]?.[2])) })).filter(f => f.mid);
    const recent = hist.slice(-12).map(h => h.price), now = median(hist.slice(-5).map(h => h.price));
    const wk = hist.filter(h => new Date(h.date) <= new Date(new Date(hist.at(-1).date) - 7 * 864e5)).slice(-3).map(h => h.price);
    const prev = median(wk), ch = prev ? (now - prev) / prev * 100 : 0;
    const f28 = fan.at(-1);
    const se = p.season || {}, idx = se.index ? Object.values(se.index) : [];
    const mx = Math.max(...idx), mn = Math.min(...idx);
    const mlab = (en) => months()[["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(en)];
    $("#pr").innerHTML = `
      <div class="card">
        <div class="card-label">${t("prices.today")} · ${t("prices.markets_n", { n: p.markets.length })}</div>
        <div class="price-head"><span class="hero-amount" style="margin:0">${inr(now)}</span><span class="headline ${ch >= 0 ? "pos" : "neg"}">${icon(ch >= 0 ? "arrowUp" : "arrowDown", 16, 2.2)} ${Math.abs(ch).toFixed(1)}%</span><span class="subhead l2">${t("prices.change_week")}</span></div>
        <div style="margin:14px 0 6px">${seg("period", [[30, "1M"], [90, "3M"], [180, "6M"]], PERIOD)}</div>
        <div id="chart">${priceChart(hist, fan, p.msp.has_msp ? p.msp.price : null, PERIOD)}</div>
      </div>
      <div style="height:30px"></div>
      ${section(t("prices.next"), [
        row({ tile: tile("prices", "green"), title: f28 ? t("prices.likely", { lo: inr(f28.lo), hi: inr(f28.hi) }) : t("verdict.abstain_body"), sub: f28 ? fan.map(f => `${f.h}d ${inr(f.mid)}`).join(" · ") : "" }),
        ...(p.msp.has_msp ? [row({ tile: tile("building", "indigo"), title: t("answer.msp"), value: inr(p.msp.price) })] : [row({ tile: tile("building", "indigo"), title: t("answer.no_msp") })]),
      ], t("prices.honest"))}
      ${idx.length ? `<div class="section"><div class="section-title">${t("prices.season")}</div><div class="card">
        <div class="season">${Object.entries(se.index).map(([k, v]) => `<div><span class="${v === mx ? "best" : v === mn ? "weak" : ""}" style="height:${(18 + (v - mn) / (mx - mn || 1) * 82).toFixed(0)}%"></span>${mlab(k)}</div>`).join("")}</div></div></div>
        ${section("", [row({ title: t("prices.best_month"), value: mlab(se.best) }), row({ title: t("prices.weak_month"), value: mlab(se.worst) }), row({ title: t("prices.swing"), value: se.swing_pct + "%" })])}` : ""}
      ${p.tide ? section(t("prices.arrivals"), [row({ tile: tile("truck", "orange"), title: t("prices.surge_note", { crop: cname(crop), pct: `${(p.tide.surge_days_prem_pct - p.tide.normal_days_prem_pct).toFixed(1)}%` }) })]) : ""}`;
    H.period = v => { PERIOD = +v; $("#chart").innerHTML = priceChart(hist, fan, p.msp.has_msp ? p.msp.price : null, PERIOD); };
    placeThumbs($("#pr"));
  } catch { $("#pr").innerHTML = offline(); }
}
const months = () => t("months").split(",");

/* ===================== SLIP ===================== */
function vSlip() {
  page(t("slip.title"), "", `
    <div class="card" style="text-align:center;padding:30px 22px">
      <span class="tile" style="width:56px;height:56px;border-radius:14px;margin:0 auto 14px;background:${TILE.orange}">${icon("slip", 30, 1.9)}</span>
      <p class="callout l2" style="max-width:440px;margin:0 auto 20px">${t("slip.body")}</p>
      <div class="btns" style="justify-content:center"><label class="btn filled">${icon("camera", 20)}${t("slip.scan")}<input type="file" accept="image/*" capture="environment" id="cam" hidden></label>
      <label class="btn tinted">${icon("photo", 20)}${t("slip.pick")}<input type="file" accept="image/*" id="gal" hidden></label></div>
      <button class="btn plain" data-action="sample" style="margin-top:12px">${t("slip.sample")}</button>
    </div><div id="slip" style="margin-top:30px"></div>`);
  H.sample = async () => { $("#slip").innerHTML = skeleton(240); try { showAudit(await api("/api/parchi/sample")); } catch { $("#slip").innerHTML = offline(); } };
  ["#cam", "#gal"].forEach(s => $(s).addEventListener("change", e => e.target.files[0] && readSlip(e.target.files[0])));
}
async function readSlip(f) {
  $("#slip").innerHTML = `<div class="card empty">${t("slip.reading")}</div>`;
  const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const cv = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k });
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  try { showAudit(await api("/api/parchi", { image_b64: cv.toDataURL("image/jpeg", .86).split(",")[1], media_type: "image/jpeg" })); }
  catch (e) { $("#slip").innerHTML = `<div class="card empty">${/Claude|ANTHROPIC/.test(e.message) ? t("slip.needs_key") : t("slip.illegible")}</div>`; }
}
function showAudit(a) {
  const s = a.slip;
  const status = { unfair: ["warning", "red", "slip.unfair"], review: ["info", "orange", "slip.review"], fair: ["check", "green", "slip.fair"], illegible: ["info", "gray", "slip.illegible"] }[a.verdict];
  $("#slip").innerHTML = `
    <div class="card fade-in" style="display:flex;gap:14px;align-items:center;margin-bottom:30px">
      <span class="tile" style="width:44px;height:44px;border-radius:12px;background:${TILE[status[1]]}">${icon(status[0], 24, 2)}</span>
      <div><div class="title3">${t(status[2])}${a.sample ? ` <span class="badge gray">${t("slip.sample_tag")}</span>` : ""}</div>
      ${a.estimated_shortfall_rs > 0 ? `<div class="subhead neg">${t("slip.shortfall", { amount: inr(a.estimated_shortfall_rs) })}</div>` : ""}</div></div>
    ${section(t("slip.findings"), (a.flags || []).length ? a.flags.map(f => row({ tile: tile(f.level === "high" ? "warning" : "info", f.level === "high" ? "red" : "orange"), title: `<span style="white-space:normal">${esc(S.lang === "hi" ? f.hi : f.en)}</span>` }))
      : [row({ tile: tile("check", "green"), title: t("slip.all_good") })], a.official ? t("slip.official", { price: inr(a.official.price), market: esc(market(a.official.market)) }) : "")}
    ${section(t("slip.on_slip"), [
      row({ title: t("slip.mandi"), value: esc(market(s.mandi_name)) }), row({ title: t("slip.bags"), value: s.bags ?? "—" }),
      row({ title: t("slip.weight"), value: s.weight_quintal != null ? `${s.weight_quintal} ${t("common.q")}` : "—" }),
      row({ title: t("slip.rate"), value: s.rate_rs_per_quintal != null ? inr(s.rate_rs_per_quintal) + t("common.per_q") : "—" }),
      row({ title: t("slip.gross"), value: inr(s.gross_amount) }),
      ...(s.deductions || []).map(d => row({ title: esc(d.label), value: "− " + inr(d.amount) })),
      row({ title: `<b>${t("slip.net")}</b>`, valueHtml: `<b>${inr(s.net_paid)}</b>` })])}`;
}

/* ===================== WHATSAPP + IVR SIMULATOR ===================== */
const WA_PHONE = "web-sim:" + (localStorage.getItem("bhav.sim") || (() => { const id = Math.random().toString(36).slice(2, 8); try { localStorage.setItem("bhav.sim", id); } catch {} return id; })());
const WA_QUICK = { hi: ["नमस्ते", "कन्नौज में 60 क्विंटल आलू", "भाव", "हरदोई 80 बोरी धान", "english"], en: ["hi", "60 quintal potato Kannauj", "bhav", "80 bags paddy Hardoi", "hindi"] };
let WA_LOG = [];
function vWhatsapp() {
  const base = location.origin;
  page(t("wa.title"), t("wa.sub"), `<div class="wa-wrap">
    <div class="wa">
      <div class="wa-head"><img src="/static/brand/mark.svg" alt=""><div><b>${S.lang === "hi" ? "भाव" : "Bhav"}</b><small id="wa-mem">${S.lang==="hi"?"भाव":"Prices"}</small></div></div>
      <div class="wa-body" id="wa-body"></div>
      <div class="wa-quick">${WA_QUICK[S.lang].map(q => `<button type="button" data-action="waq" data-v="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      <form class="wa-in" id="wa-form" autocomplete="off"><input id="wa-q" placeholder="${t("wa.placeholder")}">
        <button type="button" class="call" id="wa-call" title="${t("wa.call")}">${icon("phone", 20, 2)}</button>
        <button title="send">${icon("send", 20, 2.2)}</button></form>
    </div>
    <div>
      ${section(t("wa.connect"), [
        row({ tile: tile("chat", "green"), title: t("wa.connect_wa"), sub: `<code class="url">POST ${base}/whatsapp</code>` }),
        row({ tile: tile("phone", "blue"), title: t("wa.connect_ivr"), sub: `<code class="url">POST ${base}/ivr/voice</code>` }),
        row({ tile: tile("refresh", "gray"), title: `<span class="acc">${t("wa.reset")}</span>`, action: "wareset", chev: false })], t("wa.connect_note"))}
    </div></div>`);
  const draw = () => {
    $("#wa-body").innerHTML = WA_LOG.map(m => `<div class="bub ${m.who}">${esc(m.text).replace(/\*(.+?)\*/g, "<b>$1</b>")}<time>${m.time}</time></div>`).join("");
    $("#wa-body").scrollTop = 1e9;
  };
  const send = async (text, speakIt = false) => {
    const time = new Date().toLocaleTimeString(S.lang === "hi" ? "hi-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" });
    WA_LOG.push({ who: "out", text, time }); draw();
    try {
      const r = await api("/api/chat", { phone: WA_PHONE, text });
      WA_LOG.push({ who: "in", text: r.reply, time }); draw();
      const p = r.profile || {};
      if (p.crop) $("#wa-mem").textContent = `${t("wa.memory")}: ${cname(p.crop)}${p.qty ? " · " + p.qty + " " + t("common.q") : ""}${p.district ? " · " + dname(p.district) : ""}`;
      if (speakIt) speak(r.reply);
    } catch { WA_LOG.push({ who: "in", text: t("common.offline"), time }); draw(); }
  };
  if (!WA_LOG.length) send(S.lang === "hi" ? "नमस्ते" : "hi"); else draw();
  $("#wa-form").onsubmit = e => { e.preventDefault(); const v = $("#wa-q").value.trim(); if (v) { $("#wa-q").value = ""; send(v); } };
  H.waq = q => send(q);
  H.wareset = () => { WA_LOG = []; vWhatsapp(); };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, b = $("#wa-call");
  if (!SR) b.style.display = "none";
  else b.onclick = () => {
    const rec = new SR(); rec.lang = S.lang === "en" ? "en-IN" : "hi-IN"; b.classList.add("rec"); toast(t("wa.calling"));
    rec.onresult = e => send(e.results[0][0].transcript, true);
    rec.onend = () => b.classList.remove("rec"); rec.start();
  };
}

/* ===================== ATLAS ===================== */
function vAtlas() {
  page(t("atlas.title"), t("atlas.subtitle"), skeleton(90) + skeleton(380));
  api("/api/atlas").then(a => {
    const below = a.districts.reduce((n, d) => n + d.signals.filter(s => s.type === "below_msp").reduce((m, s) => m + s.markets_below, 0), 0);
    const PX = lon => 20 + (lon - 77.1) / (84.3 - 77.1) * 600, PY = lat => 420 - (lat - 24.55) / (30.1 - 24.55) * 400;
    const maxA = Math.max(1, ...a.districts.map(d => d.arrivals_7d_t || 0));
    const col = s => s >= 40 ? "var(--negative)" : s >= 15 ? "var(--warning)" : "var(--positive)";
    setBody(`
      <div class="kpis">${[[a.summary.districts, t("atlas.districts")], [below, t("atlas.below_msp")], [a.summary.surges, t("atlas.surges")], [a.recent_queries.length, t("atlas.questions")]].map(([n, l]) => `<div class="kpi"><div class="n">${n}</div><div class="l">${l}</div></div>`).join("")}</div>
      <div class="card" style="margin-bottom:30px"><svg class="map" viewBox="0 0 640 440">${a.districts.map(d => {
        const r = 4 + Math.sqrt((d.arrivals_7d_t || 0) / maxA) * 16;
        return `<circle class="d" cx="${PX(d.lon)}" cy="${PY(d.lat)}" r="${r.toFixed(1)}" fill="${col(d.score)}" fill-opacity=".5" stroke="${col(d.score)}" stroke-width="1"><title>${d.name} · ${d.score}</title></circle>${d.score >= 40 ? `<text class="lbl" x="${PX(d.lon)}" y="${PY(d.lat) - r - 4}" text-anchor="middle">${S.lang === "hi" ? d.hi : d.name}</text>` : ""}`;
      }).join("")}</svg>
      <div class="legend"><span><i style="background:var(--positive)"></i>${t("atlas.calm")}</span><span><i style="background:var(--warning)"></i>${t("atlas.watch")}</span><span><i style="background:var(--negative)"></i>${t("atlas.distress")}</span></div></div>
      ${section(t("atlas.actions"), a.actions.slice(0, 6).map(x => row({ tile: tile("building", "red"), title: `<span style="white-space:normal">${esc(S.lang === "hi" ? x.text_hi || x.text : x.text)}</span>` })))}
      ${section(t("atlas.watchlist"), a.districts.slice(0, 8).map(d => row({ title: S.lang === "hi" ? d.hi : d.name, sub: d.signals.filter(s => s.type === "below_msp").map(s => `${s.commodity} ${s.gap_pct}%`).join(" · ") || "—", valueHtml: `<b style="color:${col(d.score)}">${d.score}</b>` })), t("markets.updated", { date: fmtDate(a.data_end) }))}`);
  }).catch(() => setBody(offline()));
}

/* ===================== SETTINGS ===================== */
function vSettings() {
  const al = S.answerLang || S.lang;
  page(t("settings.title"), "", `
    ${section(t("settings.farm"), [
      row({ tile: `<span class="avatar" style="width:30px;height:30px;font-size:14px;box-shadow:none">${esc((S.name || "भ").slice(0, 1))}</span>`, title: t("settings.name"),
        right: `<input id="nm" value="${esc(S.name || "")}" placeholder="${t("settings.name_ph")}" style="border:0;background:none;outline:none;text-align:right;font:var(--t-body);color:var(--label2);width:150px">`, chev: false }),
      row({ tile: tile("pin", "blue"), title: t("settings.district"), value: S.district ? dname(S.district) : "—", action: "dist" }),
      row({ tile: tile("leaf", "green"), title: t("settings.crop"), value: S.crop ? cname(S.crop) : "—", action: "crop" }),
      row({ tile: tile("scale", "orange"), title: t("settings.qty"), right: stepper("qty", S.qty, qtyLabel(S.qty)), chev: false }),
      row({ tile: tile("doc", "gray"), title: t("settings.units"), right: seg("unit", [["q", t("units.quintal")], ["bori", t("units.bori")]], S.unit), chev: false })])}
    ${section(t("settings.costs"), [
      row({ tile: tile("rupee", "indigo"), title: t("markets.commission"), right: stepper("com", S.commission, S.commission + "%"), chev: false }),
      row({ tile: tile("building", "purple"), title: t("markets.fee"), right: stepper("fee", S.fee, S.fee + "%"), chev: false }),
      row({ tile: tile("people", "pink"), title: t("markets.labour"), right: stepper("lab", S.labour, inr(S.labour)), chev: false })], t("settings.costs_note"))}
    ${section(t("settings.language"), [
      row({ tile: tile("globe", "blue"), title: t("settings.app_language"), right: seg("lang", [["hi", "हिन्दी"], ["en", "English"]], S.lang), chev: false }),
      row({ tile: tile("speaker", "green"), title: t("settings.answer_language"), value: { hi: "हिन्दी", en: "English", bho: "भोजपुरी", awa: "अवधी" }[al], action: "alang" }),
      row({ tile: tile("mic", "orange"), title: t("settings.read_aloud"), right: sw("speak", S.speak), chev: false })])}
    ${section(t("settings.appearance"), [
      row({ tile: tile("moon", "indigo"), title: t("settings.theme"), right: seg("theme", [["system", t("theme.system")], ["light", t("theme.light")], ["dark", t("theme.dark")]], S.theme), chev: false }),
      row({ tile: tile("glass", "teal"), title: t("settings.glass"), right: seg("glass", [["full", t("glass.full")], ["reduced", t("glass.reduced")], ["off", t("glass.off")]], S.glass), chev: false }),
      row({ tile: tile("textSize", "blue"), title: t("settings.text_size"), right: seg("text", [["standard", t("text.standard")], ["large", t("text.large")]], S.text), chev: false }),
      row({ tile: tile("motion", "pink"), title: t("settings.motion"), right: sw("motion", S.motion), chev: false })], t("settings.glass_note"))}
    ${section(t("settings.data"), [
      row({ tile: tile("clock", "green"), title: t("settings.data_to"), value: fmtDate(META.data_end) }),
      row({ tile: tile("markets", "orange"), title: t("settings.markets"), value: META.markets }),
      row({ tile: tile("doc", "gray"), title: t("settings.reports"), value: META.rows.toLocaleString("en-IN") })])}
    ${section(t("settings.about"), [
      row({ tile: tile("info", "gray"), title: t("settings.how"), href: "#about" }),
      row({ tile: tile("atlas", "indigo"), title: t("settings.officials"), href: "#atlas" }),
      row({ tile: tile("swatch", "pink"), title: t("settings.design"), href: "#design" }),
      row({ tile: tile("shield", "green"), title: t("settings.version"), value: "2.0" })])}`);
  $("#nm").addEventListener("change", e => { save({ name: e.target.value.trim().slice(0, 24) }); });
  requestAnimationFrame(()=>placeThumbs());
  const step = (k, d, min, max, inc) => { save({ [k]: Math.min(max, Math.max(min, +(S[k] + d * inc).toFixed(1))) }); vSettings(); };
  Object.assign(H, {
    dist: () => pickDistrict(vSettings), crop: () => pickCrop(vSettings),
    qty: d => step("qty", d, 1, 5000, S.qty >= 50 ? 10 : 5), com: d => step("commission", d, 0, 10, .5), fee: d => step("fee", d, 0, 5, .5), lab: d => step("labour", d, 0, 100, 1),
    unit: v => { save({ unit: v }); vSettings(); },
    lang: v => { const y=scrollY; save({ lang: v }); renderShell(); route(); scrollTo(0,y); },
    theme: v => save({ theme: v }), glass: v => { save({ glass: v }); refract(); }, text: v => save({ text: v }),
    speak: v => save({ speak: v }), motion: v => save({ motion: v }),
    alang: () => {
      openSheet(t("settings.answer_language"), `<div class="list">${[["hi", "हिन्दी"], ["en", "English"], ["bho", "भोजपुरी"], ["awa", "अवधी"]].map(([k, l]) => row({ title: l, action: "setal", data: k, right: k === (S.answerLang || S.lang) ? `<span class="acc">${icon("checkSmall", 20, 2.2)}</span>` : "", chev: false })).join("")}</div>`);
      H.setal = k => { save({ answerLang: k }); closeSheet(); vSettings(); };
    },
  });
}

/* ===================== ABOUT ===================== */
async function vAbout() {
  page(t("about.title"), "", skeleton(300));
  try {
    const m = await api("/api/model");
    const op = m.opportunity.by_crop || {};
    setBody(`
      <div class="card" style="margin-bottom:30px">${["p1", "p2", "p3", "p4"].map(k => `<p class="callout" style="margin:0 0 12px">${t("about." + k)}</p>`).join("")}</div>
      ${section(t("about.finding"), Object.entries(op).map(([c, v]) => row({ title: cname(c), sub: `${Math.round(v.share_home_is_best * 100)}%`, valueHtml: `<b>${inr(v.median_gain_rs_q)}${t("common.per_q")}</b>` })), t("about.finding_body"))}
      ${section(t("prices.next"), Object.entries(m.metrics.horizons || {}).map(([h, v]) => row({ title: t("common.days", { n: h }), sub: `±${inr(v.mae_naive_rs)}`, value: `${Math.round(v.p10_p90_coverage * 100)}%` })), t("prices.honest"))}
      ${section(t("settings.sources"), [row({ title: "Agmarknet (DMI, Ministry of Agriculture)", sub: "api.agmarknet.gov.in" }), row({ title: "UPAG (DA&FW)", sub: "MSP, state prices 2019–2026" }), row({ title: "data.gov.in", sub: "Government Open Data License – India" })])}`);
  } catch { setBody(offline()); }
}

/* ===================== DESIGN SYSTEM ===================== */
function vDesign() {
  const tokens = ["bg", "surface", "label", "label2", "separator", "accent", "accent-tint", "positive", "warning", "negative", "info", "glass"];
  const type = [["large-title", "Large Title 34"], ["title1", "Title 1 28"], ["title2", "Title 2 22"], ["title3", "Title 3 20"], ["headline", "Headline 17"], ["", "Body 17"], ["callout", "Callout 16"], ["subhead", "Subhead 15"], ["footnote", "Footnote 13"], ["caption", "Caption 12"]];
  page(t("settings.design"), "Tokens · Type · Icons · Controls · Glass · Strings", `
    <div class="section"><div class="section-title">Color</div><div class="swatches">${tokens.map(k => `<div class="swatch"><i style="background:var(--${k})"></i><div><b>--${k}</b>${getComputedStyle(document.documentElement).getPropertyValue("--" + k).trim()}</div></div>`).join("")}</div></div>
    <div class="section"><div class="section-title">Type scale</div><div class="card">${type.map(([c, l]) => `<div class="${c}" style="margin:4px 0">${l} · भाव ₹40,210</div>`).join("")}</div></div>
    <div class="section"><div class="section-title">Icons · ${Object.keys(ICONS).length}</div><div class="icon-grid">${Object.keys(ICONS).map(k => `<div class="icon-cell">${icon(k, 26)}${k}</div>`).join("")}</div></div>
    <div class="section"><div class="section-title">Buttons</div><div class="card btns"><button class="btn filled">Filled</button><button class="btn tinted">Tinted</button><button class="btn gray">Gray</button><button class="btn plain">Plain</button><button class="btn small tinted">${icon("speaker", 18)}Small</button></div></div>
    ${section("Lists", [row({ tile: tile("pin", "blue"), title: "Row with tile", value: "Value", action: "noop" }), row({ lead: `<span class="rank">1</span>`, title: `Ranked row <span class="badge">Best</span>`, sub: "Subtitle", valueHtml: "<b>₹40,210</b><small>in hand</small>", action: "noop" }), row({ tile: tile("mic", "orange"), title: "Switch", right: sw("demo", true), chev: false }), row({ tile: tile("scale", "green"), title: "Stepper", right: stepper("demo2", 50, "50 q"), chev: false })])}
    <div class="section"><div class="section-title">Segmented</div><div class="card">${seg("demo3", [["a", "हिन्दी"], ["b", "English"], ["c", "भोजपुरी"]], "a")}</div></div>
    <div class="section"><div class="section-title">Search field</div><div class="search"><span class="ic">${icon("leaf", 20)}</span><input placeholder="${t("home.ask")}"><button class="icon-btn">${icon("mic", 22)}</button><button class="icon-btn filled">${icon("send", 20, 2.2)}</button></div></div>
    <div class="section"><div class="section-title">Liquid Glass · navigation layer</div><div class="demo-wrap"><div class="demo-bar glass refract">${TABS.map((k, i) => `<a style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-radius:26px;font:500 10.5px var(--font);color:${i ? "var(--label2)" : "var(--accent)"};${i ? "" : "background:var(--fill2)"}">${icon(NAV.find(n => n[0] === k)[1], 24)}${t("tab." + k)}</a>`).join("")}</div></div></div>
    <div class="section"><div class="section-title">Badges</div><div class="card btns"><span class="badge">Best</span><span class="badge warn">2.1×</span><span class="badge neg">Below MSP</span><span class="badge gray">Sample</span></div></div>
    ${section("Strings · हिन्दी / English", ["tab.home", "home.best", "verdict.split", "markets.quote_trap", "prices.honest"].map(k => row({ title: `<span style="white-space:normal">${esc(STRINGS.hi[k])}</span>`, sub: esc(STRINGS.en[k]) })), `${Object.keys(STRINGS.hi).length} strings · design/strings.json`)}`);
  H.demo2 = () => {}; H.noop = () => openSheet("Sheet", `<p class="callout">Sheets slide up on phones and float centred on desktop.</p>`);
}

/* ===================== boot ===================== */
(async () => {
  // Shareable demo links: ?d=Kannuj&c=Potato&n=Ramu&lang=hi&q=60&theme=dark pre-fill the profile.
  const qp = new URLSearchParams(location.search);
  if ([...qp.keys()].length) save(Object.fromEntries([["district", qp.get("d")], ["crop", qp.get("c")], ["name", qp.get("n")], ["lang", qp.get("lang")],
    ["qty", qp.get("q") ? +qp.get("q") : null], ["theme", qp.get("theme")], ["motion", qp.has("still") ? true : null]].filter(([, v]) => v != null && v !== "")));
  // Apply demo preferences once, so refresh respects subsequent changes.
  const seeds=["d","c","n","lang","q","theme","still"];
  if(seeds.some(k=>qp.has(k))){
    seeds.forEach(key=>qp.delete(key));
    history.replaceState(history.state,"",location.pathname+(qp.toString()?"?"+qp:"")+location.hash);
  }
  renderShell();
  try { META = await api("/api/meta"); }
  catch { if(location.hash==="#motor") route(); else $("#view").innerHTML = offline(); return; }
  if (!S.district && META) { /* first run: home shows the setup card */ }
  renderShell();
  route();
})();
