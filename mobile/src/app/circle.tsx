import AsyncStorage from "@react-native-async-storage/async-storage";
import {router} from "expo-router";
import {useCallback,useEffect,useRef,useState} from "react";
import {Alert,ScrollView,Share,TextInput,View} from "react-native";
import Animated,{FadeInDown} from "react-native-reanimated";
import {SafeAreaView} from "react-native-safe-area-context";
import {SvgXml} from "react-native-svg";
import {badgeArt} from "../../../static/js/pastel";
import {downside,riskText} from "../../../static/js/risk";
import {planLots,planCopy,circleText,localBoard,listingText,validLot,visibleLots,priceCheck} from "../../../static/js/circle";
import {inr,useApp,useFmt} from "../core";
import {Btn,Chips,Loading,Tap,Txt} from "../kit";
import {CropSheet,DistrictSheet} from "../sheets";

type Lot={id:number;crop:string;district:string;price:number;qty:number;side:"buy"|"sell";
  mine:boolean;example?:boolean;offered?:number;matched?:boolean;reserved?:boolean;
  deal?: "agreed"|"cancelled";deal_id?:number;contact?:string;own_contact?:string;contact_open?:boolean;
  replies?:{price:number;id:number;chosen:boolean}[]};
type Command={op:string;id?:number;reply?:number;price?:number;qty?:number;side?:string;district?:string;crop?:string;contact?:string};
const drafts="bhav.circle.drafts.v1";

