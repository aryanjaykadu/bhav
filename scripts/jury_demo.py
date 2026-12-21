"""Build a self-contained stage demo from the checked-in native snapshot."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def read(name):
    return (root/name).read_text(encoding="utf8")

pack = json.loads(read("mobile/src/pack.json"))
assert pack["meta"]["data_end"] == "2026-12-20", "Recheck the pitch numbers before using a new snapshot."
history = [dict(date=d,price=p) for d,p in pack["history"]["Kannuj_Potato"]]
modules = [read("static/js/"+name+".js") for name in ["field","road-pack","roads","village","village-ui","produce-model","farm","farm-ui","circle","pastel","circle-ui","landscape","replay-data","replay","replay-ui","risk-model","risk","part-model","parts","condition","motor"]]
qr_source = read("static/js/vendor/qrcode.js").replace("export const ", "const ").replace("export default qrcode;", "")
qr_reader = read("static/js/vendor/jsqr.js").replace("export default jsQR;", "")
qr_bundle = "const qrGenerator=(()=>{\n"+qr_source+"\nreturn qrcode;})();\nconst qrRead=(()=>{\n"+qr_reader+"\nreturn jsQR;})();\n"
js = qr_bundle + "\n".join(line for m in modules for line in m.splitlines() if not line.startswith("import "))
js = js.replace("export default "+read("static/js/produce-model.js").split("export default ",1)[1].strip(),"const produceModel = "+read("static/js/produce-model.js").split("export default ",1)[1].strip(),1)
js = js.replace("export const ","const ").replace("export default ","const model = ").replace("export function ","function ")
css = read("static/css/app.css").split("/* Field tools */")[1]
page = """<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bhav | Is the trip worth it?</title>
<style>FIELD_CSS
#farm>header{flex-wrap:wrap;gap:10px}
#brand{display:flex;align-items:center;gap:10px}
#brand svg{width:42px;height:42px}
#farm>header a{padding:12px 15px;border-radius:18px;font-size:15px;background:#ffdfc7}
#farm>header a:last-child{background:#e8e2ff}
#tool input{margin:0}
#tool .circle{--label:#163f37;--label2:#526b64;--separator:#dae5dd;--on-accent:white}
#tool .circle h1{margin:0 0 6px}
#alertline{font-size:16px;padding:16px 20px;border-radius:20px;background:#ffedc9}

