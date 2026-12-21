import {roadMatrix,roadSketch,packDepot} from "./roads.js";
import qrGenerator from "./vendor/qrcode.js";
import qrRead from "./vendor/jsqr.js";

// Offline logistics, ledger and store-and-forward bulletin exchange.
// All money is integer rupees. Mesh records contain public trade fields only.
export const villageDefaults={mesh:[],ledger:[]};
export const MESH_TTL=7*86400000;
/** @typedef {{id:string,side:string,crop:string,district:string,qty:number,price:number,created:number}} Bulletin */
/** @typedef {{name:string,x:number,y:number,qty:number,index:number}} RouteStop */
/** @typedef {{path:RouteStop[],km:number,qty:number,cost:number,roadPoints?:number[][]}} Trip */
/** @typedef {{cost:number,trips:Trip[]}} RoutePlan */
const LIMIT=100, PREFIX="BHAV-MESH/1\n";
const whole=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const number=v=>String(v).trim()!==""&&/^\d+$/.test(String(v))?Number(v):NaN;
const text=(s,max)=>typeof s==="string"&&s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
function recordId(now){
  return now.toString(36)+"-"+Math.random().toString(36).slice(2,12);
}
/** @returns {Bulletin|null} */
function meshRecord(r,now){
  if(!r||!text(r.id,40)||!["sell","buy"].includes(r.side)||!text(r.crop,48)||!text(r.district,48)||
    !whole(r.qty,1,10000)||!whole(r.price,1,99999)||!whole(r.created,0,now+300000))return null;
  if(r.created+MESH_TTL<=now)return null;
  return {id:r.id,side:r.side,crop:r.crop,district:r.district,qty:r.qty,price:r.price,created:r.created};
}
/** @returns {Bulletin[]} */
function activeMesh(rows,now){
  return rows.map(r=>meshRecord(r,now)).filter(Boolean).sort((a,b)=>b.created-a.created).slice(0,LIMIT);
}
export function newBulletin(fields,now=Date.now()){
  const entry=meshRecord({...fields,id:recordId(now),created:now,qty:number(fields.qty),price:number(fields.price)},now);
  if(!entry)throw Error("invalid");
  return entry;
}
export function meshPackets(rows,now=Date.now()){
  const active=activeMesh(rows,now),packets=[];
  for(let offset=0;offset<active.length;offset+=20)packets.push(PREFIX+JSON.stringify({records:active.slice(offset,offset+20)}));
  return packets;
}
export function meshPacket(rows,now=Date.now()){
  return PREFIX+JSON.stringify({records:activeMesh(rows,now).slice(0,20)});
}
export function mergePacket(existing,packet,now=Date.now()){
  if(typeof packet!=="string"||packet.length>24000||!packet.startsWith(PREFIX))throw Error("packet");
  const incoming=JSON.parse(packet.slice(PREFIX.length));
  if(!Array.isArray(incoming.records)||incoming.records.length>20)throw Error("packet");
  const index=new Map(activeMesh(existing,now).map(r=>[r.id,r]));
  let added=0,expired=0;
  for(const raw of incoming.records){
    const row=meshRecord(raw,now);
    if(!row){
      if(raw&&whole(raw.created,0,now)&&raw.created+MESH_TTL<=now){expired++;continue;}
      throw Error("packet");
    }
    const prior=index.get(row.id);
    if(prior&&JSON.stringify(prior)!==JSON.stringify(row))throw Error("conflict");
    if(!prior){index.set(row.id,row);added++;}
  }
  return {rows:activeMesh([...index.values()],now),added,expired};
}
export function visibleMesh(rows,now=Date.now()){return activeMesh(rows,now);}

// One bulletin per camera-readable QR; the text packet can carry up to 20.
export function bulletinQR(row,now=Date.now()){
  const packet=meshPacket([row],now);
  if(!activeMesh([row],now).length)throw Error("expired");
  const qr=qrGenerator(0,"M");
  qr.addData("BM1:"+encodeURIComponent(packet),"Byte");
  qr.make();
  return qr.createSvgTag({cellSize:4,margin:16,scalable:true});
}
export function readBulletinQR(rgba,width,height){
  if(!whole(width,1,1200)||!whole(height,1,1200)||rgba.length!==width*height*4)throw Error("image");
  const result=qrRead(new Uint8ClampedArray(rgba),width,height,{inversionAttempts:"attemptBoth"});
  if(!result?.data.startsWith("BM1:"))throw Error("qr");
  return decodeURIComponent(result.data.slice(4));
}

