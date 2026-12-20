// The connected API handles other farmers. Local mode has examples and drafts only.
export function circleText(hi){
  const t=(a,b)=>hi?b:a;
  return {
    title:t("Farmer circle","किसान बाज़ार"),intro:t("Buy and sell crops","फ़सल खरीदें और बेचें"),
    local:t("On this device · Examples and private drafts. Connect a Bhav server for shared listings.","इसी फ़ोन पर · उदाहरण और निजी ड्राफ़्ट। साझा बाज़ार के लिए भाव सर्वर जोड़ें।"),
    online:t("Shared board · Posts expire in 7 days. Refresh for replies.","साझा बाज़ार · पोस्ट 7 दिन तक दिखेगी। जवाब के लिए रीफ़्रेश करें।"),
    safety:t("Unverified prices. Confirm grade, weight and payment directly. No payments or binding orders here.","भाव सत्यापित नहीं हैं। गुणवत्ता, वजन और भुगतान खुद जाँचें। यहाँ भुगतान या पक्का सौदा नहीं होता।"),
    sell:t("Selling","बिक्री"),buy:t("Buying","खरीद"),mine:t("My activity","मेरी पोस्ट"),all:t("All","सभी"),
    newPost:t("New listing","नई पोस्ट"),draft:t("Save draft","ड्राफ़्ट रखें"),publish:t("Publish for 7 days","7 दिन के लिए डालें"),
    cancel:t("Cancel","वापस जाएँ"),price:t("₹ per quintal","₹ प्रति क्विंटल"),qty:t("Quintals","क्विंटल"),
    crop:t("Crop","फ़सल"),district:t("District","ज़िला"),post:t("Your listing","आपकी पोस्ट"),
    empty:t("No listings here yet.","अभी कोई पोस्ट नहीं है।"),example:t("Example","उदाहरण"),private:t("Private draft","निजी ड्राफ़्ट"),
    remove:t("Remove draft","ड्राफ़्ट हटाएँ"),close:t("Close listing","पोस्ट बंद करें"),confirm:t("Confirm removal","हटाना पक्का करें"),
    reply:t("Send price","भाव भेजें"),withdraw:t("Withdraw","वापस लें"),offered:t("Your reply","आपका जवाब"),
    share:t("Share","साझा करें"),copy:t("Copy text","कॉपी करें"),copied:t("Copied","कॉपी हुआ"),
    refresh:t("Refresh","ताज़ा करें"),error:t("Could not update. Refresh to check availability and connection.","अपडेट नहीं हुआ। कनेक्शन जाँचें और रीफ़्रेश करें।"),
    invalid:t("Use whole quintals (1–10,000) and rupees (1–99,999).","पूरे क्विंटल (1–10,000) और रुपये (1–99,999) भरें।"),
    phone:t("Phone for this agreement","इस समझौते के लिए फ़ोन"),sendPhone:t("Share phone with partner","साथी से फ़ोन साझा करें"),removePhone:t("Remove my phone","मेरा फ़ोन हटाएँ"),partnerPhone:t("Partner phone","साथी का फ़ोन"),phoneNote:t("Only your agreement partner can see the number you share. They may copy it.","केवल समझौते का साथी आपका साझा नंबर देख सकेगा। वह उसे कॉपी कर सकता है।"),
    agree:t("Accept selected price","चुना भाव स्वीकारें"),agreed:t("Agreement recorded","समझौता दर्ज हुआ"),
    cancelled:t("Agreement cancelled","समझौता रद्द"),cancelDeal:t("Cancel agreement","समझौता रद्द करें"),
    agreementNote:t("Both sides confirmed quantity and price. Arrange delivery and payment separately.","दोनों पक्षों ने मात्रा और भाव स्वीकार किए। उठान और भुगतान अलग तय करें।"),
    selected:t("Shortlisted","चुना गया"),select:t("Shortlist","चुनें"),paused:t("Replies paused","जवाब बंद"),
    waiting:t("Waiting for replies","जवाब का इंतज़ार"),near:t("My district","मेरा ज़िला"),unit:t("q","क्विंटल"),
    hint:t("Private price replies. Shortlisting signals interest only.","भाव का जवाब निजी है। चुनना केवल रुचि दिखाता है।"),
    retry:t("Try again","फिर कोशिश करें"),saved:t("Saved on this device","इसी फ़ोन पर सेव हुआ"),
    inbox:t("Responses","जवाब"),edit:t("Update price","भाव बदलें"),back:t("Home","होम")
  };
}

export function validLot(qty,price){
  return /^\d+$/.test(String(qty))&&/^\d+$/.test(String(price))&&+qty>0&&+qty<=10000&&+price>0&&+price<=99999;
}

export function localBoard(drafts,action){
  const examples=[
    ["sell","Potato","Kannuj",30,790],["buy","Wheat","Hardoi",50,2600],
    ["buy","Potato","Kannuj",25,820],["buy","Potato","Kannuj",15,805],["sell","Onion","Agra",12,1850]
  ].map(([side,crop,district,qty,price],i)=>({side,crop,district,qty,price,id:-1-i,mine:false,example:true}));
  let next=drafts;
  if(action.op==="post"){
    if(!validLot(action.qty,action.price))throw Error("invalid");
    next=[{...action,id:Date.now(),mine:true},...drafts];
  }
  if(action.op==="close")next=drafts.filter(x=>x.id!==action.id);
  return {items:[...next,...examples],drafts:next};
}

export function visibleLots(items,filter,district,crop){
  return items.filter(r=>(!district||r.district===district)&&(!crop||r.crop===crop)&&
    (filter==="mine"?r.mine||r.offered||r.deal:filter==="all"||r.side===filter));
}

