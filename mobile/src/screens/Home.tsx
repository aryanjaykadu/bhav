import { router } from "expo-router";
import { downside, riskText } from "../../../static/js/risk";
import { offer } from "../../../static/js/field";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Line } from "react-native-svg";
import { ACTION, cropTheme, inr, mkt, skyNow, useApp, useFmt } from "../core";
import { Stepper, Icon, Loading, Offline, Row, SearchField, Section, Tap, Tile, Txt } from "../kit";
import { CountUpInr, Sky, Sparkline } from "../life";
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
  const ct = cropTheme(s.crop);
  const sky = skyNow(dark);
  const enter = (i: number) => (s.motion ? undefined : FadeInDown.delay(60 * i).duration(420));

  const load = React.useCallback(() => {
    if (!ready) return;
    setErr(false); setBid(null); setBest(null); setHold(null);
    Promise.all([
      api("/api/compare", { commodity: s.crop, qty: s.qty, home: s.district, costs: { commission_pct: s.commission, mandi_fee_pct: s.fee, labour_per_qtl: s.labour } }),
      api(`/api/pulse?commodity=${s.crop}&district=${encodeURIComponent(s.district!)}`).catch(() => null),
    ]).then(([cmp, p]: any[]) => {
      setRisk(downside(cmp.commodity,p?.history,cmp.data_end));
      setBest(cmp);
      setHist((p?.history ?? []).slice(-30).map((h: any) => h.price));
      if (cmp.best) api(`/api/hold?commodity=${s.crop}&market=${encodeURIComponent(cmp.best.market)}&qty=${s.qty}`).then(setHold).catch(() => setHold(null));
    }).catch(() => setErr(true));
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
  const v = hold?.verdict ?? "abstain";
  const submit = () => { if (q.trim()) onAsk(q.trim()); };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120, paddingHorizontal: 16 }}
      keyboardShouldPersistTaps="handled">
      <Sky colors={sky.colors} height={insets.top + 380} />

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 18 }}>
        <View style={{ flex: 1 }}>
          <Txt v="largeTitle">{title}</Txt>
          <Txt v="subhead" color={c.label2} style={{ marginTop: 2 }}>{today}{s.district ? ` · ${f.district(s.district)}` : ""}</Txt>
        </View>
        <Tap onPress={() => onGo("settings")}>
          <LinearGradient colors={ct.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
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
          <LinearGradient colors={ct.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 20 }}>
            <Txt v="subhead" weight={600} color={ct.ink}>{s.server?t("home.pass"):meta?.data_end}</Txt>
            <Txt v="title1" color={ct.ink} style={{ marginTop: 8 }}>{t("home.setup_title")}</Txt>
            <Txt v="subhead" color={ct.ink} style={{ opacity: 0.9, marginTop: 6, marginBottom: 16 }}>{t("home.setup_body")}</Txt>
            <Tap onPress={() => setPick("district")} style={{ alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 22, height: 48, justifyContent: "center" }}>
              <Txt v="headline" color={ct.grad[1]}>{t("home.setup_cta")}</Txt>
            </Tap>
          </LinearGradient>
        ) : err ? <Offline onRetry={load} /> : !best ? <Loading h={210} /> : b ? (
          <Tap onPress={() => onGo("markets")} haptic={false}>
            <LinearGradient colors={ct.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={{ borderRadius: 22, padding: 20, overflow: "hidden", shadowColor: ct.color, shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 8 }}>
              {/* furrows + sun glow: static decoration */}
              <Svg width={cardW} height={110} style={{ position: "absolute", left: 0, bottom: 0, opacity: 0.16 }}>
                {[-60, 80, 230, 380, 520].map((x, i) => <Line key={i} x1={cardW * 0.72} y1={0} x2={(x / 400) * cardW} y2={110} stroke="#fff" strokeWidth={1.4} />)}
              </Svg>
              <View style={{ position: "absolute", right: -50, top: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: "rgba(255,255,255,0.16)" }} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Icon name="pin" size={16} color={ct.ink} sw={2} />
                <Txt v="subhead" weight={600} color={ct.ink} style={{ flex: 1, opacity: 0.92 }}>{s.server?t("home.pass"):meta?.data_end}</Txt>
                <View style={{ backgroundColor: "rgba(255,255,255,0.22)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
                  <Txt v="footnote" weight={600} color={ct.ink}>{t("home.for_qty", { qty: s.qty, crop: f.crop(s.crop) })}</Txt>
                </View>
              </View>
              <CountUpInr value={b.net} style={{ fontFamily: "Inter_800ExtraBold", fontSize: 50, letterSpacing: -2, color: ct.ink, marginTop: 8 }} />
              <Txt v="headline" color={ct.ink}>{mkt(b.market)} <Txt v="body" color={ct.ink} style={{ opacity: 0.85 }}>· {f.district(b.district)} · {b.km} km</Txt></Txt>
              <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, flexShrink: 1 }}>
                  <Icon name={best.gain_vs_home > 0 ? "arrowUp" : "checkSmall"} size={15} color={ct.ink} sw={2.4} />
                  <Txt v="footnote" weight={600} color={ct.ink} lines={2} style={{ flexShrink: 1 }}>
                    {best.gain_vs_home > 0 ? t("home.more_than", { amount: inr(best.gain_vs_home), market: mkt(best.baseline.market) }) : t("home.home_is_best")}
                  </Txt>
                </View>
                <Sparkline values={hist} width={Math.max(80, cardW * 0.34)} height={54} color={ct.ink} />
              </View>
            </LinearGradient>
          </Tap>
        ) : <Txt>{hi?"इस फसल का भाव उपलब्ध नहीं।":"No saved price for this crop."}</Txt>}
      </Animated.View>

      {quote && <View style={{marginTop:14,padding:18,gap:9,borderRadius:22,backgroundColor:c.surface}}>
        <Txt weight={700}>{hi?"बराबरी का भाव":"Break-even bid"} · {inr(quote.floor)} {t("common.per_q")}</Txt>
        <Txt v="subhead">{mkt(b.market)} · {hi?"खरीदार का भाव बदलें":"Try the buyer’s offer"}</Txt>
        <View style={{alignSelf:"flex-start"}}><Stepper label={inr(price)} onDec={()=>setBid(Math.max(0,price-10))} onInc={()=>setBid(price+10)}/></View>
        <Txt v="subhead">{hi?"इस भाव पर हाथ में":"Net at this bid"} · {inr(best.baseline.net+quote.gain)}</Txt>
        <Txt color={quote.gain<0?c.negative:c.positive} weight={700}>{inr(quote.gain)} {hi?"अंतर":"vs"} {mkt(best.baseline.market)}</Txt>
      </View>}
      <Tap onPress={()=>router.push("/motor")} style={{marginTop:16}}>
        <LinearGradient colors={["#073B35","#126453"]} style={{borderRadius:22,padding:19,flexDirection:"row",gap:14,alignItems:"center"}}>
          <View style={{flexDirection:"row",alignItems:"center",gap:3}}>{[12,27,44,22,34,14].map(h=><View key={h} style={{width:4,height:h,borderRadius:4,backgroundColor:"#C6FA97"}}/>)}</View>
          <View style={{flex:1}}><Txt color="white" v="title3">{hi?"मोटर जाँच":"Motor check"}</Txt>
            <Txt color="#BCF3D7" v="subhead">{hi?"आवाज़ मिलाएँ · ऑफ़लाइन":"Compare sounds · Offline"}</Txt></View>
          <Txt color="#C6FA97" v="title1">›</Txt>
        </LinearGradient>
      </Tap>
      {/* quick actions */}
      <Animated.View entering={enter(2)} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 20, marginBottom: 26 }}>
        {QUICK.map(([k, ic, go]) => (
          <View key={k} style={{ width: "25%", alignItems: "center" }}>
            <Tap onPress={() => onGo(go)} style={{ alignItems: "center", gap: 7 }}>
              <View style={{ width: 58, height: 58, borderRadius: 19, backgroundColor: ACTION[k], alignItems: "center", justifyContent: "center",
                shadowColor: ACTION[k], shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 5 }}>
                <Icon name={ic} size={27} color="#fff" sw={1.9} />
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
