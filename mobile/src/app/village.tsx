import {File} from "expo-file-system";
import {validateRoadPack} from "../../../static/js/roads";
import Storage from "@react-native-async-storage/async-storage";
import {router} from "expo-router";
import {useEffect,useRef,useState} from "react";
import {Alert,ScrollView,Share,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {SvgXml} from "react-native-svg";
import {meshNative,meshPermissions} from "../meshNative";
import {scanVillageQR} from "../partCamera";
import {LinearGradient} from "expo-linear-gradient";
import * as Speech from "expo-speech";
import {loadVillage,bulletinQR,newBulletin,meshPacket,meshPackets,mergePacket,visibleMesh,routeDefaults,roadRouteDefaults,routeForPack,routeWithBulletin,optimizeRoutes,parseLedger,newLedger,financeDefaults,financeSummary,villageText} from "../../../static/js/village";
import {useApp,inr} from "../core";
import {Btn,Txt} from "../kit";

type Bulletin=ReturnType<typeof newBulletin>;
type Entry=ReturnType<typeof newLedger>;
type State={mesh:Bulletin[];ledger:Entry[];route:typeof routeDefaults;finance:typeof financeDefaults};
const slot="bhav.village.v1",packSlot="bhav.roadpack.v1";
const initial:State=loadVillage(null);

export default function Village(){
  const {s,c}=useApp(),hi=s.lang==="hi",w=villageText(hi),t=(a:string,b:string)=>hi?b:a;
  const [state,setState]=useState<State>(initial),[tab,pick]=useState(0),[ready,setReady]=useState(false);
  const [draft,setDraft]=useState({side:"sell",crop:s.crop||"Potato",district:s.district||"Kannuj",qty:"20",price:"800"});
  const [qr,setQR]=useState(""),[qrId,setQRId]=useState<string|null>(null);
  const [packet,setPacket]=useState(""),[entry,setEntry]=useState(""),[pending,review]=useState<ReturnType<typeof parseLedger>>(null);
  const [message,say]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false),stateRef=useRef(initial),inbox=useRef<string[]>([]);
  const [phrase,setPhrase]=useState(""),[meshStatus,setMeshStatus]=useState("stopped"),[peers,setPeers]=useState(0);
  const [synced,setSynced]=useState(0),[customPack,setCustomPack]=useState<ReturnType<typeof validateRoadPack>>();
  const saveRef=useRef<(next:State)=>Promise<boolean>>(async()=>false);
  useEffect(()=>{
    let active=true;
    Storage.multiGet([slot,packSlot]).then(([[,raw],[,map]])=>{if(active){let pack;try{if(map)pack=validateRoadPack(map);}catch{}setCustomPack(pack);if(raw){const loaded=loadVillage(JSON.parse(raw),Date.now(),pack);stateRef.current=loaded;setState(loaded);}}})
      .catch(()=>{if(active)say(w.error);}).finally(()=>{if(active)setReady(true);});
    return ()=>{active=false;};
  },[w.error]);
  const persist=async(next:State)=>{
    if(lock.current)return false;
    lock.current=true;setBusy(true);
    try{await Storage.setItem(slot,JSON.stringify(next));stateRef.current=next;setState(next);say(w.saved);return true;}
    catch{say(w.error);return false;}finally{lock.current=false;setBusy(false);}
  };
  useEffect(()=>{stateRef.current=state;},[state]);
  useEffect(()=>{saveRef.current=persist;});
  useEffect(()=>{
    if(!meshNative)return;
    const status=meshNative.addListener("onMeshStatus",event=>{setMeshStatus(event.status);setPeers(event.peers);});
    const packets=meshNative.addListener("onMeshPacket",event=>{if(inbox.current.length<60)inbox.current.push(event.packet);});
    const interval=setInterval(()=>{
      if(lock.current||!inbox.current.length)return;
      const pending=inbox.current.splice(0,20);
      const current=stateRef.current;
      let rows=current.mesh,added=0;
      for(const packet of pending){try{const merged=mergePacket(rows,packet);rows=merged.rows;added+=merged.added;}catch{/* Untrusted bulletin rejected. */}}
      if(added)saveRef.current({...current,mesh:rows}).then(ok=>{if(ok)setSynced(n=>n+added);});
    },500);
    return ()=>{clearInterval(interval);status.remove();packets.remove();inbox.current=[];meshNative?.stop().catch(()=>{});};
  },[]);
  useEffect(()=>{
    if(meshStatus==="running")meshNative?.update(meshPackets(state.mesh)).catch(()=>{setMeshStatus("update_failed");meshNative?.stop().catch(()=>{});});
  },[state.mesh,meshStatus]);
  const toggleMesh=async()=>{
    if(!meshNative||meshStatus==="requesting")return;
    if(meshStatus==="running"||meshStatus==="starting"){
      try{await meshNative.stop();}finally{setMeshStatus("stopped");setPeers(0);}return;
    }
    if(phrase.length<12||phrase.length>80){say(t("Use a shared village phrase of at least 12 characters.","गाँव का साझा वाक्य कम से कम 12 अक्षर रखें।"));return;}
    try{
      setMeshStatus("requesting");
      if(!await meshPermissions()){setMeshStatus("permission_denied");return;}
      setMeshStatus("starting");await meshNative.start(phrase,meshPackets(stateRef.current.mesh));
    }catch{setMeshStatus("start_failed");}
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
  const route=optimizeRoutes(state.route,customPack),finance=financeSummary(state.ledger,state.finance);
  const importRoad=async()=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);
    try{
      const picked=await File.pickFileAsync({mimeTypes:["application/json","application/octet-stream","text/plain"]});
      if(picked.canceled)return;
      const file=picked.result;
      if(file.size>1500000)throw Error();
      const raw=await file.text(),pack=validateRoadPack(raw);
      const next={...stateRef.current,route:routeForPack(stateRef.current.route,pack)};
      await Storage.setItem(packSlot,raw);
      setCustomPack(pack);stateRef.current=next;setState(next);say(w.saved);
    }catch{say(w.error);}finally{lock.current=false;setBusy(false);}
  };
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
        {card(t("Automatic nearby sharing","पास के फ़ोन से अपने आप साझा करें"),[t("Enable on both Android phones, using the same private village phrase. Keep this screen open with Bluetooth enabled. Only crop bulletins are shared.","दोनों Android फ़ोन में समान निजी गाँव वाक्य रखें और Bluetooth चालू कर यह स्क्रीन खुली रखें। केवल फ़सल सूचनाएँ साझा होंगी।"),t("Connected peers: ","जुड़े फ़ोन: ")+peers+" · "+t("Received: ","मिली सूचनाएँ: ")+synced])}
        {meshNative?<>
          <Txt v="footnote">{t("Shared village phrase (12+ characters)","गाँव का साझा वाक्य (12+ अक्षर)")}</Txt>
          <TextInput accessibilityLabel="Village phrase" secureTextEntry value={phrase} onChangeText={setPhrase} editable={meshStatus!=="running"&&meshStatus!=="starting"} maxLength={80} style={{padding:12,color:c.label,backgroundColor:c.surface,borderRadius:14}}/>
          <Btn title={meshStatus==="running"||meshStatus==="starting"?t("Stop nearby sharing","साझा करना बंद करें"):t("Start nearby sharing","पास के फ़ोन जोड़ें")} onPress={toggleMesh} loading={meshStatus==="requesting"}/>
          <Txt v="footnote">{meshStatus==="running"?t("Discovering and exchanging automatically","अपने आप खोज और साझाकरण"):meshStatus==="starting"?t("Connecting radios…","रेडियो चालू हो रहे हैं…"):meshStatus==="stopped"?t("Stopped","बंद"):t("Could not start or continue. Enable Bluetooth and grant nearby permissions.","Bluetooth चालू करें और पास के फ़ोन की अनुमति दें।")}</Txt>
        </>:<Txt v="footnote">{t("Automatic discovery is available on supported Android phones. Use QR or text here.","अपने आप खोज समर्थित Android फ़ोन पर है। यहाँ QR या टेक्स्ट इस्तेमाल करें।")}</Txt>}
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
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
          <Btn small title={w.roadMode} kind={state.route.mode==="road"?"filled":"gray"} onPress={()=>Alert.alert(w.roadMode,t("Load the Kannauj road example?","कन्नौज सड़क उदाहरण लें?"),[{text:t("Cancel","रद्द करें")},{text:t("Load","लोड करें"),onPress:()=>setState(prev=>({...prev,route:JSON.parse(JSON.stringify(roadRouteDefaults))}))}])}/>
          <Btn small title={w.estimateMode} kind={state.route.mode==="estimate"?"filled":"gray"} onPress={()=>Alert.alert(w.estimateMode,t("Load the estimated-distance example?","अनुमानित दूरी का उदाहरण लें?"),[{text:t("Cancel","रद्द करें")},{text:t("Load","लोड करें"),onPress:()=>setState(prev=>({...prev,route:JSON.parse(JSON.stringify(routeDefaults))}))}])}/>
        </View>
        <Btn small kind="tinted" title={w.importRoad} onPress={importRoad}/>
        {!!customPack&&<Btn small kind="tinted" title={w.customRoad+" · "+customPack.name} onPress={()=>Alert.alert(w.customRoad,t("Load this map for a new plan?","नई योजना के लिए नक्शा लें?"),[{text:t("Cancel","रद्द करें")},{text:t("Load","लोड करें"),onPress:()=>setState(prev=>({...prev,route:routeForPack(prev.route,customPack)}))}])}/>}
        <Txt v="subhead">{state.route.mode==="road"?w.roadNote:w.routeNote}</Txt>
        {state.route.mode==="road"&&<>{field(w.depotLat,state.route.depotLat,v=>editRoute("depotLat",v))}{field(w.depotLon,state.route.depotLon,v=>editRoute("depotLon",v))}</>}
        {([["capacity",w.cap],["perKm",w.km],["dispatch",w.dispatch],["factor",w.factor]] as const).filter(([k])=>state.route.mode!=="road"||k!=="factor").map(([k,label])=><View key={k}>{field(label,state.route[k],v=>editRoute(k,v),"number-pad")}</View>)}
        {state.route.stops.map((stop,i)=><View key={i} style={{padding:14,borderRadius:18,backgroundColor:c.surface,gap:8}}>
          <Txt weight={700}>{w.stop} {i+1}</Txt>
          {field(w.name,stop.name,v=>editStop(i,"name",v))}
          {field(state.route.mode==="road"?w.lat:w.x,stop.x,v=>editStop(i,"x",v))}
          {field(state.route.mode==="road"?w.lon:w.y,stop.y,v=>editStop(i,"y",v))}
          {field(w.qty,stop.qty,v=>editStop(i,"qty",v),"number-pad")}
          <Btn small kind="plain" title={w.clear} onPress={()=>setState(prev=>({...prev,route:{...prev.route,stops:prev.route.stops.filter((_,j)=>j!==i)}}))}/>
        </View>)}
        {state.route.stops.length<6&&<Btn title={w.addStop} kind="tinted" onPress={()=>setState(prev=>({...prev,route:{...prev.route,stops:[...prev.route.stops,{name:"",x:"",y:"",qty:""}]}}))}/>}
        <Btn title={t("Calculate & save","योजना बनाएँ")} onPress={()=>route?persist(state):say(w.error)}/>
        {route?card(w.saving+" "+inr(route.saving),[w.routeCost+" "+inr(route.cost)+" · "+w.separate+" "+inr(route.standalone),
          ...route.trips.map((r,i)=>(i+1)+". "+t("Depot","केंद्र")+" → "+r.path.map(p=>p.name).join(" → ")+" → "+t("Depot","केंद्र")+" · "+r.qty+" q · "+r.km.toFixed(1)+" km · "+inr(r.cost)),
          w.shares+" · "+route.shares.map(r=>r.name+" "+inr(r.cost)).join(" · ")],true):<Txt>{state.route.mode==="road"?w.roadError:w.error}</Txt>}
        {route?.roadSvg&&<View style={{backgroundColor:"#e3f2e9",borderRadius:20,padding:12,gap:6}}><SvgXml xml={route.roadSvg} width="100%" height={200}/><Txt v="footnote" color="#244c40">© OpenStreetMap contributors · ODbL · {route.roadDate?.slice(0,10)} · {t("Max access offset","अधिकतम सड़क दूरी")} {route.accessMeters} m</Txt></View>}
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
