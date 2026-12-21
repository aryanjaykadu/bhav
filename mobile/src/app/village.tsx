import Storage from "@react-native-async-storage/async-storage";
import {router} from "expo-router";
import {useEffect,useRef,useState} from "react";
import {Alert,ScrollView,Share,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {SvgXml} from "react-native-svg";
import {scanVillageQR} from "../partCamera";
import {LinearGradient} from "expo-linear-gradient";
import * as Speech from "expo-speech";
import {loadVillage,bulletinQR,newBulletin,meshPacket,mergePacket,visibleMesh,routeDefaults,routeWithBulletin,optimizeRoutes,parseLedger,newLedger,financeDefaults,financeSummary,villageText} from "../../../static/js/village";
import {useApp,inr} from "../core";
import {Btn,Txt} from "../kit";

type Bulletin=ReturnType<typeof newBulletin>;
type Entry=ReturnType<typeof newLedger>;
type State={mesh:Bulletin[];ledger:Entry[];route:typeof routeDefaults;finance:typeof financeDefaults};
const slot="bhav.village.v1";
const initial:State=loadVillage(null);

export default function Village(){
  const {s,c}=useApp(),hi=s.lang==="hi",w=villageText(hi),t=(a:string,b:string)=>hi?b:a;
  const [state,setState]=useState<State>(initial),[tab,pick]=useState(0),[ready,setReady]=useState(false);
  const [draft,setDraft]=useState({side:"sell",crop:s.crop||"Potato",district:s.district||"Kannuj",qty:"20",price:"800"});
  const [qr,setQR]=useState(""),[qrId,setQRId]=useState<string|null>(null);
  const [packet,setPacket]=useState(""),[entry,setEntry]=useState(""),[pending,review]=useState<ReturnType<typeof parseLedger>>(null);
  const [message,say]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    let active=true;
    Storage.getItem(slot).then(raw=>{if(active&&raw)setState(loadVillage(JSON.parse(raw)));})
      .catch(()=>{if(active)say(w.error);}).finally(()=>{if(active)setReady(true);});
    return ()=>{active=false;};
  },[w.error]);
  const persist=async(next:State)=>{
    if(lock.current)return false;
    lock.current=true;setBusy(true);
    try{await Storage.setItem(slot,JSON.stringify(next));setState(next);say(w.saved);return true;}
    catch{say(w.error);return false;}finally{lock.current=false;setBusy(false);}
  };
  const field=(label:string,value:string,change:(v:string)=>void,keyboard:"default"|"number-pad"|"numbers-and-punctuation"="default",max=48)=><View style={{gap:5}}>
    <Txt v="footnote" weight={600}>{label}</Txt>
    <TextInput accessibilityLabel={label} value={value} onChangeText={change} keyboardType={keyboard} maxLength={max}
      style={{minHeight:48,borderRadius:15,padding:12,backgroundColor:c.surface,color:c.label,fontSize:18}}/>
  </View>;
  const card=(title:string,lines:string[],peach=false)=><LinearGradient colors={peach?["#FFF0DB","#FFE4D8"]:["#D5F5E7","#E1EBFF"]} style={{padding:18,gap:8,borderRadius:24}}>
    <Txt v="title3" weight={700} color="#183E38">{title}</Txt>
    {lines.map((line,i)=><Txt key={i} color="#284E48" v="subhead">{line}</Txt>)}
  </LinearGradient>;
  const route=optimizeRoutes(state.route),finance=financeSummary(state.ledger,state.finance);
  const editRoute=(key:string,value:string)=>setState(prev=>({...prev,route:{...prev.route,[key]:value}}));
  const editStop=(i:number,key:string,value:string)=>setState(prev=>({...prev,route:{...prev.route,stops:prev.route.stops.map((stop,j)=>i===j?{...stop,[key]:value}:stop)}}));
  const editFinance=(key:string,value:string)=>setState(prev=>({...prev,finance:{...prev.finance,[key]:value}}));
  const post=async()=>{try{const row=newBulletin(draft);if(await persist({...state,mesh:visibleMesh([row,...state.mesh])}))setQR("");}catch{say(w.error);}};
  const receive=async()=>{try{const result=mergePacket(state.mesh,packet);if(await persist({...state,mesh:result.rows})){setPacket("");say(w.imported+" · "+result.added);}}catch{say(w.error);}};
  const scan=async(camera:boolean)=>{setBusy(true);try{const text=await scanVillageQR(camera);if(text){const result=mergePacket(state.mesh,text);if(await persist({...state,mesh:result.rows}))say(w.imported+" · "+result.added);}}catch{say(w.error);}finally{setBusy(false);}};
  const share=async()=>{try{const text=meshPacket(state.mesh);setPacket(text);await Share.share({message:text});}catch{say(w.error);}};
  const remove=(kind:"mesh"|"ledger",id:string)=>Alert.alert(w.clear,undefined,[{text:t("Cancel","रद्द करें")},{text:w.clear,style:"destructive",onPress:()=>persist({...state,[kind]:state[kind].filter(r=>r.id!==id)})}]);
  return <SafeAreaView style={{flex:1,backgroundColor:c.bg}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12,paddingBottom:80}}>
    <Btn small kind="plain" title={"‹ "+w.back} onPress={()=>router.canGoBack()?router.back():router.replace("/")}/>
    {card(w.title,[w.sub])}
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>{[w.mesh,w.route,w.money].map((label,i)=><Btn key={i} small title={label} kind={i===tab?"filled":"gray"} onPress={()=>{pick(i);say("");setQR("");}}/>)}</View>
    {ready&&<View pointerEvents={busy?"none":"auto"} style={{gap:12}}>
      {tab===0&&<>
        <Txt v="subhead">{w.meshNote}</Txt>
        <View style={{flexDirection:"row",gap:8}}>{["sell","buy"].map(side=><Btn key={side} title={side==="sell"?w.sale:w.buy} kind={draft.side===side?"filled":"gray"} onPress={()=>setDraft({...draft,side})}/>)}</View>
        {field(w.crop,draft.crop,v=>setDraft({...draft,crop:v}))}
        {field(w.district,draft.district,v=>setDraft({...draft,district:v}))}
        {field(w.qty,draft.qty,v=>setDraft({...draft,qty:v}),"number-pad")}
        {field(w.price,draft.price,v=>setDraft({...draft,price:v}),"number-pad")}
        <Btn title={w.post} onPress={post}/><Btn title={w.share} kind="tinted" onPress={share}/>
        {!!visibleMesh(state.mesh).length&&<Btn title={w.qr} kind="tinted" onPress={()=>{try{setQRId(null);setQR(bulletinQR(visibleMesh(state.mesh)[0]));}catch{say(w.error);}}}/>}
        {!!qr&&qrId===null&&<View style={{padding:12,alignItems:"center",backgroundColor:"white",borderRadius:18,gap:8}}><SvgXml xml={qr} width={270} height={270}/><Txt color="#173D35">{w.qrNote}</Txt></View>}
        <Btn title={w.scan} kind="tinted" onPress={()=>scan(true)}/>
        <Btn title={t("Read QR from photo","फ़ोटो से QR पढ़ें")} kind="gray" onPress={()=>scan(false)}/>
        <Txt v="footnote">{w.packet}</Txt>
        <TextInput accessibilityLabel={w.packet} multiline value={packet} onChangeText={setPacket} maxLength={24000} style={{height:114,textAlignVertical:"top",padding:12,color:c.label,backgroundColor:c.surface,borderRadius:14}}/>
        <Btn title={w.import} onPress={receive}/>
        {!visibleMesh(state.mesh).length&&<Txt>{w.empty}</Txt>}
        {visibleMesh(state.mesh).map(r=><View key={r.id} style={{gap:6}}>{card(r.crop+" · "+r.qty+" q · "+inr(r.price)+"/q",[r.side==="sell"?w.sale:w.buy,r.district+" · "+new Date(r.created).toLocaleDateString()])}{r.side==="sell"&&<Btn small kind="tinted" title={w.useRoute} onPress={()=>{try{const next=routeWithBulletin(state.route,r);setState({...state,route:next});pick(1);say(w.routeFromMesh);}catch{say(w.error);}}}/>}<Btn small kind="tinted" title={w.qr} onPress={()=>{try{setQRId(r.id);setQR(bulletinQR(r));}catch{say(w.error);}}}/>{!!qr&&qrId===r.id&&<View style={{padding:12,alignItems:"center",backgroundColor:"white",borderRadius:18}}><SvgXml xml={qr} width={270} height={270}/><Txt color="#173D35">{w.qrNote}</Txt></View>}<Btn small kind="plain" title={w.clear} onPress={()=>{setQR("");remove("mesh",r.id);}}/></View>)}
      </>}
      {tab===1&&<>
        <Txt v="subhead">{w.routeNote}</Txt>
        {([["capacity",w.cap],["perKm",w.km],["dispatch",w.dispatch],["factor",w.factor]] as const).map(([k,label])=><View key={k}>{field(label,state.route[k],v=>editRoute(k,v),"number-pad")}</View>)}
        {state.route.stops.map((stop,i)=><View key={i} style={{padding:14,borderRadius:18,backgroundColor:c.surface,gap:8}}>
          <Txt weight={700}>{w.stop} {i+1}</Txt>
          {field(w.name,stop.name,v=>editStop(i,"name",v))}
          {field(w.x,stop.x,v=>editStop(i,"x",v))}
          {field(w.y,stop.y,v=>editStop(i,"y",v))}
          {field(w.qty,stop.qty,v=>editStop(i,"qty",v),"number-pad")}
          <Btn small kind="plain" title={w.clear} onPress={()=>setState(prev=>({...prev,route:{...prev.route,stops:prev.route.stops.filter((_,j)=>j!==i)}}))}/>
        </View>)}
        {state.route.stops.length<6&&<Btn title={w.addStop} kind="tinted" onPress={()=>setState(prev=>({...prev,route:{...prev.route,stops:[...prev.route.stops,{name:"",x:"",y:"",qty:""}]}}))}/>}
        <Btn title={t("Calculate & save","योजना बनाएँ")} onPress={()=>route?persist(state):say(w.error)}/>
        {route?card(w.saving+" "+inr(route.saving),[w.routeCost+" "+inr(route.cost)+" · "+w.separate+" "+inr(route.standalone),
          ...route.trips.map((r,i)=>(i+1)+". "+t("Depot","केंद्र")+" → "+r.path.map(p=>p.name).join(" → ")+" → "+t("Depot","केंद्र")+" · "+r.qty+" q · "+r.km.toFixed(1)+" km · "+inr(r.cost)),
          w.shares+" · "+route.shares.map(r=>r.name+" "+inr(r.cost)).join(" · ")],true):<Txt>{w.error}</Txt>}
        {route&&<Btn title={w.routeLedger} kind="tinted" onPress={()=>{const text=(hi?"भाड़ा ":"freight ")+route.cost;setEntry(text);review(parseLedger(text));pick(2);say("");}}/>}
      </>}
      {tab===2&&<>
        <Txt v="subhead">{w.financeNote}</Txt>
        {([["cash",w.cash],["due",w.due],["future",w.future],["yieldQty",w.yieldQty]] as const).map(([k,label])=><View key={k}>{field(label,state.finance[k],v=>editFinance(k,v),"number-pad")}</View>)}
        <Btn title={t("Calculate & save","हिसाब बनाएँ")} onPress={()=>finance?persist(state):say(w.error)}/>
        {finance&&<>{card(w.balance+" "+inr(finance.balance),[w.income+" "+inr(finance.income),w.expense+" "+inr(finance.expenses),w.projected+" "+inr(finance.projected),w.breakEven+" "+inr(finance.breakEven),w.gap+" "+inr(finance.gap)],true)}
          <Btn kind="tinted" title={w.read} onPress={()=>Speech.speak(w.balance+" "+inr(finance.balance)+". "+w.projected+" "+inr(finance.projected),{language:s.lang+"-IN"})}/></>}
        {field(w.entry,entry,v=>{setEntry(v);review(null);},"default",140)}
        <Txt v="footnote">{w.example}</Txt>
        <Btn title={w.review} onPress={()=>{const p=parseLedger(entry);review(p);say(p?"":w.error);}}/>
        {pending&&<>{card((pending.kind==="income"?w.income:w.expense)+" "+inr(pending.amount),[pending.note,w.categoryNames[pending.category as keyof typeof w.categoryNames]||pending.category])}<Btn title={w.add} onPress={async()=>{if(state.ledger.length>=500){say(w.error);return;}if(await persist({...state,ledger:[...state.ledger,newLedger(pending)]})){review(null);setEntry("");}}}/></>}
        {state.ledger.slice().reverse().map(r=><View key={r.id} style={{gap:6}}>{card((r.kind==="income"?"+":"−")+inr(r.amount),[r.note,new Date(r.created).toLocaleDateString()])}<Btn small kind="plain" title={w.clear} onPress={()=>remove("ledger",r.id)}/></View>)}
      </>}
      {!!message&&<View accessibilityLiveRegion="polite"><Txt>{message}</Txt></View>}
    </View>}
  </ScrollView></SafeAreaView>;
}