// Small exact capacitated route optimizer. Coordinates are local road-distance
// estimates on a 2D grid in km; the user can adjust the road multiplier.
export const routeDefaults={mode:"estimate",packId:"kannauj",depotLat:"27.05538",depotLon:"79.91631",capacity:"60",perKm:"24",dispatch:"300",factor:"120",stops:[
  {name:"A",x:"4",y:"1",qty:"20"},{name:"B",x:"5",y:"4",qty:"25"},
  {name:"C",x:"-3",y:"2",qty:"30"},{name:"D",x:"-5",y:"1",qty:"15"}]};
export const roadRouteDefaults={...routeDefaults,mode:"road",stops:[
  {name:"A",x:"27.0582",y:"79.93055",qty:"20"},{name:"B",x:"27.03947",y:"79.92096",qty:"25"},
  {name:"C",x:"27.07316",y:"79.88437",qty:"30"},{name:"D",x:"27.06249",y:"79.86594",qty:"15"}]};
const decimal=v=>/^-?\d+(?:\.\d+)?$/.test(String(v))?Number(v):NaN;
const signed=v=>/^-?\d+$/.test(String(v))?Number(v):NaN;
export function routeWithBulletin(route,record){
  if(record?.side!=="sell"||!whole(record.qty,1,10000)||route.stops.length>=6)throw Error("route");
  const name="Lot "+record.id.slice(-7);
  if(route.stops.some(s=>s.name===name))throw Error("duplicate");
  return {...route,stops:[...route.stops,{name,x:"",y:"",qty:String(record.qty)}]};
}
export function routeForPack(route,pack){
  const [lat,lon]=packDepot(pack);
  return {...route,mode:"road",packId:"custom",depotLat:String(lat),depotLon:String(lon),stops:route.stops.map(s=>({...s,x:"",y:""}))};
}
/** @param {any} input @param {any} [pack] */
export function optimizeRoutes(input,pack=undefined){
  const cap=number(input.capacity),perKm=number(input.perKm),dispatch=number(input.dispatch),factor=number(input.factor);
  if(!whole(cap,1,10000)||!whole(perKm,1,10000)||!whole(dispatch,0,100000)||!whole(factor,100,300)||
    !Array.isArray(input.stops)||input.stops.length<1||input.stops.length>6)return null;
  const roadMode=input.mode==="road",parse=roadMode?decimal:signed;
  const stops=input.stops.map(s=>({name:s.name,x:parse(s.x),y:parse(s.y),qty:number(s.qty)})).filter(s=>s.qty!==0).map((s,i)=>({...s,index:i+1}));
  if(!stops.length||new Set(stops.map(s=>s.name)).size!==stops.length||stops.some(s=>!text(s.name,20)||!(roadMode?Number.isFinite(s.x)&&Number.isFinite(s.y):whole(s.x,-100,100)&&whole(s.y,-100,100))||!whole(s.qty,1,cap)))return null;
  const origin={x:roadMode?decimal(input.depotLat):0,y:roadMode?decimal(input.depotLon):0,index:0},n=stops.length,full=(1<<n)-1;
  if(roadMode&&input.packId==="custom"&&!pack)return null;
  const roads=roadMode?roadMatrix([origin,...stops].map(s=>({lat:s.x,lon:s.y})),input.packId==="custom"?pack:undefined):null;
  if(roadMode&&!roads)return null;
  const distance=(a,b)=>roads?roads.distances[a.index][b.index]:Math.hypot(a.x-b.x,a.y-b.y)*factor/100;
  /** @type {(Trip|null)[]} */
  const plans=Array(full+1).fill(null);
  for(let mask=1;mask<=full;mask++){
    const selected=stops.filter((_,i)=>mask&(1<<i));
    if(selected.reduce((sum,s)=>sum+s.qty,0)>cap)continue;
    /** @type {{path:RouteStop[],km:number}|null} */
    let best=null;
    function visit(path,left,km,last){
      if(!left.length){
        const total=km+distance(last,origin);
        if(!best||total<best.km)best={path,km:total};
        return;
      }
      left.forEach((s,i)=>visit([...path,s],left.filter((_,j)=>j!==i),km+distance(last,s),s));
    }
    visit([],selected,0,origin);
    const qty=selected.reduce((sum,s)=>sum+s.qty,0);
    if(best)plans[mask]={path:best.path,km:best.km,qty,cost:Math.round(best.km*perKm)+dispatch};
  }
  /** @type {(RoutePlan|null)[]} */
  const dp=[{cost:0,trips:[]}];
  for(let mask=1;mask<=full;mask++){
    /** @type {RoutePlan|null} */
    let best=null;
    const first=mask&-mask;
    for(let subset=mask;subset;subset=(subset-1)&mask){
      if(!(subset&first)||!plans[subset]||!dp[mask^subset])continue;
      const trip=plans[subset],prior=dp[mask^subset];
      if(!trip||!prior)continue;
      const cost=trip.cost+prior.cost;
      if(!best||cost<best.cost)best={cost,trips:[trip,...prior.trips]};
    }
    dp[mask]=best;
  }
  const best=dp[full];
  if(!best)return null;
  let standalone=0;
  for(let i=0;i<n;i++)standalone+=plans[1<<i]?.cost||0;
  const qty=stops.reduce((sum,s)=>sum+s.qty,0);
  let charged=0,units=0;
  /** @type {{name:string,cost:number}[]} */
  const shares=stops.map(s=>{
    units+=s.qty;
    const cost=Math.round(best.cost*units/qty)-charged;
    charged+=cost;
    return {name:s.name,cost};
  });
  if(roads){for(const trip of best.trips){const order=[origin,...trip.path,origin];trip.roadPoints=order.slice(1).flatMap((p,i)=>roads.path(order[i].index,p.index));}}
  return {...best,standalone,saving:standalone-best.cost,shares,qty,mode:roadMode?"road":"estimate",roadDate:roads?.date,roadSvg:roads?roadSketch(best.trips):"",accessMeters:roads?Math.round(Math.max(...roads.snaps.map(s=>s.access))):0};
}

