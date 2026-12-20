import React, { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";
import { cropTheme, inr, median, useApp, useFmt } from "../core";
import { TOKENS } from "../design/tokens";
import { Card, Chips, Icon, Loading, Offline, Row, Screen, Section, Seg, Tile, Txt } from "../kit";

const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function Prices() {
  const { s, set, t, c, api, meta } = useApp();
  const f = useFmt();
  const { width } = useWindowDimensions();
  const [p, setP] = useState<any>(null);
  const [err, setErr] = useState(false);
  const [period, setPeriod] = useState<"30" | "90" | "180">("90");
  const crop = s.crop ?? "Potato", home = s.district ?? "Kannuj";
  const load = React.useCallback(() => { setErr(false); setP(null); api(`/api/pulse?commodity=${crop}&district=${encodeURIComponent(home)}`).then(setP).catch(() => setErr(true)); }, [crop, home, api]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  let body = null;
  if (err) body = <Offline onRetry={load} />;
  else if (!p) body = <Loading h={380} />;
  else if (!p.history.length) body = <Card><Txt color={c.label2}>{t("verdict.abstain_body")}</Txt></Card>;
  else {
    const hist = p.history as { date: string; price: number }[];
    const fan = [7, 14, 28].map(h => ({ h, lo: median(p.markets.map((m: any) => m[`p${h}`]?.[0])), mid: median(p.markets.map((m: any) => m[`p${h}`]?.[1])), hi: median(p.markets.map((m: any) => m[`p${h}`]?.[2])) }))
      .filter(x => x.mid != null) as { h: number; lo: number; mid: number; hi: number }[];
    const now = median(hist.slice(-5).map(h => h.price)) ?? 0;
    const cut = new Date(hist[hist.length - 1].date).getTime() - 7 * 864e5;
    const prev = median(hist.filter(h => new Date(h.date).getTime() <= cut).slice(-3).map(h => h.price));
    const ch = prev ? ((now - prev) / prev) * 100 : 0;
    const f28 = fan[fan.length - 1];
    const se = p.season ?? {};
    const idx = se.index ? (Object.entries(se.index) as [string, number][]) : [];
    const mx = Math.max(...idx.map(x => x[1])), mn = Math.min(...idx.map(x => x[1]));
    const mlab = (en: string) => f.months[EN_MONTHS.indexOf(en)];
    body = (
      <>
        <Card style={{ marginBottom: 28 }}>
          <Txt v="subhead" color={c.label2}>{s.server?t("prices.today"):meta?.data_end} · {t("prices.markets_n", { n: p.markets.length })}</Txt>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <Txt v="display">{inr(now)}</Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
              <Icon name={ch >= 0 ? "arrowUp" : "arrowDown"} size={15} color={ch >= 0 ? c.positive : c.negative} sw={2.2} />
              <Txt v="headline" color={ch >= 0 ? c.positive : c.negative}>{Math.abs(ch).toFixed(1)}%</Txt>
            </View>
            <Txt v="subhead" color={c.label2}>{t("prices.change_week")}</Txt>
          </View>
          {s.server?<View style={{ marginVertical: 12 }}><Seg options={[["30", "1M"], ["90", "3M"], ["180", "6M"]]} value={period} onChange={setPeriod} /></View>:null}
          <Chart hist={hist} fan={fan} msp={p.msp.has_msp ? p.msp.price : null} days={+period} W={width - 32 - 36} color={cropTheme(crop).color} tint={cropTheme(crop).tint} />
        </Card>
        <Section title={t("prices.next")} foot={t("prices.honest")}>
          <Row tile={<Tile icon="prices" color="green" />} title={f28 ? t("prices.likely", { lo: inr(f28.lo), hi: inr(f28.hi) }) : t("verdict.abstain_body")}
            sub={fan.map(x => `${x.h}d ${inr(x.mid)}`).join(" · ")} />
          {s.server?<Row tile={<Tile icon="building" color="indigo" />} title={p.msp.has_msp ? t("answer.msp") : t("answer.no_msp")} value={p.msp.has_msp ? inr(p.msp.price) : undefined} />:null}
        </Section>
        {idx.length ? (
          <>
            <Txt v="footnote" color={c.label2} style={{ marginLeft: 16, marginBottom: 7 }}>{t("prices.season")}</Txt>
            <Card style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-end", height: 110, gap: 4 }}>
                {idx.map(([k, v]) => (
                  <View key={k} style={{ flex: 1, alignItems: "center", gap: 6 }}>
                    <View style={{ width: "100%", height: 14 + ((v - mn) / (mx - mn || 1)) * 74, borderRadius: 4, backgroundColor: v === mx ? cropTheme(crop).color : v === mn ? c.label3 : c.fill }} />
                    <Txt v="caption" color={c.label2} style={{ fontSize: 9.5 }}>{mlab(k)?.slice(0, 3)}</Txt>
                  </View>
                ))}
              </View>
            </Card>
            <Section>
              <Row title={t("prices.best_month")} value={mlab(se.best)} />
              <Row title={t("prices.weak_month")} value={mlab(se.worst)} />
              <Row title={t("prices.swing")} value={`${se.swing_pct}%`} />
            </Section>
          </>
        ) : null}
        {p.tide ? (
          <Section title={t("prices.arrivals")}>
            <Row tile={<Tile icon="truck" color="orange" />} title={t("prices.surge_note", { crop: f.crop(crop), pct: `${(p.tide.surge_days_prem_pct - p.tide.normal_days_prem_pct).toFixed(1)}%` })} />
          </Section>) : null}
      </>
    );
  }
  return (
    <Screen title={t("prices.title")} sub={<View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Icon name="pin" size={14} color={c.label2} /><Txt v="subhead" color={c.label2}>{f.district(home)}</Txt></View>}>
      <Chips items={(meta?.crops ?? []).map((x: any) => [x.name, f.crop(x.name)])} value={crop} onChange={k => set({ crop: k })}
        colors={Object.fromEntries(Object.entries((TOKENS as any).crop).map(([k, v]: any) => [k, v.color]))} />
      {body}
    </Screen>
  );
}

function Chart({ hist, fan, msp, days, W, color, tint }: { hist: { date: string; price: number }[]; fan: { h: number; lo: number; mid: number; hi: number }[]; msp: number | null; days: number; W: number; color: string; tint: string }) {
  const { c } = useApp();
  const f = useFmt();
  const H = 220, padR = 44, padT = 10, padB = 22, day = 864e5;
  const end = new Date(hist[hist.length - 1].date).getTime();
  const pts = hist.map(h => ({ t: new Date(h.date).getTime(), y: h.price })).filter(p => p.t >= end - days * day);
  if (pts.length < 2) return null;
  const sm = pts.map((p, i) => ({ t: p.t, y: median(pts.slice(Math.max(0, i - 3), i + 4).map(q => q.y)) as number }));
  const proj = fan.map(x => ({ ...x, t: end + x.h * day }));
  const t0 = sm[0].t, t1 = proj.length ? proj[proj.length - 1].t : end;
  const ys = [...sm.map(p => p.y), ...proj.flatMap(p => [p.lo, p.hi]), ...(msp ? [msp] : [])];
  let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * 0.12 || 20; y0 -= pad; y1 += pad;
  const X = (t: number) => ((t - t0) / (t1 - t0 || 1)) * (W - padR), Y = (v: number) => padT + (1 - (v - y0) / (y1 - y0)) * (H - padT - padB);
  const line = sm.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)} ${Y(p.y).toFixed(1)}`).join("");
  const last = sm[sm.length - 1];
  const band = proj.length ? `M${X(last.t)} ${Y(last.y)}` + proj.map(p => `L${X(p.t)} ${Y(p.hi)}`).join("") + [...proj].reverse().map(p => `L${X(p.t)} ${Y(p.lo)}`).join("") + "Z" : "";
  const projLine = proj.length ? `M${X(last.t)} ${Y(last.y)}` + proj.map(p => `L${X(p.t)} ${Y(p.mid)}`).join("") : "";
  const ticks = [0, 0.5, 1].map(k => y0 + pad + k * (y1 - y0 - 2 * pad));
  const iso = (tt: number) => new Date(tt).toISOString().slice(0, 10);
  return (
    <Svg width={W} height={H}>
      <Defs><LinearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0.22} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs>
      {ticks.map((v, i) => <React.Fragment key={i}><Line x1={0} x2={W - padR} y1={Y(v)} y2={Y(v)} stroke={c.separator} strokeWidth={0.5} />
        <SvgText x={W - padR + 6} y={Y(v) + 4} fill={c.label2} fontSize={10.5}>{Math.round(v)}</SvgText></React.Fragment>)}
      {msp ? <><Line x1={0} x2={W - padR} y1={Y(msp)} y2={Y(msp)} stroke={c.label2} strokeWidth={1} strokeDasharray="2 3" /><SvgText x={W - padR + 6} y={Y(msp) + 4} fill={c.label2} fontSize={10.5}>MSP</SvgText></> : null}
      <Path d={`${line}L${X(last.t)} ${H - padB}L${X(sm[0].t)} ${H - padB}Z`} fill="url(#ag)" />
      {band ? <Path d={band} fill={tint} /> : null}
      <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {projLine ? <Path d={projLine} stroke={color} strokeWidth={2} fill="none" strokeDasharray="3 4" opacity={0.8} /> : null}
      <Circle cx={X(last.t)} cy={Y(last.y)} r={5} fill={color} stroke={c.surface} strokeWidth={2.5} />
      {[t0, (t0 + end) / 2, end].map((tt, i) => <SvgText key={i} x={X(tt)} y={H - 6} fill={c.label2} fontSize={10.5} textAnchor={i === 0 ? "start" : "middle"}>{f.date(iso(tt))}</SvgText>)}
    </Svg>
  );
}