:root{--font:system-ui,sans-serif;--accent:#126149;--surface:white;--accent-tint:#def3df;--negative:#a32711}
*{box-sizing:border-box} body{font:18px var(--font);background:#f5f5ed;color:#103d32;margin:0}
a{color:inherit;text-decoration:none}button,a,input{cursor:pointer}
main{max-width:1180px;margin:auto;padding:clamp(18px,4vw,60px)}
header,footer,.pair{display:flex;justify-content:space-between;align-items:center;gap:12px}
header{font-weight:700}header a{font-size:17px}
#brand{font-size:32px;letter-spacing:-.05em}
h1{font-size:clamp(34px,5.2vw,68px);letter-spacing:-.055em;line-height:1.04;margin:40px 0 20px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin:28px 0}
.panel{background:white;padding:clamp(22px,3vw,42px);border-radius:28px}
.result{background:#093e35;color:white}
.amount{font-size:clamp(46px,5.6vw,76px);font-weight:750;letter-spacing:-.04em;margin:12px 0}
#diff{color:#cbff96}
input{accent-color:#147353;width:100%;margin:19px 0 14px;min-height:36px}
.pair{font-size:15px;color:#566a62}
#ask{border-radius:15px;background:#d8edcd;font:inherit;font-weight:700;color:inherit;padding:13px 18px;border:none}
.panel p{margin:10px 0 0;line-height:1.45}
footer{font-size:14px;color:#476055;flex-wrap:wrap}
#riskline{max-width:760px;line-height:1.55}
#tool{padding-bottom:36px}
@media(max-width:760px){.grid{grid-template-columns:1fr}body{font-size:16px}.amount{font-size:47px}h1{margin-top:30px}}
</style></head><body><main>
<section id="farm">
<header><span id="brand">BHAV_MARK Bhav</span><a href="#village">Village hub ↗</a><a href="#farm">Farm Autopilot ↗</a><a href="#circle">Farmer circle ↗</a><a href="#motor">Motor check　↗</a></header>
<div class="postcard" style="margin-top:24px"><div class="farm-art" id="art"></div><h1 style="margin-top:0">Is the trip to Jalalabad worth it?</h1>
<p>50 quintals of potatoes in Kannauj. The estimated trip is 118.5 km.</p></div>
<div class="grid">
<div class="panel"><label for="bid">Buyer’s offer per quintal</label>
<div class="amount" id="amount"></div>
<input type="range" id="bid" min="600" max="1050" step="1" value="900">
<div class="pair"><span>₹600</span><span>₹1,050</span></div>
<p><button id="ask">Try ₹760</button></p></div>
<div class="panel result" aria-live="polite">Estimated take-home pay
<div class="amount" id="total"></div><strong id="diff"></strong>
<p>Local estimate ₹31,172. The trip breaks even at <b id="floor"></b> per quintal.</p>
<p><small>Includes ₹5,688 freight, 3% fees and commission, and ₹400 labour.</small></p></div></div>
<p id="alertline" role="status"></p><div id="replay"></div><details class="risk"><summary>How often did prices fall by 5% or more?</summary><p id="riskline"></p></details>
<footer><span>Agmarknet snapshot, 20 Dec 2026. Illustrative estimates. Confirm rates before travel.</span><span>Offline demo</span></footer>
</section><section id="tool" hidden></section>
</main><script>
FIELD_JS
const cmp={qty:50,best:{market:"Jalalabad",transport:5688},baseline:{market:"Kannauj",net:31172},costs:{commission_pct:2,mandi_fee_pct:1,labour_per_qtl:8}};
const get=id=>document.getElementById(id),rupees=x=>"₹"+x.toLocaleString("en-IN");
function draw(){
 const bid=+get("bid").value, {gain,floor}=offer(cmp,bid);
 const note=warning(downside("Potato",HISTORY,"2026-12-20"),{floor},bid,false);
 get("alertline").textContent=note.title+" · "+note.body;
 get("amount").textContent=rupees(bid);
 get("total").textContent=rupees(31172+gain);
 get("floor").textContent=rupees(floor);
 get("diff").textContent=rupees(Math.abs(gain))+(gain<0?" less":" more")+" than in Kannauj";
 get("diff").style.color=gain<0?"#ffd1aa":"#cbff96";
 get("ask").textContent=bid===760?"Reset to ₹900":"Try ₹760";
}
get("art").innerHTML=landscape();
renderReplay(get("replay"),"Potato",HISTORY,"2026-12-20",50,false);
get("bid").oninput=draw;
get("ask").onclick=()=>{get("bid").value=+get("bid").value===760?900:760;draw()};
get("riskline").textContent=riskText(downside("Potato",HISTORY,"2026-12-20"),false);
const esc=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const inr=rupees,localPack=CIRCLE_PACK;
const pulse=async path=>{
 const q=new URLSearchParams(path.split("?")[1]);
 return {history:(localPack.history[q.get("district")+"_"+q.get("commodity")]||[]).map(([date,price])=>({date,price}))};
};
let stopCheck;
function show(){
 stopCheck?.();
 const active=location.hash==="#motor";
 const board=location.hash==="#circle";
 const pilot=location.hash==="#farm";
 const village=location.hash==="#village";
 get("farm").hidden=active||board||pilot||village;get("tool").hidden=!active&&!board&&!pilot&&!village;
 if(village)villageScreen(get("tool"),{lang:"en",crop:"Potato",district:"Kannuj"});
 if(pilot)farmScreen(get("tool"),localPack.meta,{lang:"en",district:"Kannuj",crop:"Potato"},pulse);
 if(board)circle(get("tool"),{...localPack.meta,circle:false},{lang:"en",district:"Kannuj",crop:"Potato",qty:50},pulse);
 if(active)stopCheck=motor(get("tool"),false);
 window.scrollTo(0,0);
}
window.onhashchange=show;draw();show();
</script></body></html>"""
out = root/"build/Bhav-Offline.html"
out.parent.mkdir(exist_ok=True)
payload = {"meta": {k:pack["meta"][k] for k in ("districts","crops","data_end")}, "history":pack["history"]}
page=page.replace("BHAV_MARK", read("static/icon.svg")).replace("CIRCLE_PACK",json.dumps(payload,separators=(",",":")).replace("<","\\u003c"))
out.write_text(page.replace("FIELD_CSS",css).replace("FIELD_JS",js).replace("HISTORY",json.dumps(history)),encoding="utf8")
print(out)
