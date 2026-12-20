/* Bhav UI kit for the web. Every component here is also shown on the Design System page. */
import { ICONS } from "./icons.js";
import { STRINGS } from "./strings.js";
import { S } from "./store.js";

/* ---------------- i18n & formatting ---------------- */
export function t(key, vars = {}) {
  const s = STRINGS[S.lang]?.[key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const inr = n => n == null || !isFinite(n) ? "—" : (n < 0 ? "−₹" : "₹") + Math.abs(Math.round(n)).toLocaleString("en-IN");
export function months() { return t("months").split(","); }
export function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return `${d.getDate()} ${months()[d.getMonth()]}`;
}
export const market = m => String(m || "").replace(/ APMC$/i, "");

/* ---------------- icons ---------------- */
export function icon(name, size = 22, sw = 1.75) {
  const shapes = ICONS[name] || [];
  const inner = shapes.map(s => s[0] === "p" ? `<path d="${s[1]}"/>` : `<circle cx="${s[1]}" cy="${s[2]}" r="${s[3]}"/>`).join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
export const TILE = { blue: "#0A84FF", green: "#34C759", orange: "#FF9500", gray: "#8E8E93", indigo: "#5856D6", purple: "#AF52DE", pink: "#FF2D55", teal: "#30B0C7", red: "#FF3B30" };
export const tile = (name, color) => `<span class="tile" style="background:${TILE[color] || color}">${icon(name, 19, 2)}</span>`;

/* ---------------- lists ---------------- */
export function section(title, rows, foot = "") {
  return `<div class="section">${title ? `<div class="section-title">${title}</div>` : ""}<div class="list">${rows.join("")}</div>${foot ? `<div class="section-foot">${foot}</div>` : ""}</div>`;
}
/** row({title, sub, value, valueHtml, tile, lead, href, action, chev, right}) */
export function row(o) {
  const tag = o.href ? "a" : o.action ? "button" : "div";
  const attrs = o.href ? `href="${o.href}"` : o.action ? `type="button" data-action="${o.action}"${o.data ? ` data-v="${esc(o.data)}"` : ""}` : "";
  const chev = o.chev ?? (o.href || o.action) ? `<span class="chev">${icon("chevronRight", 18, 2)}</span>` : "";
  return `<${tag} class="row ${o.tile ? "has-tile" : ""}" ${attrs}>${o.tile || ""}${o.lead || ""}
    <span class="main"><span class="title">${o.title}</span>${o.sub ? `<span class="sub">${o.sub}</span>` : ""}</span>
    ${o.right ?? (o.valueHtml ? `<span class="value">${o.valueHtml}</span>` : o.value != null ? `<span class="value">${o.value}</span>` : "")}${o.chev === false ? "" : chev}</${tag}>`;
}

/* ---------------- controls ---------------- */
export function seg(id, options, value, cls = "") {
  return `<div class="seg ${cls}" data-seg="${id}">${options.map(([v, label]) => `<button type="button" data-val="${esc(v)}" class="${String(v) === String(value) ? "on" : ""}">${label}</button>`).join("")}<span class="thumb"></span></div>`;
}
export function placeThumbs(root = document) {
  root.querySelectorAll(".seg").forEach(s => {
    const on = s.querySelector("button.on"), th = s.querySelector(".thumb");
    s.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===on)));
    if (on && th) { th.style.left = on.offsetLeft + "px"; th.style.width = on.offsetWidth + "px"; }
  });
}
export const sw = (id, on) => `<input type="checkbox" class="switch" data-switch="${id}" ${on ? "checked" : ""} role="switch">`;
export const stepper = (id, value, label) => `<span class="stepper" data-stepper="${id}"><button type="button" data-d="-1" aria-label="−">${icon("minus", 18, 2)}</button><span>${label ?? value}</span><button type="button" data-d="1" aria-label="+">${icon("plus", 18, 2)}</button></span>`;

