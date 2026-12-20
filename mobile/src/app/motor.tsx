import Animated,{FadeInDown,FadeIn} from "react-native-reanimated";
import {LinearGradient} from "expo-linear-gradient";
import { Button, Host } from "@expo/ui";
import Storage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useRef, useState } from "react";
import { Accelerometer, type AccelerometerMeasurement } from "expo-sensors";
import { AppState, Image, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AudioManager, AudioRecorder } from "react-native-audio-api";
import { partNames, rememberView } from "../../../static/js/parts";
import { assessment, motionExample, vibration } from "../../../static/js/condition";
import { scanPart } from "../partCamera";
import { example, fingerprint } from "../../../static/js/field";
import { useApp } from "../core";
import { Btn, Chips, Sheet, Txt } from "../kit";

type Print = NonNullable<ReturnType<typeof fingerprint>> & {motion?: ReturnType<typeof vibration>};
type Scan=NonNullable<Awaited<ReturnType<typeof scanPart>>>;
const names:Record<string,string[]>=partNames;
const photoKey="bhav.machine.views.v1";
export default function Motor(){
  const {s,c,dark}=useApp();
  const l=(en:string,hi:string)=>s.lang==="hi"?hi:en;
  const [profile,switchProfile]=useState("1");
  const [kind,select]=useState("pump"), [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState<Record<string,Print>>({});
  const [result,setResult]=useState(""), [current,setCurrent]=useState<Print>();
  const [demo,setDemo]=useState(false);
  const cancel=useRef<null|(()=>void)>(null);
  const [part,setPart]=useState("general");
  const [photos,setPhotos]=useState<Record<string,Record<string,number[]>>>({});
  const [scan,setScan]=useState<Scan>();
  const [choosing,setChoosing]=useState(false);
  const [scanning,setScanning]=useState(false);
  const [ready,setReady]=useState(false);
  const id=kind+(profile==="1"?"":"."+profile);
  const slot=part==="general"?id:id+"."+part;
  const partName=(k:string)=>names[k][s.lang==="hi"?1:0];
  const base=saved[slot], ref=demo?example(false):base;
  const key="bhav.sounds.v1";
  useEffect(()=>{
    Storage.multiGet([key,photoKey]).then(([[,sound],[,views]])=>{
      if(sound)setSaved(JSON.parse(sound));
      if(views)setPhotos(JSON.parse(views));
      setReady(true);
    }).catch(()=>setResult("Storage unavailable · स्टोरेज उपलब्ध नहीं"));
    const sub=AppState.addEventListener("change",state=>{if(state==="background") cancel.current?.();});
    return ()=>{sub.remove();cancel.current?.();Speech.stop();};
  },[]);
  function reset(){setResult("");setDemo(false);setCurrent(undefined);}
  function show(a:Print,b:Print){
    setCurrent(b);
    setResult(assessment(part,a,b,s.lang==="hi"));
  }
  async function photograph(camera:boolean){
    reset();
    setScanning(true);
    try{
      const data=await scanPart(camera,photos[id]??{});
      if(data===undefined)return;
      if(!data?.prediction){
        setResult(l("Image unclear. Centre one part in better light.","फ़ोटो साफ़ नहीं है। रोशनी में एक पुर्ज़ा बीच में रखें।"));
        return;
      }
      setScan(data);setChoosing(true);
    }catch{
      setResult(l("Cannot read photo. Check permissions or choose a part.","फ़ोटो नहीं पढ़ सके। अनुमति जाँचें या पुर्ज़ा चुनें।"));
    }finally{setScanning(false);}
  }
  async function updateViews(k:string,vector?:number[]){
    const next={...photos,[id]:{...photos[id]}};
    if(vector)next[id][k]=rememberView(next[id][k],vector);
    else delete next[id][k];
    try{await Storage.setItem(photoKey,JSON.stringify(next));setPhotos(next);}
    catch{setResult(l("Could not save photo pattern.","फ़ोटो पैटर्न सेव नहीं हुआ।"));}
  }
  function choose(k:string){
    reset();setPart(k);setChoosing(false);
    if(k!=="general"&&scan?.prediction)updateViews(k,scan.prediction.vector);
    setScan(undefined);
  }
  async function persist(next:Record<string,Print>){
    try{await Storage.setItem(key,JSON.stringify(next));setSaved(next);return true;}
    catch{setResult(l("Cannot save on this phone.","इस फ़ोन पर सेव नहीं हुआ।"));return false;}
  }
  async function listen(){
    if(cancel.current)return;
    reset();setBusy(true);
    let stopped=false, wake=()=>{}, recorder:AudioRecorder|undefined;
    const samples:AccelerometerMeasurement[]=[];
    let sensor:ReturnType<typeof Accelerometer.addListener>|undefined;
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
      // Permission failures or absent hardware leave sound comparison available.
      try{
        if(await Accelerometer.isAvailableAsync()&&(await Accelerometer.requestPermissionsAsync()).granted&&!stopped){
          Accelerometer.setUpdateInterval(10);
          sensor=Accelerometer.addListener(p=>{if(!stopped&&samples.length<1050)samples.push(p);});
        }
      }catch{ /* sound only */ }
      if(stopped)return;
      if(config.status==="error"||(await recorder.start()).status==="error") throw Error();
      if(!stopped)await new Promise<void>(resolve=>{wake=resolve;setTimeout(resolve,4400);});
      if(stopped)return;
      const print=data&&fingerprint((data as Float32Array).subarray(0,n),rate);
      if(!print){setResult(l("No clear steady signal. Retry away from voices and wind.","आवाज़ साफ़ नहीं है। हवा और बातचीत से दूर दोहराएँ।"));return;}
      const check={...print,motion:vibration(samples)};
      if(base)show(base,check);
      else if(await persist({...saved,[slot]:check})){
        setResult(check.motion?l("Sound and vibration saved.","आवाज़ और कंपन सेव हुए।")+" "+check.motion.hz+" Hz":
          l("Sound saved. No steady vibration. Delete the reference and retry to add vibration.","आवाज़ सेव हुई। स्थिर कंपन नहीं मिला। कंपन जोड़ने के लिए पुराना नमूना हटाकर फिर लें।"));
      }
    }catch{setResult(l("Check microphone permission and retry.","माइक की अनुमति जाँचें और फिर कोशिश करें।"));}
    finally{
      stopped=true;
      sensor?.remove();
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
      <Txt v="footnote" color={c.label2}>{l("Offline · Use the same profile for each machine. Each has separate sound, motion and photo references.","हर मशीन की अलग प्रोफ़ाइल रखें। आवाज़, कंपन और फ़ोटो अलग सेव होंगे।")}</Txt>
      <View pointerEvents={busy||scanning?"none":"auto"}>
        <Chips items={[[ "pump",l("Pump","पंप")],["tractor",l("Tractor","ट्रैक्टर")],["other",l("Other","अन्य")]]} value={kind} onChange={v=>{select(v);setPart("general");reset();}}/>
        <Chips items={["1","2","3"].map(k=>[k,l("Unit ","मशीन ")+k] as [string,string])} value={profile} onChange={v=>{switchProfile(v);setPart("general");reset();}}/>
      </View>
      <View style={{backgroundColor:dark?c.surface:"#EAE6FF",borderRadius:22,padding:16,gap:10}} pointerEvents={busy||scanning||!ready?"none":"auto"}>
        <Txt v="footnote" color={c.accent} weight={700}>{l("01   IDENTIFY PART","01   पुर्ज़ा पहचानें")}</Txt>
        <Txt v="title3">{partName(part)}</Txt>
        <Txt v="subhead">{l("With the machine off, centre one visible part. Keep guards in place.","मशीन बंद हो तो एक बाहरी पुर्ज़ा बीच में रखें। सुरक्षा कवर न हटाएँ।")}</Txt>
        <Btn title={scanning?l("Checking…","जाँच जारी…"):l("Scan with camera","कैमरे से पहचानें")} kind="tinted" onPress={()=>photograph(true)}/>
        <View style={{flexDirection:"row",gap:6,flexWrap:"wrap"}}>
          <Btn small kind="gray" title={l("Photo","फ़ोटो")} onPress={()=>photograph(false)}/>
          <Btn small kind="gray" title={l("Choose part","पुर्ज़ा चुनें")} onPress={()=>setChoosing(true)}/>
          {photos[id]?.[part]&&<Btn small kind="plain" title={l("Forget view","फ़ोटो पैटर्न हटाएँ")} onPress={()=>updateViews(part)}/>}
        </View>
      </View>
      <Sheet visible={choosing} title={l("Confirm part","पुर्ज़ा पक्का करें")} onClose={()=>{setChoosing(false);setScan(undefined);}}>
        {scan&&<View style={{gap:12,marginBottom:14}}>
          <Image source={{uri:scan.preview}} style={{width:100,height:100,borderRadius:18,alignSelf:"center"}}/>
          <Txt v="headline">{scan.prediction?.part?(scan.prediction.personal?l("Saved view","पहले देखी फ़ोटो"):l("Possible match","संभावित पहचान"))+" · "+partName(scan.prediction.part):l("Not sure. Choose below.","पहचान साफ़ नहीं है। नीचे चुनें।")}</Txt>
          <Txt v="subhead">{l("Confirm or correct the suggestion. Bhav remembers the part’s edge pattern locally. If unsure, cancel.","पहचान पक्की करें या बदलें। पुर्ज़े का पैटर्न इसी फ़ोन पर रहेगा। संदेह हो तो वापस जाएँ।")}</Txt>
        </View>}
        {Object.keys(names).map(k=><View key={k} style={{marginBottom:8}}>
          <Btn title={partName(k)} kind={scan?.prediction?.part===k?"filled":"gray"} onPress={()=>choose(k)}/>
        </View>)}
      </Sheet>
      <LinearGradient colors={["#594F82","#2D3155"]} start={{x:1,y:0}} end={{x:0,y:1}} style={{borderRadius:28,padding:22,gap:14}}>
        <Txt color="#B8FBA9" weight={700}>{demo?l("SIMULATED","डेमो"):busy?l("Listening…","सुन रहे हैं…"):base?l("Reference","सामान्य")+" · "+new Date(base.at).toLocaleDateString():l("First recording","पहली रिकॉर्डिंग")}</Txt>
        <Animated.View key={result} entering={s.motion?undefined:FadeIn.duration(320)} style={{height:105,flexDirection:"row",alignItems:"flex-end",gap:5}}>
          {Array.from({length:14},(_,i)=><View key={i} style={{flex:1,flexDirection:"row",alignItems:"flex-end"}}>
            <View style={{flex:1,height:5+95*(ref?.bands[i]??0),backgroundColor:"#95D8C8",borderRadius:6}}/>
            {current&&<View style={{flex:1,height:5+95*current.bands[i],backgroundColor:"#FFD485",borderRadius:6}}/>}
          </View>)}
        </Animated.View>
        <Txt color="#D6F2EA" v="footnote">{l("Mint · reference    Gold · new sound","हरा · सामान्य    पीला · नई आवाज़")}</Txt>
        <Animated.View key={"text"+result} entering={s.motion?undefined:FadeInDown.duration(300)}><Txt color="white" v="headline">{result||l("Save a known normal run first. Use the same machine, phone, distance and load each time.","पहले सही चलती मशीन की आवाज़ सेव करें। हर बार वही मशीन, फ़ोन, दूरी और लोड रखें।")}</Txt>
        </Animated.View>
      </LinearGradient>
      <Txt v="footnote" weight={700} color={c.accent}>{l("02   SOUND + VIBRATION","02   आवाज़ और कंपन")}</Txt>
      <Txt v="subhead">{l("Lay the phone flat on the same dry, solid floor spot well away from machinery. Never on the machine. Keep still. Floor vibration may be too weak. This cannot certify safety.","फ़ोन मशीन से सुरक्षित दूरी पर उसी सूखी, ठोस ज़मीन पर सपाट रखें। मशीन पर कभी न रखें। फ़ोन न हिलाएँ। कंपन कम मिल सकता है। यह सुरक्षा का प्रमाण नहीं है।")}</Txt>
      {base&&!demo&&<Txt v="footnote">{base.motion?l("Reference vibration","सामान्य कंपन")+" · "+(base.motion.rms*1000).toFixed(1)+" mg · "+base.motion.hz+" Hz":l("Sound-only reference. Replace it to add vibration.","केवल आवाज़ का नमूना। कंपन के लिए नया नमूना लें।")}</Txt>}
      {!ready||scanning?null:busy?<Btn title={l("Cancel","रद्द करें")} onPress={()=>cancel.current?.()}/>:<>
        <Btn title={base?l("Compare both · 4 s","दोनों जाँचें · 4 सेकंड"):l("Save normal run · 4 s","सामान्य नमूना लें · 4 सेकंड")} onPress={listen}/>
        {result&&<Btn title={l("Read aloud","सुनें")} kind="gray" onPress={()=>Speech.speak((demo?l("Demo. ","डेमो। "):"")+result,{language:s.lang+"-IN"})}/>}
        <Btn title={l("Try simulated change","बदली आवाज़ का डेमो")} kind="tinted" onPress={()=>{setDemo(true);show({...example(false)!,motion:motionExample(false)},{...example(true)!,motion:motionExample(true)});}}/>
        {base&&<Btn title={l("Delete reference","पुराना नमूना हटाएँ")} kind="plain" onPress={()=>{const next={...saved};delete next[slot];reset();persist(next);}}/>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}
