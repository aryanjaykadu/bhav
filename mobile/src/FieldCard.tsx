import React, {useState} from "react";
import {View, StyleSheet} from "react-native";
import {SvgXml} from "react-native-svg";
import Animated, {FadeIn, FadeInDown} from "react-native-reanimated";
import {landscape} from "../../static/js/landscape";
import {replay, exposure, replayWords, lossLimit} from "../../static/js/replay";
import {inr,useApp,useFmt} from "./core";
import {Tap,Txt,Stepper} from "./kit";

const art=landscape();
export function Farmland(){
  const {s}=useApp();
  return <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill}
    entering={s.motion?undefined:FadeIn.duration(540)}>
    <SvgXml xml={art} width="100%" height="100%"/>
  </Animated.View>;
}

type Report=NonNullable<ReturnType<typeof replay>>;
export function ReplayCard({report,qty}:{report:Report;qty:number}){
  const {s,c}=useApp(),f=useFmt();
  const w=replayWords(s.lang==="hi");
  const [share,setShare]=useState(50);
  const [open,setOpen]=useState(false);
  const {changes,held}=exposure(report,qty,share)!;
  const [budget,setBudget]=useState(1000);
  const check=lossLimit(report,qty,budget,held,s.lang==="hi")!;
  const limit=Math.max(1,...exposure(report,qty,100)!.changes.map(Math.abs));
  return <Animated.View entering={s.motion?undefined:FadeInDown.duration(340)}
    style={{padding:18,backgroundColor:c.surface,borderRadius:26,gap:12,marginTop:14}}>
    <Txt color={c.accent} weight={700} v="footnote">{w.tag}  ·  {report.date}</Txt>
    <Txt v="title2" weight={700}>{w.title}</Txt>
    <Txt v="subhead">{w.base} · {inr(report.price)}/{w.unit}</Txt>
    <View style={{backgroundColor:c.fill,borderRadius:16,padding:4,flexDirection:"row"}}>
      {[0,25,50,75,100].map(n=><View key={n} style={{flex:1}}>
        <Tap onPress={()=>setShare(n)} style={{alignItems:"center",justifyContent:"center",minHeight:44,borderRadius:13,backgroundColor:n===share?c.accent:"transparent"}}>
          <Txt v="footnote" weight={700} color={n===share?c.onAccent:c.label}>{n}%</Txt>
        </Tap>
      </View>)}
    </View>
    <Txt weight={600}>{w.hold} · {held} / {qty} {w.unit}</Txt>
    <View key={share} accessibilityLiveRegion="polite" style={{gap:10}}>
      {changes.map((value:number,i:number)=>{
        const tone=value<0?c.negative:value>0?c.positive:c.label2;
        return <View key={i} style={{flexDirection:"row",gap:10,alignItems:"center"}}>
          <Txt v="subhead" style={{minWidth:55}}>{w.labels[i]}</Txt>
          <View style={{flex:1,backgroundColor:c.fill,borderRadius:8}}>
            <Animated.View entering={s.motion?undefined:FadeIn.duration(270).delay(i*50)}
              style={{height:8,width:`${100*Math.abs(value)/limit}%`,backgroundColor:tone,borderRadius:8}}/>
          </View>
          <Txt color={tone} weight={700} v="subhead">{value<0?"−":value>0?"+":""}{inr(Math.abs(value))}</Txt>
        </View>;
      })}
    </View>
    <Txt color={c.label2} v="footnote">{w.note}</Txt>
    <View style={{padding:14,borderRadius:18,backgroundColor:c.fill,gap:10}}>
      <Txt weight={700} v="subhead">{w.budget}</Txt>
      <View style={{alignSelf:"flex-start"}}>
        <Stepper label={inr(budget)} onDec={()=>setBudget(Math.max(0,budget-250))} onInc={()=>setBudget(Math.min(1000000,budget+250))}/>
      </View>
      <Animated.View key={budget+"."+share} entering={s.motion?undefined:FadeIn.duration(180)}>
        <Txt v="subhead" color={check.over?c.negative:c.label}>{check.message}</Txt>
      </Animated.View>
    </View>
    <Tap onPress={()=>setOpen(!open)} style={{minHeight:44,justifyContent:"center",alignItems:"center",backgroundColor:c.accentTint,borderRadius:15}}>
      <Txt weight={600} v="subhead" color={c.accent}>{open?w.close+"  −":w.more+"  +"}</Txt>
    </Tap>
    {open&&<Animated.View entering={s.motion?undefined:FadeInDown.duration(280)} style={{gap:10}}>
      <Txt v="footnote" color={c.label2}>{w.base} → {w.week}</Txt>
      {report.matches.map((r:Report["matches"][number])=><View key={r.date} style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",gap:4}}>
        <Txt v="footnote">{f.district(r.district)} · {r.date}</Txt>
        <Txt v="footnote" weight={700}>{inr(r.start)} → {inr(r.end)}</Txt>
      </View>)}
    </Animated.View>}
  </Animated.View>;
}
