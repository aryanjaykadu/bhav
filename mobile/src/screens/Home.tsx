import { router } from "expo-router";
import { downside, riskText } from "../../../static/js/risk";
import { offer } from "../../../static/js/field";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {SvgXml} from "react-native-svg";
import {warning,circleText} from "../../../static/js/circle";
import {badgeArt} from "../../../static/js/pastel";
import { Image, ScrollView, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {Farmland,ReplayCard} from "../FieldCard";
import {replay} from "../../../static/js/replay";
import { inr, mkt, useApp, useFmt } from "../core";
import { Stepper, Icon, Loading, Offline, Row, SearchField, Section, Tap, Tile, Txt } from "../kit";
import { CountUpInr, Sparkline } from "../life";
import { CropSheet, DistrictSheet } from "../sheets";

const EXAMPLES = {
  hi: ["कन्नौज में 60 क्विंटल आलू है, आज बेचूँ या रुकूँ?", "हरदोई में 80 बोरी धान है, कहाँ बेचूँ?", "बरेली में 30 क्विंटल गेहूं, MSP मिलेगा?"],
  en: ["I have 60 quintal potato in Kannauj. Sell today or wait?", "80 bags of paddy in Hardoi, where should I sell?", "30 quintal wheat in Bareilly, will I get MSP?"],
};
const QUICK: [string, string, string][] = [["markets", "markets", "markets"], ["prices", "prices", "prices"], ["slip", "slip", "slip"], ["truck", "truck", "markets"]];

export default function Home({ onAsk, onGo }: { onAsk: (q: string) => void; onGo: (tab: string) => void }) {
  const { s, set, t, c, api, meta, dark } = useApp();
  const f = useFmt();
  const insets = useSafeAreaInsets();
  const [bid,setBid]=useState<number|null>(null);
  const [q, setQ] = useState("");
  const [best, setBest] = useState<any>(null);
  const [risk,setRisk]=useState<ReturnType<typeof downside>>(null);
  const [hist, setHist] = useState<number[]>([]);
  const [hold, setHold] = useState<any>(null);
  const [err, setErr] = useState(false);
  const [pick, setPick] = useState<"" | "district" | "crop">("");
  const [cardW, setCardW] = useState(320);
  const ready = !!(s.crop && s.district);

  const [report,setReport]=useState<ReturnType<typeof replay>>(null);
  const enter = (i: number) => (s.motion ? undefined : FadeInDown.delay(60 * i).duration(420));

  const sequence=React.useRef(0);
  const load = React.useCallback(() => {
    const token=++sequence.current;
    if (!ready) return;
    setErr(false); setBid(null); setBest(null); setHold(null);
    Promise.all([
      api("/api/compare", { commodity: s.crop, qty: s.qty, home: s.district, costs: { commission_pct: s.commission, mandi_fee_pct: s.fee, labour_per_qtl: s.labour } }),
      api(`/api/pulse?commodity=${s.crop}&district=${encodeURIComponent(s.district!)}`).catch(() => null),
    ]).then(([cmp, p]: any[]) => {
      if(token!==sequence.current)return;
      setReport(replay(cmp.commodity,p?.history,cmp.data_end));
      setRisk(downside(cmp.commodity,p?.history,cmp.data_end));
      setBest(cmp);
      setHist((p?.history ?? []).slice(-30).map((h: any) => h.price));
      if (cmp.best) api(`/api/hold?commodity=${s.crop}&market=${encodeURIComponent(cmp.best.market)}&qty=${s.qty}`).then(value=>{if(token===sequence.current)setHold(value);}).catch(() => {});
    }).catch(() => {if(token===sequence.current)setErr(true);});
  }, [s.crop, s.district, s.qty, s.commission, s.fee, s.labour, api, ready]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const h = new Date().getHours();
  const greet = t(h < 12 ? "home.morning" : h < 17 ? "home.afternoon" : "home.evening");
  const name = s.name.trim();
  const title = name ? t("home.hello_name", { greet, name }) : greet;
  const today = new Date().toLocaleDateString(s.lang === "hi" ? "hi-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long" });
  const b = best?.best;
  const price=bid??b?.price;
  const quote=b&&offer(best,price);
  const hi=s.lang==="hi";
  const watch=warning(risk,quote,price,hi),words=circleText(hi);
  const v = hold?.verdict ?? "abstain";
  const submit = () => { if (q.trim()) onAsk(q.trim()); };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120, paddingHorizontal: 16 }}
      keyboardShouldPersistTaps="handled">
      <LinearGradient colors={dark?["#102d27",c.bg]:["#D9F1E4","#F3F3EA",c.bg]} pointerEvents="none" style={{position:"absolute",top:0,left:0,right:0,height:320}}/>

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 18 }}>
        <View style={{ flex: 1 }}>
          <View style={{flexDirection:"row",alignItems:"center",gap:8,marginBottom:6}}>
            <Image source={require("../../assets/favicon.png")} style={{width:29,height:29}}/>
            <Txt v="headline" weight={700} color={c.accent}>Bhav</Txt>
          </View>
          <Txt v="largeTitle">{title}</Txt>
          <Txt v="subhead" color={c.label2} style={{ marginTop: 2 }}>{today}{s.district ? ` · ${f.district(s.district)}` : ""}</Txt>
        </View>
        <Tap onPress={() => onGo("settings")}>
          <LinearGradient colors={["#216e53","#073b35"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.6)" }}>
            <Txt v="headline" weight={700} color="#fff">{(name || (s.lang === "hi" ? "भ" : "B")).slice(0, 1).toUpperCase()}</Txt>
          </LinearGradient>
        </Tap>
      </View>

      <Animated.View entering={enter(0)} style={{ marginBottom: 18 }}>
        <SearchField value={q} onChange={setQ} onSubmit={submit} placeholder={t("home.ask")}
          right={<Tap onPress={submit} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
            <Icon name="send" size={20} color={c.onAccent} sw={2.2} /></Tap>} />
      </Animated.View>

      {!s.server&&<Txt v="footnote" color={c.label} style={{marginBottom:10}}>{hi?"सेव किए भाव":"Saved prices"} · {meta?.data_end} · {hi?"पहले पुष्टि करें":"Confirm before travel"}</Txt>}
      {/* the pass */}
      <Animated.View entering={enter(1)} onLayout={e => setCardW(e.nativeEvent.layout.width)}>
        {!ready ? (
          <LinearGradient colors={["#216e53","#073b35"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 30, padding: 22, overflow:"hidden" }}>
            <Farmland/>
            <View style={{width:"67%"}}>
            <Txt v="subhead" weight={600} color="#fff">{t("home.pass")}</Txt>
            <Txt v="title1" color="#fff" style={{ marginTop: 8 }}>{t("home.setup_title")}</Txt>
            <Txt v="subhead" color="#fff" style={{ opacity: 0.9, marginTop: 6, marginBottom: 16 }}>{t("home.setup_body")}</Txt>
            <Tap onPress={() => setPick("district")} style={{ alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 22, height: 48, justifyContent: "center" }}>
              <Txt v="headline" color="#115941">{t("home.setup_cta")}</Txt>
            </Tap>
            </View>
          </LinearGradient>
        ) : err ? <Offline onRetry={load} /> : !best ? <Loading h={210} /> : b ? (
          <Tap onPress={() => onGo("markets")} haptic={false}>
            <LinearGradient colors={["#216e53","#073b35"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={{ borderRadius: 30, padding: 20, overflow:"hidden" }}>
              <Farmland/>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Icon name="pin" size={16} color="#fff" sw={2} />
                <Txt v="subhead" weight={600} color="#fff" style={{ flex: 1, opacity: 0.92 }}>{s.server?t("home.pass"):meta?.data_end}</Txt>
                <View style={{ backgroundColor: "rgba(0,38,36,0.60)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
                  <Txt v="footnote" weight={600} color="#fff">{t("home.for_qty", { qty: s.qty, crop: f.crop(s.crop) })}</Txt>
                </View>
              </View>
              <CountUpInr value={b.net} style={{ fontFamily: "Inter_800ExtraBold", fontSize: 44, letterSpacing: -2, color: "#fff", marginTop: 8 }} />
              <Txt v="headline" color="#fff">{mkt(b.market)} <Txt v="body" color="#fff" style={{ opacity: 0.85 }}>· {f.district(b.district)} · {b.km} km</Txt></Txt>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 30, backgroundColor:"#062f2de6",padding:9,borderRadius:17 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "transparent", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, flexShrink: 1 }}>
                  <Icon name={best.gain_vs_home > 0 ? "arrowUp" : "checkSmall"} size={15} color="#fff" sw={2.4} />
                  <Txt v="footnote" weight={600} color="#fff" lines={2} style={{ flexShrink: 1 }}>
                    {best.gain_vs_home > 0 ? t("home.more_than", { amount: inr(best.gain_vs_home), market: mkt(best.baseline.market) }) : t("home.home_is_best")}
                  </Txt>
                </View>
                <Sparkline values={hist} width={Math.max(80, cardW * 0.34)} height={38} color="#fff" />
              </View>
            </LinearGradient>
          </Tap>
        ) : <Txt>{hi?"इस फसल का भाव उपलब्ध नहीं।":"No saved price for this crop."}</Txt>}
      </Animated.View>

      {!ready&&!s.server&&<Tap style={{alignItems:"center",justifyContent:"center",minHeight:48}} onPress={()=>set({district:"Kannuj",crop:"Potato",qty:50})}>
        <Txt v="subhead" weight={600} color={c.accent}>{hi?"उदाहरण चुनें · कन्नौज, 50 क्विंटल आलू":"Use example · Kannauj, 50 q of potatoes"}  ↗</Txt>
      </Tap>}
      <Tap onPress={()=>router.push("/village")} style={{borderRadius:25,overflow:"hidden",marginTop:14}}>
        <LinearGradient colors={["#F8E5CA","#F1E9FF"]} style={{padding:20,gap:6}}>
          <Txt v="title2" weight={700} color="#553622">{hi?"गाँव साथी":"Village hub"} ↗</Txt>
          <Txt v="subhead" color="#5E4C43">{hi?"गाँव नेटवर्क · ढुलाई · हिसाब":"Village Mesh · Route planning · Financial Copilot"}</Txt>
        </LinearGradient>
      </Tap>
      <Tap onPress={()=>router.push("/farm")} style={{borderRadius:25,overflow:"hidden",marginTop:14}}>
        <LinearGradient colors={["#D2F3E6","#DFEAFF"]} style={{padding:20,gap:6}}>
          <Txt v="footnote" weight={700} color="#236456">BHAV   /   3.0</Txt>
          <Txt v="title2" weight={700} color="#153E38">{hi?"खेत साथी":"Farm Autopilot"}  ↗</Txt>
          <Txt v="subhead" color="#315950">{hi?"समूह बिक्री · खरीद · खेत मॉडल · खेप":"Group sales · Procurement · Farm twin · Passport"}</Txt>
        </LinearGradient>
      </Tap>
      <Animated.View entering={enter(2)} style={{flexDirection:"row",gap:12,marginTop:14}}>
        {[true,false].map(shop=><View key={String(shop)} style={{flex:1}}>
          <Tap onPress={()=>router.push(shop?"/circle":"/motor")} style={{borderRadius:24,overflow:"hidden"}}>
            <LinearGradient colors={shop?["#FFEBD7","#FFDBC2"]:["#EFEBFF","#DDD9FC"]} style={{padding:15,minHeight:178,gap:5}}>
              <View style={{flexDirection:"row",alignItems:"flex-start",justifyContent:"space-between"}}>
                <SvgXml xml={badgeArt(shop)} width={70} height={58}/>
                <Icon name="chevronRight" size={20} color={shop?"#754332":"#4B4076"}/>
              </View>
              <Txt color={shop?"#573422":"#382E5C"} weight={700}>{shop?words.title:hi?"मोटर जाँच":"Motor check"}</Txt>
              <Txt color={shop?"#754332":"#4B4076"} v="footnote">{shop?words.intro:hi?"फ़ोटो, आवाज़ और कंपन":"Photo, sound & vibration"}</Txt>
            </LinearGradient>
          </Tap>
        </View>)}
      </Animated.View>
      {quote && <View style={{marginTop:14,padding:18,gap:9,borderRadius:22,backgroundColor:c.surface}}>
        <Txt weight={700}>{hi?"बराबरी का भाव":"Break-even bid"} · {inr(quote.floor)} {t("common.per_q")}</Txt>
        <Txt v="subhead">{mkt(b.market)} · {hi?"खरीदार का भाव बदलें":"Try the buyer’s offer"}</Txt>
        <View style={{alignSelf:"flex-start"}}><Stepper label={inr(price)} onDec={()=>setBid(Math.max(0,price-10))} onInc={()=>setBid(price+10)}/></View>
        <Txt v="subhead">{hi?"इस भाव पर हाथ में":"Net at this bid"} · {inr(best.baseline.net+quote.gain)}</Txt>
        <Txt color={quote.gain<0?c.negative:c.positive} weight={700}>{inr(quote.gain)} {hi?"अंतर":"vs"} {mkt(best.baseline.market)}</Txt>
      </View>}
      {ready&&b&&<Animated.View key={watch.kind} entering={enter(0)} accessibilityLiveRegion="polite" style={{
        flexDirection:"row",alignItems:"flex-start",gap:12,marginTop:12,padding:16,borderRadius:22,
        backgroundColor:watch.kind==="bid"?"#FFDCD9":watch.kind==="info"?"#DCEFF9":"#FFF0C9"}}>
        <Icon name={watch.kind==="info"?"info":"warning"} color="#69442D" size={21}/>
        <View style={{flex:1,gap:4}}><Txt weight={700} color="#473325">{watch.title}</Txt>
          <Txt v="footnote" color="#5B4433">{watch.body}</Txt></View>
      </Animated.View>}
      {ready&&b&&report&&<ReplayCard key={s.district+"."+s.crop} report={report} qty={s.qty}/>}
      {/* quick actions */}
      <Animated.View entering={enter(2)} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 20, marginBottom: 26 }}>
        {QUICK.map(([k, ic, go]) => (
          <View key={k} style={{ width: "25%", alignItems: "center" }}>
            <Tap onPress={() => onGo(go)} style={{ alignItems: "center", gap: 7 }}>
              <View style={{ width: 58, height: 58, borderRadius: 19, backgroundColor: dark?c.surface:({markets:"#D6F1E0",prices:"#FFF0CC",slip:"#ECE6FF",truck:"#D8EBFE"} as Record<string,string>)[k], alignItems: "center", justifyContent: "center",
                shadowColor: "#174d3d", shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 }}>
                <Icon name={ic} size={27} color={c.accent} sw={1.9} />
              </View>
              <Txt v="footnote" weight={500} lines={1}>{t("home.quick_" + k)}</Txt>
            </Tap>
          </View>
        ))}
      </Animated.View>

      {ready && b ? (
        <Animated.View entering={enter(3)}>
          <View style={{backgroundColor:c.accentTint,borderRadius:20,padding:18,marginBottom:16,gap:7}}>
            <Txt weight={700}>{hi?"ज़िले के भाव का जोखिम":"District price risk"}</Txt>
            <Txt v="subhead">{riskText(risk,hi)}</Txt>
          </View>
          <Section foot={t("markets.updated", { date: f.date(best.data_end) })}>
            <Row tile={<Tile icon="clock" color="orange" />} title={t("verdict." + v)}
              sub={hold?.best ? t("verdict.range", { lo: inr(hold.best.low), hi: inr(hold.best.high), days: hold.best.days }) : t(`verdict.${v}_body`)} onPress={() => onGo("prices")} />
            <Row tile={<Tile icon="rupee" color="green" />} title={`${inr(b.price)}${t("common.per_q")}`} sub={`${t("markets.reported")} ${f.date(b.price_date)}`} value={f.crop(s.crop)} onPress={() => setPick("crop")} />
            {b.surge ? <Row tile={<Tile icon="warning" color="red" />} title={t("markets.surge", { x: b.arrival_x })} /> : null}
          </Section>
        </Animated.View>
      ) : null}

      <Animated.View entering={enter(4)}>
        <Section title={t("home.try")}>
          {EXAMPLES[s.lang].map(x => <Row key={x} tile={<Tile icon="leaf" color="green" />} title={x} onPress={() => onAsk(x)} />)}
        </Section>
      </Animated.View>

      <DistrictSheet visible={pick === "district"} onClose={() => setPick(p => (p === "district" ? "" : p))} onPick={k => { set({ district: k }); if (!s.crop) setTimeout(() => setPick("crop"), 450); }} />
      <CropSheet visible={pick === "crop"} onClose={() => setPick("")} onPick={k => set({ crop: k })} />
    </ScrollView>
  );
}
