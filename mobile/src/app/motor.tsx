import { Button, Host } from "@expo/ui";
import Storage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AudioManager, AudioRecorder } from "react-native-audio-api";
import { compareSound, example, fingerprint } from "../../../static/js/field";
import { useApp } from "../core";
import { Btn, Chips, Txt } from "../kit";

type Print = NonNullable<ReturnType<typeof fingerprint>>;
export default function Motor(){
  const {s,c,dark}=useApp();
  const l=(en:string,hi:string)=>s.lang==="hi"?hi:en;
  const [id,select]=useState("pump"), [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState<Record<string,Print>>({});
  const [result,setResult]=useState(""), [current,setCurrent]=useState<Print>();
  const [demo,setDemo]=useState(false);
  const cancel=useRef<null|(()=>void)>(null);
  const base=saved[id], ref=demo?example(false):base;
  const key="bhav.sounds.v1";
  useEffect(()=>{
    Storage.getItem(key).then(v=>{if(v)setSaved(JSON.parse(v));}).catch(()=>setResult("Storage unavailable"));
    const sub=AppState.addEventListener("change",state=>{if(state==="background") cancel.current?.();});
    return ()=>{sub.remove();cancel.current?.();Speech.stop();};
  },[]);
  function reset(){setResult("");setDemo(false);setCurrent(undefined);}
  function show(a:Print,b:Print){
    setCurrent(b);
    const {status,score}=compareSound(a,b);
    setResult(score+" / 100 · "+l("Sound change","आवाज़ में बदलाव")+"\n"+
      (status==="changed"?l("Different. Repeat under the same load. If it persists, ask a mechanic.","बदलाव है। उसी लोड पर दोहराएँ। फिर भी अंतर हो तो मिस्त्री को दिखाएँ।"):
      status==="similar"?l("Similar to reference. Faults can still be present.","पहले जैसी आवाज़। खराबी फिर भी हो सकती है।"):l("Unclear. Try again.","स्पष्ट नहीं। फिर जाँचें।")));
  }
  async function persist(next:Record<string,Print>){
    try{await Storage.setItem(key,JSON.stringify(next));setSaved(next);return true;}
    catch{setResult(l("Cannot save on this phone.","इस फ़ोन पर सेव नहीं हुआ।"));return false;}
  }
  async function listen(){
    if(cancel.current)return;
    reset();setBusy(true);
    let stopped=false, wake=()=>{}, recorder:AudioRecorder|undefined;
    cancel.current=()=>{stopped=true;wake();};
    try{
      await Speech.stop();
      if(await AudioManager.requestRecordingPermissions()!=="Granted") throw Error();
      if(stopped)return;
      AudioManager.setSystemOptions({ios:{category:"record",mode:"measurement"}});
      await AudioManager.setAudioSessionActivity(true);
      if(stopped)return;
      recorder=new AudioRecorder();
      let data:Float32Array|undefined, n=0, rate=0;
      const config=recorder.onAudioReady({sampleRate:16000,bufferLength:2048,channelCount:1},({buffer})=>{
        if(stopped)return;
        if(!data){rate=buffer.sampleRate;data=new Float32Array(rate*4);}
        const chunk=buffer.getChannelData(0).subarray(0,data.length-n);
        data.set(chunk,n);n+=chunk.length;
        if(n>=data.length)wake();
      });
      if(config.status==="error"||(await recorder.start()).status==="error") throw Error();
      if(!stopped)await new Promise<void>(resolve=>{wake=resolve;setTimeout(resolve,4400);});
      if(stopped)return;
      const print=data&&fingerprint((data as Float32Array).subarray(0,n),rate);
      if(!print){setResult(l("No clear steady signal. Retry away from voices and wind.","आवाज़ साफ़ नहीं है। हवा और बातचीत से दूर दोहराएँ।"));return;}
      if(base)show(base,print);
      else if(await persist({...saved,[id]:print}))setResult(l("Usual sound saved. Compare again later.","सामान्य आवाज़ सेव हुई। बाद में फिर जाँचें।"));
    }catch{setResult(l("Check microphone permission and retry.","माइक की अनुमति जाँचें और फिर कोशिश करें।"));}
    finally{
      stopped=true;
      recorder?.clearOnAudioReady();
      await recorder?.stop().catch(()=>{});
      AudioManager.setSystemOptions({ios:{category:"playback",mode:"default"}});
      await AudioManager.setAudioSessionActivity(false).catch(()=>{});
      cancel.current=null;setBusy(false);
    }
  }
  return <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
    <ScrollView contentContainerStyle={{padding:20,gap:16}}>
      <View style={{alignSelf:"flex-start"}}><Host matchContents seedColor="#19805A" colorScheme={dark?"dark":"light"}>
        <Button label={l("‹ Home","‹ होम")} variant="outlined" onPress={()=>router.canGoBack()?router.back():router.replace("/")} />
      </Host></View>
      <Txt v="largeTitle">{l("Motor check","मोटर जाँच")}</Txt>
      <View pointerEvents={busy?"none":"auto"}>
        <Chips items={[[ "pump",l("Pump","पंप")],["tractor",l("Tractor","ट्रैक्टर")],["other",l("Other","अन्य")]]} value={id} onChange={v=>{select(v);reset();}}/>
      </View>
      <View style={{backgroundColor:"#083F36",borderRadius:28,padding:22,gap:14}}>
        <Txt color="#B8FBA9" weight={700}>{demo?l("SIMULATED","डेमो"):busy?l("Listening…","सुन रहे हैं…"):base?l("Reference","सामान्य")+" · "+new Date(base.at).toLocaleDateString():l("First recording","पहली रिकॉर्डिंग")}</Txt>
        <View style={{height:105,flexDirection:"row",alignItems:"flex-end",gap:5}}>
          {Array.from({length:14},(_,i)=><View key={i} style={{flex:1,flexDirection:"row",alignItems:"flex-end"}}>
            <View style={{flex:1,height:5+95*(ref?.bands[i]??0),backgroundColor:"#95D8C8",borderRadius:6}}/>
            {current&&<View style={{flex:1,height:5+95*current.bands[i],backgroundColor:"#FFD485",borderRadius:6}}/>}
          </View>)}
        </View>
        <Txt color="#D6F2EA" v="footnote">{l("Mint · reference    Gold · new sound","हरा · सामान्य    पीला · नई आवाज़")}</Txt>
        <Txt color="white" v="headline">{result||l("Save a known normal run first. Use the same machine, phone, distance and load each time.","पहले सही चलती मशीन की आवाज़ सेव करें। हर बार वही मशीन, फ़ोन, दूरी और लोड रखें।")}</Txt>
      </View>
      <Txt v="subhead">{l("Stay clear of moving parts. Never touch the machine. This check cannot certify safety. Only sound features are saved.","चलते हिस्सों से दूर रहें। मशीन न छुएँ। यह सुरक्षा का प्रमाण नहीं है। सिर्फ़ आवाज़ के आँकड़े सेव होते हैं।")}</Txt>
      {busy?<Btn title={l("Cancel","रद्द करें")} onPress={()=>cancel.current?.()}/>:<>
        <Btn title={base?l("Compare sound · 4 s","आवाज़ जाँचें · 4 सेकंड"):l("Save normal sound · 4 s","सामान्य आवाज़ सेव करें · 4 सेकंड")} onPress={listen}/>
        {result&&<Btn title={l("Read aloud","सुनें")} kind="gray" onPress={()=>Speech.speak((demo?l("Demo. ","डेमो। "):"")+result,{language:s.lang+"-IN"})}/>}
        <Btn title={l("Try simulated change","बदली आवाज़ का डेमो")} kind="tinted" onPress={()=>{setDemo(true);show(example(false)!,example(true)!);}}/>
        {base&&<Btn title={l("Delete reference","पुरानी आवाज़ हटाएँ")} kind="plain" onPress={()=>{const next={...saved};delete next[id];reset();persist(next);}}/>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}