export function listingText(row,words,crop,district){
  return ["Bhav",words[row.side],crop,district,row.qty+" "+words.unit,"₹"+row.price+"/"+words.unit].join(" · ");
}

// Keep thresholds apart from the model frequency. Never treat missing data as low risk.
export function warning(risk,quote,price,hi){
  const t=(a,b)=>hi?b:a;
  if(quote&&Number.isFinite(price)&&price<quote.floor){
    return {kind:"bid",title:t("This trip pays less","इस सफ़र में कम मिलेगा"),
      body:t("Below ₹"+quote.floor+"/q, the local estimate wins. Confirm the bid before booking.","₹"+quote.floor+" प्रति क्विंटल से कम पर स्थानीय बिक्री बेहतर है। गाड़ी से पहले भाव पक्का करें।")};
  }
  if(!risk)return {kind:"missing",title:t("Price signal unavailable","भाव का संकेत नहीं मिला"),
    body:t("Too few recent reports in this snapshot. Ask the mandi for a fresh quote.","इस डेटा में हाल के भाव कम हैं। मंडी से नया भाव पूछें।")};
  return {kind:risk.percent>=20?"watch":"info",
    title:t(risk.percent>=20?"Price drop watch":"Weekly price check",risk.percent>=20?"भाव गिरने की चेतावनी":"साप्ताहिक भाव जाँच"),
    body:t(risk.percent+"% of similar historical cases fell at least 5% in seven days. Check a fresh bid.",
      "मिलते-जुलते "+risk.percent+"% पुराने मामलों में 7 दिन में भाव कम से कम 5% गिरा। नया भाव पूछें।")+" · "+risk.date};
}

// Robust outlier screen. Never label a listing fraudulent or guarantee a price.
export function priceCheck(history,asOf,price,hi){
  if(!validLot(1,price))return null;
  const rows=Array.isArray(history)?history.slice(-15):[];
  // Use only the most recent continuous run. Do not pool across reporting outages.
  for(let i=rows.length-1;i>0;i--){
    if(Date.parse(rows[i].date)-Date.parse(rows[i-1].date)>4*86400000){
      rows.splice(0,i);break;
    }
  }
  const days=rows.map(r=>Date.parse(r.date)/86400000);
  const age=Date.parse(asOf)/86400000-days.at(-1);
  if(rows.length<7||!(age>=0&&age<=4)||days.at(-1)-days[0]>25||
     rows.some((r,i)=>!Number.isFinite(days[i])||(i&&days[i]<=days[i-1])||!Number.isFinite(r.price)||r.price<=0)){
    return {flag:false,text:hi?"स्थानीय तुलना उपलब्ध नहीं। भाव की पुष्टि करें।":"No comparable local reports. Confirm the rate."};
  }
  const median=xs=>{
    const a=[...xs].sort((a,b)=>a-b);
    return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
  };
  const prices=rows.map(r=>r.price),mid=median(prices);
  const mad=median(prices.map(v=>Math.abs(v-mid)));
  const flag=Math.abs(price-mid)>Math.max(.15*mid,3*1.4826*mad);
  const text=hi?"ज़िले का मध्य भाव ₹"+mid+"/क्विंटल · ":"District median ₹"+mid+"/q · ";
  const note=hi?"भाव अलग है। इकाई और गुणवत्ता जाँचें।":"Unusual price. Check units and grade.";
  return {flag,mid,text:text+rows.at(-1).date+(flag?" · "+note:"")};
}

// Divisible lots, fixed unit prices. Best marginal price first maximises
// gross proceeds (or minimises spend) for the volume within the limit.
export function planLots(items,draft){
  const {side,crop,district,qty,price}=draft;
  if(!validLot(qty,price)||!["buy","sell"].includes(side))return null;
  const sell=side==="sell",direction=sell?1:-1;
  const rows=items.filter(r=>!r.mine&&!r.reserved&&!r.matched&&r.crop===crop&&
    r.district===district&&r.side===(sell?"buy":"sell")&&validLot(r.qty,r.price))
    .sort((a,b)=>direction*(b.price-a.price)||b.qty-a.qty);
  let left=+qty,total=0,gap=0;
  const legs=[];
  for(const r of rows){
    if(!left)break;
    const delta=direction*(price-r.price);
    if(delta>0){gap=delta;break;}
    const take=Math.min(left,+r.qty);
    legs.push({id:r.id,take,price:+r.price});
    total+=take*r.price;
    left-=take;
  }
  return {legs,total,left,filled:+qty-left,gap};
}

export function planCopy(p,hi,online,sell){
  const t=(a,b)=>hi?b:a;
  const unit=t("q","क्विंटल"),money=n=>"₹"+n.toLocaleString("en-IN");
  const title=(online?t("Local matches","स्थानीय मिलान"):t("Example plan","उदाहरण योजना"))+
    " · "+p.filled+"/"+(p.left+p.filled)+" "+unit;
  const lines=p.legs.map(r=>(online?"#"+r.id+" · ":"")+r.take+" "+unit+" × "+money(r.price)+" = "+money(r.take*r.price));
  if(p.left)lines.push(p.left+" "+unit+t(" unmatched"," का मिलान बाकी"));
  if(p.gap)lines.push(t("Next offer is ","अगला भाव ")+money(p.gap)+"/"+unit+
    (sell?t(" below your minimum"," आपके न्यूनतम से कम है"):t(" above your limit"," आपकी सीमा से ऊपर है")));
  return {title,lines,total:money(p.total)+t(sell?" gross sales":" purchase cost",sell?" कुल बिक्री":" खरीद लागत"),
    note:t("Same crop and district. Assumes split loads, before fees and transport. No booking.",
      "एक ही फ़सल और ज़िला। खेप बाँटने का अनुमान, भाड़ा और शुल्क अलग। बुकिंग नहीं हुई।")};
}
