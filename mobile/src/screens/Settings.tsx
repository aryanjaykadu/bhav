import React, { useEffect, useState } from "react";
import { Pressable, TextInput, useWindowDimensions, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { inr, useApp, useFmt } from "../core";
import { ICONS } from "../design/icons";
import { STRINGS } from "../design/strings";
import { Badge, Btn, Card, Icon, Loading, Offline, Row, Screen, Section, Seg, Sheet, Stepper, Tile, Toggle, Txt } from "../kit";
import { CropSheet, DistrictSheet } from "../sheets";

type Page = "root" | "atlas" | "about" | "design";

export default function Settings() {
  const [page, setPage] = useState<Page>("root");
  const back = () => setPage("root");
  if (page === "atlas") return <Atlas onBack={back} />;
  if (page === "about") return <About onBack={back} />;
  if (page === "design") return <Design onBack={back} />;
  return <Root go={setPage} />;
}

function BackBar({ onBack }: { onBack: () => void }) {
  const { c, t } = useApp();
  return (
    <Pressable onPress={onBack} hitSlop={10} style={{ flexDirection: "row", alignItems: "center", marginLeft: -6, marginBottom: 4 }}>
      <Icon name="chevronLeft" size={24} color={c.accent} sw={2.2} /><Txt v="body" color={c.accent}>{t("settings.title")}</Txt>
    </Pressable>
  );
}

function Root({ go }: { go: (p: Page) => void }) {
  const { s, set, t, c, meta } = useApp();
  const f = useFmt();
  const [pick, setPick] = useState<"" | "district" | "crop" | "alang" | "server">("");
  const [server, setServer] = useState(s.server);
  const step = (k: "qty" | "commission" | "fee" | "labour", d: number, min: number, max: number, inc: number) =>
    set({ [k]: Math.min(max, Math.max(min, +((s[k] as number) + d * inc).toFixed(1))) } as any);
  const LANGS: Record<string, string> = { hi: "हिन्दी", en: "English", bho: "भोजपुरी", awa: "अवधी" };
  return (
    <Screen title={t("settings.title")}>
      <Section title={t("settings.farm")}>
        <Row tile={<Tile icon="people" color="green" />} title={t("settings.name")}
          right={<TextInput defaultValue={s.name} placeholder={t("settings.name_ph")} placeholderTextColor={c.label3} onEndEditing={e => set({ name: e.nativeEvent.text.trim().slice(0, 24) })}
            style={{ color: c.label2, fontSize: 17, textAlign: "right", minWidth: 120, paddingVertical: 0 }} />} />
        <Row tile={<Tile icon="pin" color="blue" />} title={t("settings.district")} value={s.district ? f.district(s.district) : "—"} onPress={() => setPick("district")} />
        <Row tile={<Tile icon="leaf" color="green" />} title={t("settings.crop")} value={s.crop ? f.crop(s.crop) : "—"} onPress={() => setPick("crop")} />
        <Row tile={<Tile icon="scale" color="orange" />} title={t("settings.qty")} right={<Stepper label={f.qty(s.qty)} onDec={() => step("qty", -1, 1, 5000, s.qty >= 50 ? 10 : 5)} onInc={() => step("qty", 1, 1, 5000, s.qty >= 50 ? 10 : 5)} />} />
        <Row tile={<Tile icon="doc" color="gray" />} title={t("settings.units")} right={<Seg options={[["q", t("units.quintal")], ["bori", t("units.bori")]]} value={s.unit} onChange={v => set({ unit: v })} />} />
      </Section>
      <Section title={t("settings.costs")} foot={t("settings.costs_note")}>
        <Row tile={<Tile icon="rupee" color="indigo" />} title={t("markets.commission")} right={<Stepper label={`${s.commission}%`} onDec={() => step("commission", -1, 0, 10, 0.5)} onInc={() => step("commission", 1, 0, 10, 0.5)} />} />
        <Row tile={<Tile icon="building" color="purple" />} title={t("markets.fee")} right={<Stepper label={`${s.fee}%`} onDec={() => step("fee", -1, 0, 5, 0.5)} onInc={() => step("fee", 1, 0, 5, 0.5)} />} />
        <Row tile={<Tile icon="people" color="pink" />} title={t("markets.labour")} right={<Stepper label={inr(s.labour)} onDec={() => step("labour", -1, 0, 100, 1)} onInc={() => step("labour", 1, 0, 100, 1)} />} />
      </Section>
      <Section title={t("settings.language")}>
        <Row tile={<Tile icon="globe" color="blue" />} title={t("settings.app_language")} right={<Seg options={[["hi", "हिन्दी"], ["en", "English"]]} value={s.lang} onChange={v => set({ lang: v })} />} />
        <Row tile={<Tile icon="speaker" color="green" />} title={t("settings.answer_language")} value={LANGS[s.answerLang ?? s.lang]} onPress={() => setPick("alang")} />
        <Row tile={<Tile icon="mic" color="orange" />} title={t("settings.read_aloud")} right={<Toggle value={s.speak} onChange={v => set({ speak: v })} />} />
      </Section>
      <Section title={t("settings.appearance")} foot={t("settings.glass_note")}>
        <Row tile={<Tile icon="moon" color="indigo" />} title={t("settings.theme")} right={<Seg options={[["system", t("theme.system")], ["light", t("theme.light")], ["dark", t("theme.dark")]]} value={s.theme} onChange={v => set({ theme: v })} />} />
        <Row tile={<Tile icon="glass" color="teal" />} title={t("settings.glass")} right={<Seg full options={[["full", t("glass.full")], ["reduced", t("glass.reduced")], ["off", t("glass.off")]]} value={s.glass} onChange={v => set({ glass: v })} />} />
        <Row tile={<Tile icon="textSize" color="blue" />} title={t("settings.text_size")} right={<Seg options={[["standard", t("text.standard")], ["large", t("text.large")]]} value={s.text} onChange={v => set({ text: v })} />} />
        <Row tile={<Tile icon="motion" color="pink" />} title={t("settings.motion")} right={<Toggle value={s.motion} onChange={v => set({ motion: v })} />} />
      </Section>
      <Section title={t("settings.data")}>
        <Row tile={<Tile icon="clock" color="green" />} title={t("settings.data_to")} value={meta ? f.date(meta.data_end) : "—"} />
        <Row tile={<Tile icon="markets" color="orange" />} title={t("settings.markets")} value={meta ? String(meta.markets) : "—"} />
        <Row tile={<Tile icon="server" color="gray" />} title={t("settings.server")} value={s.server.replace(/^https?:\/\//, "")} onPress={() => { setServer(s.server); setPick("server"); }} />
      </Section>
      <Section title={t("settings.about")}>
        <Row tile={<Tile icon="info" color="gray" />} title={t("settings.how")} onPress={() => go("about")} />
        <Row tile={<Tile icon="atlas" color="indigo" />} title={t("settings.officials")} onPress={() => go("atlas")} />
        <Row tile={<Tile icon="swatch" color="pink" />} title={t("settings.design")} onPress={() => go("design")} />
        <Row tile={<Tile icon="shield" color="green" />} title={t("settings.version")} value="2.0" />
      </Section>

      <DistrictSheet visible={pick === "district"} onClose={() => setPick("")} onPick={k => set({ district: k })} />
      <CropSheet visible={pick === "crop"} onClose={() => setPick("")} onPick={k => set({ crop: k })} />
      <Sheet visible={pick === "alang"} title={t("settings.answer_language")} onClose={() => setPick("")}>
        <Section>{Object.entries(LANGS).map(([k, l]) => (
          <Row key={k} title={l} chevron={false} right={k === (s.answerLang ?? s.lang) ? <Icon name="checkSmall" size={20} color={c.accent} sw={2.2} /> : undefined}
            onPress={() => { set({ answerLang: k as any }); setPick(""); }} />))}</Section>
      </Sheet>
      <Sheet visible={pick === "server"} title={t("settings.server")} onClose={() => setPick("")}>
        <Card style={{ marginBottom: 16 }}>
          <TextInput value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} keyboardType="url"
            style={{ color: c.label, fontSize: 17, paddingVertical: 4 }} />
        </Card>
        <Btn title={t("common.save")} onPress={() => { set({ server: server.trim() }); setPick(""); }} />
      </Sheet>
    </Screen>
  );
}

function Atlas({ onBack }: { onBack: () => void }) {
  const { t, c, s, api } = useApp();
  const f = useFmt();
  const { width } = useWindowDimensions();
  const [a, setA] = useState<any>(null);
  const [err, setErr] = useState(false);
  const load = React.useCallback(() => { setErr(false); api("/api/atlas").then(setA).catch(() => setErr(true)); }, [api]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);
  const W = width - 32 - 24, H = W * 0.7;
  const X = (lon: number) => 6 + ((lon - 77.1) / (84.3 - 77.1)) * (W - 12), Y = (lat: number) => H - 6 - ((lat - 24.55) / (30.1 - 24.55)) * (H - 12);
  const col = (sc: number) => (sc >= 40 ? c.negative : sc >= 15 ? c.warning : c.positive);
  const below = a ? a.districts.reduce((n: number, d: any) => n + d.signals.filter((x: any) => x.type === "below_msp").reduce((m: number, x: any) => m + x.markets_below, 0), 0) : 0;
  const maxA = a ? Math.max(1, ...a.districts.map((d: any) => d.arrivals_7d_t || 0)) : 1;
  return (
    <Screen title={t("atlas.title")} sub={<><BackBar onBack={onBack} /><Txt v="subhead" color={c.label2}>{t("atlas.subtitle")}</Txt></>}>
      {err ? <Offline onRetry={load} /> : !a ? <Loading h={400} /> : (
        <>
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
            {[[a.summary.districts, t("atlas.districts")], [below, t("atlas.below_msp")], [a.summary.surges, t("atlas.surges")]].map(([n, l], i) => (
              <Card key={i} style={{ flex: 1, padding: 14 }}><Txt v="title2">{String(n)}</Txt><Txt v="footnote" color={c.label2}>{String(l)}</Txt></Card>
            ))}
          </View>
          <Card style={{ padding: 12, marginBottom: 28 }}>
            <Svg width={W} height={H}>
              {a.districts.map((d: any) => <Circle key={d.district} cx={X(d.lon)} cy={Y(d.lat)} r={4 + Math.sqrt((d.arrivals_7d_t || 0) / maxA) * 14} fill={col(d.score)} fillOpacity={0.5} stroke={col(d.score)} strokeWidth={1} />)}
            </Svg>
            <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
              {[[c.positive, t("atlas.calm")], [c.warning, t("atlas.watch")], [c.negative, t("atlas.distress")]].map(([cc, l]) => (
                <View key={l} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: cc }} /><Txt v="footnote" color={c.label2}>{l}</Txt></View>
              ))}
            </View>
          </Card>
          <Section title={t("atlas.actions")}>{a.actions.slice(0, 6).map((x: any, i: number) => <Row key={i} tile={<Tile icon="building" color="red" />} title={s.lang === "hi" ? x.text_hi ?? x.text : x.text} />)}</Section>
          <Section title={t("atlas.watchlist")} foot={t("markets.updated", { date: f.date(a.data_end) })}>
            {a.districts.slice(0, 8).map((d: any) => (
              <Row key={d.district} title={s.lang === "hi" ? d.hi : d.name}
                sub={d.signals.filter((x: any) => x.type === "below_msp").map((x: any) => `${x.commodity} ${x.gap_pct}%`).join(" · ") || "—"}
                right={<Txt v="headline" color={col(d.score)}>{d.score}</Txt>} />
            ))}
          </Section>
        </>
      )}
    </Screen>
  );
}

