import { bestTransport, parse, saath } from "../../scripts/static_api";
import snapshot from "./pack.json";

const pack: any = snapshot;
function compare({home, commodity, qty, costs}:any) {
  const routes = pack.routes[home+"_"+commodity] ?? {};
  const rows = Object.keys(routes).map(name=>{
    const r = pack.markets[name], km=routes[name];
    const vehicle=bestTransport(pack.extra,qty,km)!;
    const gross=r.level*qty, labour=costs.labour_per_qtl*qty;
    const commission=gross*costs.commission_pct/100, fee=gross*costs.mandi_fee_pct/100;
    const net=Math.round(gross-labour-vehicle.cost-commission-fee);
    return {...r,km,vehicle,transport:vehicle.cost,gross,net,commission,mandi_fee:fee,labour};
  }).sort((a,b)=>b.net-a.net);
  const best=rows[0], baseline=rows.find(x=>x.district===home) ?? [...rows].sort((a,b)=>a.km-b.km)[0];
  const top=[...rows].sort((a,b)=>b.price-a.price)[0];
  return {home,commodity,qty,costs,rows,best,baseline,highest_quote:top,quote_trap:top!==best,
    count_fresh:rows.length,gain_vs_home:best?best.net-baseline.net:0,data_end:pack.meta.data_end};
}

export async function offline(path:string, body:any) {
  const [route,query]=path.split("?");
  switch(route){
    case "/api/atlas": return pack.atlas;
    case "/api/model": return pack.model;
    case "/api/parchi/sample": return pack.sample;
    case "/api/meta": return pack.meta;
    case "/api/compare": return compare(body);
    case "/api/saath": return saath(body,pack.extra);
    case "/api/pulse": {
      const q=new URLSearchParams(query);
      const key=q.get("district")+"_"+q.get("commodity");
      const history=(pack.history[key]??[]).map(([date,price]:[string,number])=>({date,price}));
      const markets=Object.keys(pack.routes[key]??{}).map(k=>pack.markets[k])
        .filter(r=>r.district===q.get("district")).map(r=>({p7:r.pulse_7,p14:r.pulse_14,p28:r.pulse_28}));
      return {history,markets,msp:{has_msp:false}};
    }
    case "/api/ask": {
      const parsed=await parse(body.text,body.home,pack.extra);
      const en=body.lang==="en";
      if(!parsed.commodity||!parsed.qty) return {parsed,reply:en?"Include a crop and quantity in quintals.":"फ़सल और मात्रा क्विंटल में बताएं।"};
      const cmp=compare({...parsed,costs:body.costs}), b=cmp.best;
      const money=b?"₹"+b.net.toLocaleString("en-IN"):"";
      const reply=b?(en?`After costs for ${cmp.qty} q at ${b.market}, about ${money}. Confirm the price before travelling.`:
        `${cmp.qty} क्विंटल पर ${b.market} में खर्च के बाद करीब ${money}। निकलने से पहले भाव पूछ लें।`):(en?"No saved quote.":"भाव उपलब्ध नहीं।");
      return {parsed,compare:cmp,reply:cmp.data_end+" · "+reply};
    }
    default: throw new Error("Connect a Bhav server in Settings");
  }
}
