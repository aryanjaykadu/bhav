import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { cropTheme, inr, mkt, useApp, useFmt } from "../core";
import { TOKENS } from "../design/tokens";
import { Badge, Card, Chips, Icon, Loading, Offline, Row, Screen, Section, Stepper, Tile, Txt } from "../kit";
import { DistrictSheet } from "../sheets";

export default function Markets({ onOpenMarket }: { onOpenMarket: (row: any, cmp: any) => void }) {
  const { s, set, t, c, api, meta } = useApp();
  const f = useFmt();
  const [cmp, setCmp] = useState<any>(null);
  const [err, setErr] = useState(false);
  const [pick, setPick] = useState(false);
  const crop = s.crop ?? "Potato", home = s.district ?? "Kannuj";
  const load = React.useCallback(() => {
    setErr(false); setCmp(null);
    api("/api/compare", { commodity: crop, qty: s.qty, home, costs: { commission_pct: s.commission, mandi_fee_pct: s.fee, labour_per_qtl: s.labour } }).then(setCmp).catch(() => setErr(true));
  }, [crop, home, s.qty, s.commission, s.fee, s.labour, api]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);
  const step = (d: number) => set({ qty: Math.max(1, s.qty + d * (s.qty >= 50 ? 10 : 5)) });
  const fresh = cmp?.rows?.filter((x: any) => !x.stale) ?? [];
  const ct = cropTheme(crop);

  return (
    <Screen title={t("markets.title")} sub={<View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Icon name="pin" size={14} color={c.label2} /><Txt v="subhead" color={c.label2}>{f.district(home)}</Txt></View>}>
      {!s.server&&<Txt v="footnote" style={{marginBottom:10}}>{s.lang==="hi"?"सेव किए भाव":"Saved prices"} · {meta?.data_end}</Txt>}
      <Chips items={(meta?.crops ?? []).map((x: any) => [x.name, f.crop(x.name)])} value={crop} onChange={k => set({ crop: k })}
        colors={Object.fromEntries(Object.entries((TOKENS as any).crop).map(([k, v]: any) => [k, v.color]))} />
      <Section>
        <Row tile={<Tile icon="scale" color="orange" />} title={t("markets.quantity")} right={<Stepper label={f.qty(s.qty)} onDec={() => step(-1)} onInc={() => step(1)} />} />
        <Row tile={<Tile icon="pin" color="blue" />} title={t("settings.district")} value={f.district(home)} onPress={() => setPick(true)} />
      </Section>
      {err ? <Offline onRetry={load} /> : !cmp ? <Loading h={320} /> : (
        <>
          {cmp.quote_trap ? (
            <Card style={{ flexDirection: "row", gap: 12, marginBottom: 24 }}>
              <Icon name="info" size={22} color={c.warning} /><Txt v="subhead" style={{ flex: 1 }}>{t("markets.quote_trap", { market: mkt(cmp.highest_quote.market) })}</Txt>
            </Card>) : null}
          <Section title={t("markets.within", { count: cmp.count_fresh, km: 160 })} foot={`${t("markets.in_hand")} · ${t("markets.updated", { date: f.date(cmp.data_end) })}`}>
            {fresh.map((x: any, i: number) => (
              <Row key={x.market}
                lead={i === 0 ? <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: ct.color, alignItems: "center", justifyContent: "center" }}><Txt v="footnote" weight={700} color="#fff">1</Txt></View>
                  : <Txt v="subhead" weight={600} color={c.label3} style={{ width: 24, textAlign: "center" }}>{i + 1}</Txt>}
                titleNode={<View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Txt lines={1}>{mkt(x.market)}</Txt>{i === 0 ? <Badge label={t("markets.best")} /> : null}{x.surge ? <Badge tone="warn" label={`${x.arrival_x}×`} /> : null}</View>
                  <Txt v="subhead" color={c.label2}>{f.district(x.district)} · {x.km} km</Txt>
                  <View style={{ height: 4, borderRadius: 2, backgroundColor: c.fill2, marginTop: 6, overflow: "hidden" }}>
                    <View style={{ width: `${Math.max(4, (x.net / fresh[0].net) * 100)}%`, height: 4, borderRadius: 2, backgroundColor: ct.color }} />
                  </View></View>}
                value={inr(x.net)} valueBold valueSub={`${inr(x.price)}${t("common.per_q")}`}
                onPress={() => onOpenMarket(x, cmp)} />
            ))}
          </Section>
        </>
      )}
      <DistrictSheet visible={pick} onClose={() => setPick(false)} onPick={k => set({ district: k })} />
    </Screen>
  );
}