function About({ onBack }: { onBack: () => void }) {
  const { t, api } = useApp();
  const f = useFmt();
  const [m, setM] = useState<any>(null);
  useEffect(() => { api("/api/model").then(setM).catch(() => setM(false)); }, [api]);
  return (
    <Screen title={t("about.title")} sub={<BackBar onBack={onBack} />}>
      <Card style={{ marginBottom: 28, gap: 12 }}>{["p1", "p2", "p3", "p4"].map(k => <Txt key={k} v="callout">{t("about." + k)}</Txt>)}</Card>
      {m === null ? <Loading h={240} /> : m === false ? <Offline /> : (
        <>
          <Section title={t("about.finding")} foot={t("about.finding_body")}>
            {Object.entries(m.opportunity.by_crop ?? {}).map(([k, v]: any) => <Row key={k} title={f.crop(k)} value={`${inr(v.median_gain_rs_q)}${t("common.per_q")}`} valueBold />)}
          </Section>
          <Section title={t("prices.next")} foot={t("prices.honest")}>
            {Object.entries(m.metrics.horizons ?? {}).map(([h, v]: any) => <Row key={h} title={t("common.days", { n: h })} sub={`±${inr(v.mae_naive_rs)}`} value={`${Math.round(v.p10_p90_coverage * 100)}%`} />)}
          </Section>
          <Section title={t("settings.sources")}>
            <Row title="Agmarknet (DMI, Ministry of Agriculture)" sub="api.agmarknet.gov.in" />
            <Row title="UPAG (DA&FW)" sub="MSP · state prices 2019–2026" />
            <Row title="data.gov.in" sub="Government Open Data License – India" />
          </Section>
        </>
      )}
    </Screen>
  );
}

