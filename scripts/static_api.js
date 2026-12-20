/* Static-mode API for the GitHub Pages demo.
   Answers the web app's /api/* calls from JSON files pre-computed by scripts/export_static.py
   (the same Python engine, run on live Agmarknet data). Copied to js/static-api.js on export. */

const QTYS = [25, 50, 100, 200];
const cache = new Map();
let EXTRA = null;

const nearestQ = q => QTYS.reduce((a, b) => (Math.abs(b - q) < Math.abs(a - q) ? b : a));
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function file(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch("data/" + path).then(r => {
      if (!r.ok) throw new Error("No data for this choice in the demo snapshot.");
      return r.json();
    }));
  }
  return cache.get(path);
}

const extra = async () => (EXTRA ??= await file("extra.json"));

/* ---------- truck pooling: same maths as app/engine.py (best_transport, saath) ---------- */
function roadKm(ex, a, b) {
  if (a === b) return ex.intra_km;
  const [la1, lo1] = ex.coords[a], [la2, lo2] = ex.coords[b];
  const r = Math.PI / 180, dl = (la2 - la1) * r, dg = (lo2 - lo1) * r;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dg / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * ex.road_factor * 10) / 10;
}
export function bestTransport(ex, qty, km) {
  let best = null;
  for (const [key, v] of Object.entries(ex.vehicles)) {
    const trips = Math.max(1, Math.ceil(qty / v.cap));
    const cost = trips * Math.max(v.min, v.per_km * km);
    if (!best || cost < best.cost) best = { vehicle: key, label: v.label, hi: v.hi, trips, cost: Math.round(cost) };
  }
  return best;
}
export async function saath(b, preset) {
  const ex = preset || await extra();
  const km = roadKm(ex, b.home, b.market_district);
  const alone = bestTransport(ex, b.my_qty, km);
  const total = b.my_qty + b.neighbours.reduce((a, x) => a + x, 0);
  const pooled = bestTransport(ex, total, km);
  const share = pooled.cost * b.my_qty / total;
  const eachAlone = [b.my_qty, ...b.neighbours].reduce((a, q) => a + bestTransport(ex, q, km).cost, 0);
  return {
    market_district: b.market_district, km, farmers: 1 + b.neighbours.length, total_qty: total, alone, pooled,
    my_cost_alone: alone.cost, my_cost_pooled: Math.round(share), my_saving: Math.round(alone.cost - share),
    my_saving_per_qtl: b.my_qty ? Math.round((alone.cost - share) / b.my_qty * 10) / 10 : 0,
    village_saving: Math.round(eachAlone - pooled.cost),
  };
}

/* ---------- free-text parsing: the rule parser from app/advisor.py ---------- */
const DIGITS = { "०": 0, "१": 1, "२": 2, "३": 3, "४": 4, "५": 5, "६": 6, "७": 7, "८": 8, "९": 9 };
export async function parse(text, defaultHome, preset) {
  const ex = preset || await extra();
  const raw = text.replace(/[०-९]/g, d => DIGITS[d]);
  const t = raw.toLowerCase();
  let crop = null;
  for (const [name, aliases] of Object.entries(ex.aliases)) if (aliases.some(a => t.includes(a) || raw.includes(a))) { crop = name; break; }
  let qty = null;
  const units = [[/(\d+(?:\.\d+)?)\s*(?:quintal|quintals|qtl|q\b|kuntal|kwintal|क्विंटल|कुंतल|कुन्तल)/, 1],
                 [/(\d+(?:\.\d+)?)\s*(?:ton|tonne|tonnes|टन)/, 10], [/(\d+(?:\.\d+)?)\s*(?:kg|kilo|किलो)/, 0.01]];
  for (const [re, mult] of units) { const m = t.match(re); if (m) { qty = +m[1] * mult; break; } }
  if (qty == null) { const m = t.match(/(\d+(?:\.\d+)?)\s*(?:bori|bora|bag|bags|बोरी|बोरा|katta|कट्टा)/); if (m) qty = +m[1] * (crop ? ex.bag_kg[crop] : 50) / 100; }
  if (qty == null) { const m = t.match(/\b(\d{1,4})\b/); if (m) qty = +m[1]; }
  let home = null, len = 0;
  for (const [key, names] of Object.entries(ex.district_names)) for (const n of names) {
    if (n && (raw.includes(n) || t.includes(n.toLowerCase())) && n.length > len) { home = key; len = n.length; }
  }
  return { commodity: crop, qty, home: home || defaultHome, home_given: !!home, intent: "sell", parser: "rules" };
}

