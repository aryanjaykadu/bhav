import Storage from "@react-native-async-storage/async-storage";
import {router} from "expo-router";
import {useState,useEffect} from "react";
import {Image,ScrollView,Share,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {LinearGradient} from "expo-linear-gradient";
import {farmDefaults,farmView,surfaceGrade,farmMath,potatoScreen} from "../../../static/js/farm";
import {scanPart} from "../partCamera";
import {useApp,useFmt} from "../core";
import {Btn,Txt} from "../kit";

type Scan={dark:number;band:number;date:string;potato?:{label:string;score:number}|null};
export default function Farm(){
  const {s,c,meta,api}=useApp(),f=useFmt(),hi=s.lang==="hi";
  const t=(a:string,b:string)=>hi?b:a;
  const crop=s.crop||"Potato",district=s.district||"Kannuj";
  const place=f.crop(crop)+" · "+f.district(district);
  const key="farm.3."+district+"."+crop;
  const [d,set]=useState<Record<string,string|number>>({...farmDefaults});
  const [tab,pick]=useState(0),[history,recent]=useState<unknown[]>([]);
  const [scan,grade]=useState<Scan|null>(null),[preview,photo]=useState("");
  const [msg,say]=useState(""),[ready,enable]=useState(false),[busy,lock]=useState(false);
  const failure=t("Could not finish. Check permissions or try again.","अनुमति जाँचें या फिर प्रयास करें।");
  useEffect(()=>{
    let active=true;
    Storage.getItem(key).then(raw=>{
      if(active&&raw){const r=JSON.parse(raw);if(farmMath(r.d)){set(r.d);grade(r.scan);photo(r.preview);}}
    }).catch(()=>{if(active)say(failure);}).finally(()=>{if(active)enable(true);});
    api("/api/pulse?district="+encodeURIComponent(district)+"&commodity="+encodeURIComponent(crop))
      .then(r=>{if(active)recent(r.history);}).catch(()=>{});
    return ()=>{active=false;};
  },[api,crop,district,key,failure]);
  const v=farmView(d,hi,place,crop,history,meta?.data_end,scan);
  const share=tab===4?v.passport:tab===1?v.message:undefined;
  const camera=async(useCamera:boolean)=>{
    lock(true);
    try{
      const image=await scanPart(useCamera,{},true);
      if(image===undefined)return;
      const result=image?.pixels?surfaceGrade(image.pixels):null;
      grade(result?{...result,potato:crop==="Potato"?potatoScreen(image!.pixels):null,date:new Date().toISOString().slice(0,10)}:null);photo(result?image!.preview:"");
      say(result?"":t("Retake in even light.","समान रोशनी में फिर लें।"));
    }catch{say(failure);}finally{lock(false);}
  };
  const save=async(reset:boolean)=>{
    try{
      if(reset){await Storage.removeItem(key);set({...farmDefaults});grade(null);photo("");}
      else await Storage.setItem(key,JSON.stringify({d,scan,preview}));
      say(reset?t("Example restored","उदाहरण वापस"):t("Saved locally","फ़ोन पर सेव हुआ"));
    }catch{say(failure);}
  };
  return <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12,paddingBottom:80}}>
      <View style={{flexDirection:"row",justifyContent:"space-between"}}>
        <Btn small kind="plain" title={t("‹ Home","‹ होम")} onPress={()=>router.canGoBack()?router.back():router.replace("/")}/>
        <Btn small kind="tinted" title={t("Motor profiles","मशीन प्रोफ़ाइल")} onPress={()=>router.push("/motor")}/>
      </View>
      <Txt v="title1" weight={700}>{t("Farm Autopilot","खेत साथी")}</Txt>
      <Txt color={c.label2}>{place} · {v.note}</Txt>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>
        {v.tabs.map((title,i)=><Btn key={i} small title={title} kind={i===tab?"filled":"gray"} onPress={()=>{pick(i);say("");}}/>)}
      </View>
      {v.cards[tab].map((lines:string[],i:number)=><LinearGradient key={i} colors={i%2?["#FFF0DB","#FFE4D8"]:["#D5F5E7","#E1EBFF"]} style={{padding:20,gap:7,borderRadius:24}}>
        {lines.map((line,j)=><Txt key={j} color="#193E38" v={j?"subhead":"title3"} weight={j?500:700}>{line}</Txt>)}
      </LinearGradient>)}
      {ready&&<View pointerEvents={busy?"none":"auto"} style={{gap:12}}>
        {tab===4&&<>
          <Txt>{t("Fill the centre with one sample in even light. Save keeps a tiny photo. Sharing sends text only.","समान रोशनी में बीच में एक नमूना रखें। छोटी फ़ोटो सेव होगी। केवल विवरण साझा होगा।")}</Txt>
          {!!preview&&<Image source={{uri:preview}} style={{height:84,width:84,borderRadius:18}}/>}
          <Btn title={t("Camera","कैमरा")} loading={busy} onPress={()=>camera(true)}/>
          <Btn title={t("Choose photo","फ़ोटो चुनें")} kind="tinted" onPress={()=>camera(false)}/>
          {!!scan&&<Btn title={t("Clear photo","फ़ोटो हटाएँ")} kind="plain" onPress={()=>{grade(null);photo("");say("");}}/>}
        </>}
        {!!share&&<Btn kind="tinted" title={t("Share text","साझा करें")} onPress={()=>Share.share({message:share}).catch(()=>say(failure))}/>}
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>
          {v.keys[tab].map(index=>{
            const [k,label]=v.fields[index];
            return <View key={k} style={{width:"48%",gap:6}}>
              <Txt v="footnote">{label}</Txt>
              <TextInput accessibilityLabel={label} keyboardType="number-pad" maxLength={7} value={String(d[k])}
                onChangeText={value=>{set(prev=>({...prev,[k]:value}));say("");}}
                style={{borderRadius:15,padding:12,backgroundColor:c.surface,color:c.label,fontSize:18}}/>
            </View>;
          })}
        </View>
        {!!msg&&<Txt>{msg}</Txt>}
        {tab!==0&&v.passport&&<Btn title={t("Save plan on phone","फ़ोन पर सेव करें")} onPress={()=>save(false)}/>}
        <Btn kind="plain" title={t("Clear saved plan & reset","सेव योजना हटाएँ")} onPress={()=>save(true)}/>
      </View>}
    </ScrollView>
  </SafeAreaView>;
}