function Design({ onBack }: { onBack: () => void }) {
  const { c, t } = useApp();
  const [seg, setSeg] = useState<"a" | "b" | "c">("a");
  const [on, setOn] = useState(true);
  const [q, setQ] = useState(50);
  const swatches: [string, string][] = [["bg", c.bg], ["surface", c.surface], ["label", c.label], ["label2", c.label2], ["accent", c.accent], ["positive", c.positive], ["warning", c.warning], ["negative", c.negative]];
  return (
    <Screen title={t("settings.design")} sub={<BackBar onBack={onBack} />}>
      <Txt v="footnote" color={c.label2} style={{ marginLeft: 16, marginBottom: 7 }}>Color</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 28 }}>
        {swatches.map(([k, v]) => <View key={k} style={{ width: "23%", borderRadius: 10, overflow: "hidden", backgroundColor: c.surface }}><View style={{ height: 40, backgroundColor: v }} /><Txt v="caption" style={{ padding: 6 }}>{k}</Txt></View>)}
      </View>
      <Txt v="footnote" color={c.label2} style={{ marginLeft: 16, marginBottom: 7 }}>Type</Txt>
      <Card style={{ marginBottom: 28 }}>{(["largeTitle", "title2", "headline", "body", "subhead", "footnote"] as const).map(v => <Txt key={v} v={v}>{v} · भाव ₹40,210</Txt>)}</Card>
      <Txt v="footnote" color={c.label2} style={{ marginLeft: 16, marginBottom: 7 }}>Icons · {Object.keys(ICONS).length}</Txt>
      <Card style={{ flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 28 }}>{Object.keys(ICONS).map(k => <Icon key={k} name={k} size={24} />)}</Card>
      <Section title="Controls">
        <Row tile={<Tile icon="globe" color="blue" />} title="Segmented" right={<Seg options={[["a", "हिन्दी"], ["b", "English"], ["c", "भोजपुरी"]]} value={seg} onChange={setSeg} />} />
        <Row tile={<Tile icon="mic" color="orange" />} title="Switch" right={<Toggle value={on} onChange={setOn} />} />
        <Row tile={<Tile icon="scale" color="green" />} title="Stepper" right={<Stepper label={`${q} q`} onDec={() => setQ(q - 5)} onInc={() => setQ(q + 5)} />} />
        <Row titleNode={<View style={{ flexDirection: "row", gap: 6 }}><Badge label="Best" /><Badge tone="warn" label="2.1×" /><Badge tone="neg" label="MSP" /><Badge tone="gray" label="Sample" /></View>} />
      </Section>
      <View style={{ gap: 10, marginBottom: 28 }}>
        <Btn title="Filled" /><Btn kind="tinted" title="Tinted" /><Btn kind="gray" title="Gray" /><Btn small kind="tinted" icon="speaker" title="Small" />
      </View>
      <Section title="Strings · हिन्दी / English" foot={`${Object.keys(STRINGS.hi).length} strings · design/strings.json`}>
        {(["home.best", "verdict.split", "markets.quote_trap"] as const).map(k => <Row key={k} title={(STRINGS.hi as any)[k]} sub={(STRINGS.en as any)[k]} />)}
      </Section>
    </Screen>
  );
}