async function answer(text, home, lang) {
  const p = await parse(text, home);
  const en = lang === "en";
  if (!p.commodity) return { parsed: p, need: "commodity", reply: en ? "Which crop are you selling? Potato, wheat, paddy, mustard, onion or tomato." : "कौन सी फ़सल बेचनी है? आलू, गेहूं, धान, सरसों, प्याज़ या टमाटर?" };
  if (!p.qty) return { parsed: p, need: "qty", reply: en ? `How much ${p.commodity.toLowerCase()} do you have, in quintals or bags?` : "कितना है? क्विंटल या बोरी में बताइए।" };
  const f = await file(`compare/${p.home}_${p.commodity}_${nearestQ(p.qty)}.json`);
  return { parsed: p, ...f, reply: en ? f.reply_en : f.reply_hi };
}

/* ---------- WhatsApp simulator, with the farmer's memory in this browser ---------- */
const GREET = ["hi", "hello", "namaste", "नमस्ते", "help", "मदद", "start", "menu", "हेलो"];
const REPEAT = ["bhav", "भाव", "aaj", "आज", "आज का भाव", "today", "price", "rate", "दाम"];
const FORGET = ["delete", "stop", "forget", "हटाओ", "मिटाओ", "भूल जाओ", "बंद"];
async function chat(text) {
  const ex = await extra();
  let prof = {};
  try { prof = JSON.parse(localStorage.getItem("bhav.wa") || "{}"); } catch {}
  const t = text.trim(), low = t.toLowerCase(), lang = prof.lang || "hi";
  const keep = () => { try { localStorage.setItem("bhav.wa", JSON.stringify(prof)); } catch {} };
  if (FORGET.includes(low)) { prof = {}; keep(); return { reply: lang === "en" ? "Your details are deleted." : "आपकी जानकारी हटा दी गई।", profile: {} }; }
  if (["english", "eng", "angrezi"].includes(low)) { prof.lang = "en"; keep(); return { reply: ex.help.en, profile: prof }; }
  if (["hindi", "हिंदी", "हिन्दी"].includes(low)) { prof.lang = "hi"; keep(); return { reply: ex.help.hi, profile: prof }; }
  if (!t || GREET.includes(low)) return { reply: ex.help[lang], profile: prof };
  const p = await parse(t, prof.district || "Kannuj");
  const crop = p.commodity || prof.crop, qty = p.qty || prof.qty, home = p.home_given ? p.home : (prof.district || p.home);
  if (!crop) return { reply: lang === "en" ? "Which crop? Potato, wheat, paddy, mustard, onion or tomato." : "कौन सी फ़सल? आलू, गेहूं, धान, सरसों, प्याज़ या टमाटर।", profile: prof };
  if (!qty) { Object.assign(prof, { crop, district: home }); keep(); return { reply: lang === "en" ? "How much? e.g. 50 quintal or 100 bags." : "कितना है? जैसे: 50 क्विंटल या 100 बोरी।", profile: prof }; }
  Object.assign(prof, { crop, qty, district: home }); keep();
  const f = await file(`compare/${home}_${crop}_${nearestQ(qty)}.json`);
  return { reply: lang === "en" ? f.wa_en : f.wa_hi, profile: prof };
}

/* ---------- router ---------- */
export async function staticApi(path, body) {
  const [route, qs] = path.split("?");
  const q = new URLSearchParams(qs || "");
  switch (route) {
    case "/api/meta": return file("meta.json");
    case "/api/atlas": return file("atlas.json");
    case "/api/model": return file("model.json");
    case "/api/parchi/sample": return file("parchi_sample.json");
    case "/api/compare": return (await file(`compare/${body.home}_${body.commodity}_${nearestQ(body.qty)}.json`)).compare;
    case "/api/pulse": return file(`pulse/${q.get("district")}_${q.get("commodity")}.json`);
    case "/api/hold": return file(`hold/${q.get("commodity")}_${slug(q.get("market"))}_${nearestQ(+q.get("qty") || 50)}.json`);
    case "/api/saath": return saath(body);
    case "/api/ask": return answer(body.text, body.home, body.lang);
    case "/api/chat": return chat(body.text);
    case "/api/parchi": throw new Error("Reading a slip photo needs the live server. Try the sample slip.");
    default: throw new Error("Not available in the demo.");
  }
}