/* ---------------- sheet & toast ---------------- */
let onClose = null;
export function openSheet(title, html, close) {
  document.getElementById("sheet-title").textContent = title || "";
  document.getElementById("sheet-done").textContent = t("common.done");
  document.getElementById("sheet-body").innerHTML = html;
  document.getElementById("sheet-body").scrollTop = 0;
  document.getElementById("sheet").classList.add("show");
  document.getElementById("scrim").classList.add("show");
  onClose = close || null;
  requestAnimationFrame(() => placeThumbs(document.getElementById("sheet")));
}
export function closeSheet() {
  document.getElementById("sheet").classList.remove("show");
  document.getElementById("scrim").classList.remove("show");
  if (onClose) { const f = onClose; onClose = null; f(); }
}
export function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2200);
}

/* ---------------- charts ---------------- */
const median = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
export { median };
/** Stocks-style price chart: smoothed history + dashed projection + range band. */
export function priceChart(hist, fan = [], msp = null, days = 90) {
  if (!hist.length) return `<div class="empty">—</div>`;
  const W = 760, H = 260, padL = 8, padR = 52, padT = 14, padB = 26, day = 864e5;
  const end = +new Date(hist.at(-1).date);
  const pts = hist.map(h => ({ t: +new Date(h.date), y: h.price })).filter(p => p.t >= end - days * day);
  const sm = pts.map((p, i) => ({ t: p.t, y: median(pts.slice(Math.max(0, i - 3), i + 4).map(q => q.y)) }));
  const proj = fan.map(f => ({ t: end + f.h * day, ...f }));
  const t0 = sm[0].t, t1 = proj.length ? proj.at(-1).t : end;
  const ys = [...sm.map(p => p.y), ...proj.flatMap(p => [p.lo, p.hi])];
  if (msp) ys.push(msp);
  let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * .12 || 20; y0 -= pad; y1 += pad;
  const X = t => padL + (t - t0) / (t1 - t0 || 1) * (W - padL - padR), Y = v => padT + (1 - (v - y0) / (y1 - y0)) * (H - padT - padB);
  const line = sm.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)} ${Y(p.y).toFixed(1)}`).join("");
  const last = sm.at(-1);
  const area = `${line}L${X(last.t)} ${H - padB}L${X(sm[0].t)} ${H - padB}Z`;
  const band = proj.length ? `M${X(last.t)} ${Y(last.y)}` + proj.map(p => `L${X(p.t)} ${Y(p.hi)}`).join("") + [...proj].reverse().map(p => `L${X(p.t)} ${Y(p.lo)}`).join("") + "Z" : "";
  const projLine = proj.length ? `M${X(last.t)} ${Y(last.y)}` + proj.map(p => `L${X(p.t)} ${Y(p.mid)}`).join("") : "";
  const ticks = [0, .5, 1].map(f => y0 + pad + f * (y1 - y0 - 2 * pad));
  const xt = [t0, (t0 + end) / 2, end].map(tt => `<text class="axis" x="${X(tt)}" y="${H - 6}" text-anchor="middle">${fmtDate(new Date(tt).toISOString().slice(0, 10))}</text>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    <defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--crop)" stop-opacity=".22"/><stop offset="1" stop-color="var(--crop)" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map(v => `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${W - padR + 8}" y="${Y(v) + 4}">${Math.round(v)}</text>`).join("")}
    ${msp ? `<line class="msp" x1="${padL}" x2="${W - padR}" y1="${Y(msp)}" y2="${Y(msp)}"/><text class="axis" x="${W - padR + 8}" y="${Y(msp) + 4}">MSP</text>` : ""}
    <path class="area" d="${area}"/>${band ? `<path class="band" d="${band}"/>` : ""}
    <path class="line" d="${line}"/>${projLine ? `<path class="proj" d="${projLine}"/>` : ""}
    <circle class="now" cx="${X(last.t)}" cy="${Y(last.y)}" r="5"/>
    ${xt}</svg>`;
}

/* ---------------- count-up ---------------- */
export function countUp(el, to, fmt = inr, ms = 700) {
  if (!el) return;
  if (document.documentElement.dataset.motion === "reduce") { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