// Ledger parser supports simple amount-first or amount-last Hindi/English
// phrases. Entries model cash received/paid; pending commitments are separate.
const categories={
  seed:/seed|बीज/i, labor:/labou?r|wages|मजदूरी|मज़दूरी/i, fuel:/diesel|fuel|डीजल|डीज़ल|ईंधन/i,
  fertilizer:/fertili[sz]er|खाद|उर्वरक/i, freight:/freight|transport|भाड़ा|किराया/i,
  sale:/sale|sold|received|बेचा|बिक्री|मिला|प्राप्त/i
};
export function parseLedger(input){
  if(typeof input!=="string"||input.length>140)return null;
  const digits=input.replace(/[०-९]/g,d=>String("०१२३४५६७८९".indexOf(d))).replace(/,/g,"");
  const values=digits.match(/\d+/g);
  if(!values||values.length!==1||/\d\.\d/.test(digits))return null;
  const amount=Number(values[0]);
  if(!whole(amount,1,10000000))return null;
  const found=Object.entries(categories).filter(([,re])=>re.test(digits));
  if(found.length!==1)return null;
  const category=found[0][0];
  const income=category==="sale";
  return {amount,kind:income?"income":"expense",category,note:input.trim()};
}
export function newLedger(entry,now=Date.now()){
  if(!entry||!whole(entry.amount,1,10000000)||!["income","expense"].includes(entry.kind)||
    !text(entry.note,140)||!text(entry.category,20))throw Error("invalid");
  return {...entry,id:recordId(now),created:now};
}
export function financeSummary(rows,fields){
  const cash=number(fields.cash),due=number(fields.due),future=number(fields.future),yieldQty=number(fields.yieldQty);
  if(!whole(cash,0,10000000)||!whole(due,0,10000000)||!whole(future,0,10000000)||!whole(yieldQty,1,10000))return null;
  const income=rows.filter(r=>r.kind==="income").reduce((s,r)=>s+r.amount,0);
  const expenses=rows.filter(r=>r.kind==="expense").reduce((s,r)=>s+r.amount,0);
  const balance=cash+income-expenses;
  const projected=balance+due-future;
  const costs=expenses+future;
  return {income,expenses,balance,projected,breakEven:Math.ceil(costs/yieldQty),gap:Math.max(0,-projected)};
}
export const financeDefaults={cash:"5000",due:"0",future:"4000",yieldQty:"50"};
/** @param {any} value @param {number} [now] @param {any} [pack] */
export function loadVillage(value,now=Date.now(),pack=undefined){
  const defaults={mesh:[],ledger:[],route:JSON.parse(JSON.stringify(routeDefaults)),finance:{...financeDefaults}};
  if(!value||typeof value!=="object")return defaults;
  const mesh=Array.isArray(value.mesh)?activeMesh(value.mesh.slice(0,200),now):[];
  const ledger=Array.isArray(value.ledger)?value.ledger.slice(-500).filter(row=>row&&
    text(row.id,40)&&whole(row.created,0,now+300000)&&whole(row.amount,1,10000000)&&
    ["income","expense"].includes(row.kind)&&text(row.category,20)&&text(row.note,140)):[];
  return {mesh,ledger,route: value.route&&optimizeRoutes(value.route,pack)?{...routeDefaults,...value.route}:defaults.route,
    finance:value.finance&&financeSummary(ledger,value.finance)?value.finance:defaults.finance};
}
export function villageText(hi){
  const t=(en,h)=>hi?h:en;
  return {
    title:t("Village hub","गाँव साथी"),sub:t("Local exchange · Logistics · Money","स्थानीय लेनदेन · ढुलाई · हिसाब"),
    mesh:t("Village Mesh","गाँव नेटवर्क"),route:t("Route optimizer","ढुलाई योजना"),money:t("Financial Copilot","पैसे का साथी"),
    back:t("Home","होम"),sale:t("Selling","बेचना"),buy:t("Buying","खरीदना"),crop:t("Crop","फ़सल"),district:t("District","ज़िला"),
    qty:t("Quantity (q)","मात्रा (क्विंटल)"),price:t("Price ₹/q","भाव ₹/क्विंटल"),
    post:t("Create bulletin","सूचना बनाएँ"),share:t("Share packet","पैकेट साझा करें"),import:t("Import packet","पैकेट जोड़ें"),
    packet:t("Paste received packet here","मिला पैकेट यहाँ चिपकाएँ"),
    qr:t("Show bulletin QR","सूचना का QR दिखाएँ"),scan:t("Scan a bulletin QR","सूचना का QR स्कैन करें"),
    qrNote:t("Show on one phone and photograph it from the other. Forward imported bulletins in the same way.","एक फ़ोन पर दिखाएँ, दूसरे से फोटो लें। मिली सूचना भी आगे भेजें।"),
    meshNote:t("Share a packet using a nearby transfer or messaging app, then paste it on another phone. Seven-day expiry. Each recipient can keep or forward a copy. No identity verification or automatic booking.","पास के फ़ोन से पैकेट साझा करें, फिर दूसरे फ़ोन पर चिपकाएँ। सात दिन में समाप्त। पाने वाला प्रति रख या आगे भेज सकता है। पहचान या बुकिंग सत्यापित नहीं है।"),
    useRoute:t("Add to collection plan","ढुलाई योजना में जोड़ें"),routeFromMesh:t("Set this collection point’s coordinates before calculating.","गणना से पहले इस जगह की दूरी भरें।"),routeLedger:t("Review freight in ledger","ढुलाई का खर्च खाते में देखें"),
    clear:t("Remove","हटाएँ"),empty:t("No saved entries yet","अभी कोई रिकॉर्ड नहीं"),error:t("Check the values or packet","आँकड़े या पैकेट जाँचें"),
    saved:t("Saved on this device","फ़ोन पर सेव हुआ"),imported:t("New bulletins imported","नई सूचनाएँ जुड़ीं"),
    cap:t("Truck capacity (q)","गाड़ी क्षमता (क्विंटल)"),km:t("₹ per km","₹ प्रति किमी"),dispatch:t("₹ per trip","₹ प्रति चक्कर"),factor:t("Road factor (%)","सड़क का गुणक (%)"),
    addStop:t("Add collection point","नई जगह जोड़ें"),stop:t("Collection point","माल उठाने की जगह"),name:t("Name","नाम"),x:t("East / west km","पूरब / पश्चिम किमी"),y:t("North / south km","उत्तर / दक्षिण किमी"),
    importRoad:t("Import local road map","स्थानीय सड़क नक्शा जोड़ें"),customRoad:t("Use imported map","जोड़ा नक्शा इस्तेमाल करें"),roadMode:t("Kannauj road example","कन्नौज सड़क उदाहरण"),estimateMode:t("Distance estimate","दूरी का अनुमान"),roadNote:t("OpenStreetMap roads for the loaded local map. Latitude and longitude must be within 500 m of a mapped routable node. Off-road access is estimated; confirm truck restrictions and actual road conditions.","लोड किए क्षेत्र की OpenStreetMap सड़कें। अक्षांश व देशांतर सड़क के नोड से 500 मीटर के भीतर हों। सड़क तक की दूरी अनुमानित है; रास्ता पक्का करें।"),
    depotLat:t("Depot latitude","केंद्र का अक्षांश"),depotLon:t("Depot longitude","केंद्र का देशांतर"),lat:t("Latitude","अक्षांश"),lon:t("Longitude","देशांतर"),roadError:t("No connected road path in the offline map. Check coordinates or reduce the stops.","ऑफ़लाइन नक्शे में रास्ता नहीं मिला। जगह जाँचें या कम करें।"),
    routeNote:t("Set collection coordinates relative to the depot; negative values mean west or south. Zero quantity removes a stop. Routes use estimated distances with a road factor, so confirm actual roads and access before dispatch.","केंद्र से जगह की दूरी भरें; ऋणात्मक संख्या पश्चिम या दक्षिण है। शून्य मात्रा से जगह हटेगी। असली सड़क व रास्ता पक्का करें।"),
    routeCost:t("Shared trips","साझे चक्कर"),separate:t("Separate trips","अलग चक्कर"),saving:t("Estimated saving","अनुमानित बचत"),shares:t("Cost share by weight","वज़न के अनुसार लागत"),
    cash:t("Starting cash ₹","शुरुआती नकद ₹"),due:t("Expected receipts ₹","अपेक्षित आमदनी ₹"),future:t("Upcoming costs ₹","आने वाला खर्च ₹"),yieldQty:t("Expected harvest (q)","अनुमानित उपज"),
    entry:t("Transaction text","लेनदेन लिखें"),example:t("e.g. diesel 850 or sold 12000","जैसे डीज़ल 850 या बिक्री 12000"),
    categoryNames:{seed:t("Seed","बीज"),labor:t("Labor","मज़दूरी"),fuel:t("Fuel","डीज़ल"),fertilizer:t("Fertilizer","खाद"),freight:t("Freight","भाड़ा"),sale:t("Sale","बिक्री")},
    review:t("Review entry","रिकॉर्ड जाँचें"),add:t("Confirm and save","पक्का करके सेव करें"),expense:t("Expense","खर्च"),income:t("Income","आमदनी"),
    balance:t("Cash balance","नकद शेष"),projected:t("After expected receipts and costs","आने वाली आमदनी और खर्च के बाद"),breakEven:t("Cost per quintal","प्रति क्विंटल लागत"),gap:t("Funding gap","नकद की कमी"),
    read:t("Read summary","सार सुनें"),financeNote:t("Enter one cash transaction at a time. Use keyboard dictation if an offline voice pack is installed. Review the detected category and amount before saving. Expected receipts are a scenario; speech needs an installed system voice.","एक बार में एक नकद लेनदेन लिखें। ऑफ़लाइन वॉइस पैक हो तो कीबोर्ड से बोलें। सेव करने से पहले श्रेणी और राशि जाँचें। अपेक्षित आमदनी अनुमान है। सुनने के लिए फ़ोन की आवाज़ चाहिए।")
  };
}