export default function Circle(){
  const {s,c,api,meta}=useApp(),f=useFmt(),w=circleText(s.lang==="hi");
  const [phone,setPhone]=useState<Record<number,string>>({});
  const [items,setItems]=useState<Lot[]>([]),[loading,busy]=useState(true);
  const [error,setError]=useState(""),[filter,choose]=useState("all");
  const [crop,setCrop]=useState(s.crop||"Potato"),[district,setDistrict]=useState(s.district||"Kannuj");
  const [side,setSide]=useState("sell"),[qty,setQty]=useState(String(Math.max(1,Math.round(s.qty)))),[price,setPrice]=useState("");
  const [pick,picker]=useState(""),[compose,open]=useState(false);
  const [reply,setReply]=useState<number>(),[bid,setBid]=useState("");
  const [area,setArea]=useState(""),[product,setProduct]=useState("");
  const [recent,saveRecent]=useState<{key:string;history:unknown[]}>();
  const context=district+"_"+crop;
  useEffect(()=>{
    if(!compose)return;
    let active=true;
    api("/api/pulse?district="+encodeURIComponent(district)+"&commodity="+encodeURIComponent(crop))
      .then(p=>{if(active)saveRecent({key:context,history:p.history});})
      .catch(()=>{if(active)saveRecent({key:context,history:[]});});
    return ()=>{active=false;};
  },[api,compose,context,district,crop]);
  const check=recent?.key===context?priceCheck(recent.history,meta?.data_end,price,s.lang==="hi"):null;
  const plan=compose?planLots(items,{crop,district,qty,price,side}):null;
  const copy=plan&&planCopy(plan,s.lang==="hi",!!s.server,side==="sell");
  const risk=plan&&recent?.key===context?downside(crop,recent.history,meta?.data_end):null;
  const lock=useRef(false);
  const run=useCallback(async(action:Command)=>{
    if(lock.current)return;
    lock.current=true;busy(true);setError("");
    try{
      let data;
      if(s.server){
        const slot="bhav.circle.key."+s.server;
        let key=await AsyncStorage.getItem(slot);
        if(!key){
          const issued=await api<{key:string}>("/api/circle/key",{});
          key=issued.key;
          await AsyncStorage.setItem(slot,key);
        }
        data=await api("/api/circle",{...action,key});
      }else{
        const saved=JSON.parse(await AsyncStorage.getItem(drafts)||"[]");
        data=localBoard(saved,action);
        if(action.op!=="list")await AsyncStorage.setItem(drafts,JSON.stringify(data.drafts));
      }
      setItems(data.items);
      setReply(undefined);
      if(action.op==="post"){open(false);choose("mine");setArea("");setProduct("");setPrice("");}
    }catch{setError(circleText(s.lang==="hi").error);}
    finally{lock.current=false;busy(false);}
  },[api,s.lang,s.server,setArea,setProduct]);
  useEffect(()=>{const timer=setTimeout(()=>run({op:"list"}),0);return ()=>clearTimeout(timer);},[run]);
  const lots:Lot[]=visibleLots(items,filter,area,product);
  const typeTabs:[string,string][]=[["sell",w.sell],["buy",w.buy]];
  const numberField=(label:string,value:string,change:(s:string)=>void)=><View style={{flex:1,gap:6}}>
    <Txt v="footnote" weight={600}>{label}</Txt>
    <TextInput accessibilityLabel={label} value={value} onChangeText={change} placeholder="—" placeholderTextColor={c.label2}
      keyboardType="number-pad" maxLength={5} style={{minHeight:50,padding:12,color:c.label,backgroundColor:c.fill,borderRadius:14,fontSize:19}}/>
  </View>;
  return <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:14,paddingBottom:80}}>
      <View style={{flexDirection:"row",justifyContent:"space-between"}}>
        <Btn small kind="plain" title={"‹ "+w.back} onPress={()=>router.canGoBack()?router.back():router.replace("/")}/>
        <Btn small kind="gray" title={w.refresh} icon="refresh" onPress={()=>run({op:"list"})}/>
      </View>
      <View style={{flexDirection:"row",padding:18,alignItems:"center",backgroundColor:"#FFE3CC",borderRadius:28}}>
        <View style={{flex:1,gap:6}}><Txt v="title1" weight={700} color="#513523">{w.title}</Txt>
        <Txt v="subhead" color="#704532">{w.intro}</Txt></View><SvgXml xml={badgeArt(true)} width={82} height={76}/>
      </View>
      <Txt v="subhead" color={c.label2}>{s.server?w.online:w.local}</Txt>
      <Btn title={compose?w.cancel:"+  "+w.newPost} kind={compose?"gray":"filled"} onPress={()=>{open(!compose);setError("");}}/>
      {compose&&<Animated.View entering={s.motion?undefined:FadeInDown.duration(260)} style={{padding:16,borderRadius:24,backgroundColor:c.surface,gap:12}}>
        <Chips items={typeTabs} value={side} onChange={setSide}/>
        <Btn kind="tinted" title={f.crop(crop)+"  ⌄"} onPress={()=>picker("crop")}/>
        <Btn kind="tinted" title={f.district(district)+"  ⌄"} onPress={()=>picker("district")}/>
        <View style={{flexDirection:"row",gap:12}}>{numberField(w.qty,qty,setQty)}{numberField(w.price,price,setPrice)}</View>
        {copy&&plan&&<View accessibilityLiveRegion="polite" style={{padding:16,gap:8,borderRadius:20,backgroundColor:"#DCF4EE"}}>
          <Txt weight={600} color="#163E38">{copy.title}</Txt>
          <View style={{height:6,borderRadius:3,backgroundColor:"#BCDAD1"}}>
            <View style={{height:6,borderRadius:3,backgroundColor:"#177764",width:`${100*plan.filled/Number(qty)}%`}}/>
          </View>
          <Txt v="title2" weight={700} color="#163E38">{copy.total}</Txt>
          {copy.lines.map((line:string,i:number)=><Txt key={i} v="subhead" color="#163E38">{line}</Txt>)}
          <Txt v="footnote" color="#345758">{copy.note}</Txt>
          {risk&&<Txt v="footnote" color="#345758">{riskText(risk,s.lang==="hi")}</Txt>}
        </View>}
        {check&&<View accessibilityLiveRegion="polite" style={{padding:12,borderRadius:14,backgroundColor:check.flag?"#FFE4C8":"#DCF2E5"}}>
          <Txt v="footnote" weight={600} color={check.flag?"#774424":"#214D43"}>{check.text}</Txt>
        </View>}
        <Txt v="footnote" color={c.label2}>{w.safety}</Txt>
        <Btn title={s.server?w.publish:w.draft} loading={loading} onPress={()=>validLot(qty,price)?
          run({op:"post",district,crop,side,qty:Number(qty),price:Number(price)}):setError(w.invalid)}/>
      </Animated.View>}
      {!!error&&<Txt color={c.negative}>{error}</Txt>}
      <Chips items={[["all",w.all],...typeTabs,["mine",w.mine]]} value={filter} onChange={choose}/>
      <View style={{flexDirection:"row",gap:6,flexWrap:"wrap"}}>
        <Btn small kind="tinted" title={product?f.crop(product)+" ×":w.crop+" ⌄"} onPress={()=>product?setProduct(""):picker("product")}/>
        <Btn small kind="tinted" title={area?f.district(area)+" ×":w.district+" ⌄"} onPress={()=>area?setArea(""):picker("area")}/>
      </View>
      {loading?<Loading/>:!lots.length?<Txt>{w.empty}</Txt>:null}
      {lots.map(row=><View key={row.id} style={{padding:18,borderRadius:24,gap:12,backgroundColor:c.surface}}>
        <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
          <View style={{backgroundColor:row.side==="sell"?"#D7F1DF":"#E6E1FF",width:54,height:54,borderRadius:18,alignItems:"center",justifyContent:"center"}}>
            <Txt v="title1">{meta?.crops.find((x:{name:string})=>x.name===row.crop)?.emoji||"🌱"}</Txt>
          </View>
          <View style={{flex:1}}><Txt v="footnote" weight={700} color={c.accent}>{w[row.side]} · {row.example?w.example:!s.server?w.private:row.mine?w.post:"#"+row.id}</Txt>
          <Txt v="title3" weight={700}>{f.crop(row.crop)} · {row.qty} {w.unit}</Txt></View>
        </View>
        <Txt weight={600}>{f.district(row.district)}  ·  {inr(row.price)}/{w.unit}</Txt>
        {row.deal?<View style={{gap:10}}><Txt weight={700}>{row.deal==="agreed"?w.agreed:w.cancelled} · #{row.deal_id}</Txt><Txt>{w.agreementNote}</Txt>{row.deal==="agreed"&&<>{row.contact_open&&<>
          <Txt v="footnote">{w.phoneNote}</Txt>
          {!!row.contact&&<Tap onPress={()=>Share.share({message:row.contact!}).catch(()=>setError(w.error))}><Txt>{w.partnerPhone} · {row.contact}</Txt></Tap>}
          <TextInput accessibilityLabel={w.phone} keyboardType="phone-pad" maxLength={16} value={phone[row.id]??row.own_contact??""} onChangeText={text=>setPhone(prev=>({...prev,[row.id]:text}))} style={{padding:12,color:c.label,backgroundColor:c.bg,borderRadius:12}}/>
          <Btn title={w.sendPhone} onPress={()=>{const contact=(phone[row.id]??row.own_contact??"").trim();if(!/^\+?\d{10,15}$/.test(contact)){setError(w.phone);return;}Alert.alert(w.sendPhone,w.phoneNote,[{text:w.cancel},{text:w.sendPhone,onPress:()=>run({op:"contact",id:row.id,contact})}]);}}/>
          {!!row.own_contact&&<Btn title={w.removePhone} kind="gray" onPress={()=>{setPhone(prev=>({...prev,[row.id]:""}));run({op:"contact",id:row.id});}}/>}
          </>}<Btn title={w.cancelDeal} kind="gray" onPress={()=>Alert.alert(w.cancelDeal,undefined,[{text:w.cancel},{text:w.confirm,onPress:()=>run({op:"cancel_deal",id:row.id})}])}/></>}</View>:row.mine?<View style={{gap:10}}>
          {s.server&&!row.replies?.length&&<Txt v="footnote">{w.waiting}</Txt>}
          {row.replies?.map(r=><Btn key={r.id} kind={r.chosen?"filled":"tinted"} title={inr(r.price)+" · "+(r.chosen?w.selected:w.select)}
            onPress={()=>run({op:"select",id:row.id,reply:r.id})}/>)}
          <View style={{flexDirection:"row",gap:10,flexWrap:"wrap"}}>
            <Btn small kind="tinted" title={w.share} onPress={()=>Share.share({message:listingText(row,w,f.crop(row.crop),f.district(row.district))}).catch(()=>setError(w.error))}/>
            <Btn small kind="gray" title={s.server?w.close:w.remove} onPress={()=>Alert.alert(w.confirm,f.crop(row.crop),[{text:w.cancel},{text:w.confirm,style:"destructive",onPress:()=>run({op:"close",id:row.id})}])}/>
          </View>
        </View>:!row.example&&<>
          {row.reserved&&<Txt>{row.matched?w.selected:w.paused}</Txt>}
          {row.matched&&<Btn title={w.agree+" · "+inr(row.offered!)} onPress={()=>Alert.alert(w.agree,w.agreementNote,[{text:w.cancel},{text:w.agree,onPress:()=>run({op:"confirm",id:row.id})}])}/>}
          {!!row.offered&&<Tap onPress={()=>run({op:"withdraw",id:row.id})}><Txt color={c.accent}>{w.offered} · {inr(row.offered)} · {w.withdraw}</Txt></Tap>}
          {!row.reserved&&(reply===row.id?<View style={{gap:10}}>
            {numberField(w.price,bid,setBid)}
            <Btn title={w.reply} onPress={()=>validLot(1,bid)?run({op:"reply",id:row.id,price:Number(bid)}):Alert.alert(w.invalid)}/>
          </View>:<Btn kind="tinted" title={row.offered?w.edit:w.reply} onPress={()=>{setBid(String(row.offered||row.price));setReply(row.id);}}/>)}
        </>}
      </View>)}
      <Txt v="footnote" color={c.label2}>{s.server?w.hint+" ":""}{w.safety}</Txt>
    </ScrollView>
    <CropSheet visible={["crop","product"].includes(pick)} onPick={pick==="crop"?setCrop:setProduct} onClose={()=>picker("")}/>
    <DistrictSheet visible={["district","area"].includes(pick)} onPick={pick==="district"?setDistrict:setArea} onClose={()=>picker("")}/>
  </SafeAreaView>;
}
