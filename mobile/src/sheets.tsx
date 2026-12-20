/* Shared sheets: district/crop/answer-language pickers, the answer, and a market's breakdown. */
import * as Speech from "expo-speech";
import React, { useEffect, useMemo, useState } from "react";
import { TextInput, View } from "react-native";
import { inr, mkt, useApp, useFmt } from "./core";
import { Badge, Btn, Icon, Loading, Offline, Row, Section, Sheet, Stepper, Tile, Txt } from "./kit";

export function DistrictSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (k: string) => void }) {
  const { meta, s, t, c } = useApp();
  const [q, setQ] = useState("");
  const close = () => { setQ(""); onClose(); };
  const list = useMemo(() => [...(meta?.districts ?? [])].sort((a: any, b: any) => (s.lang === "hi" ? a.hi.localeCompare(b.hi) : a.name.localeCompare(b.name)))
    .filter((d: any) => !q || (d.name + d.hi).toLowerCase().includes(q.toLowerCase())), [meta, s.lang, q]);
  return (
    <Sheet visible={visible} title={t("settings.district")} onClose={close}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 44, borderRadius: 12, backgroundColor: c.fill, paddingHorizontal: 12, marginBottom: 16 }}>
        <Icon name="pin" size={18} color={c.label2} />
        <TextInput value={q} onChangeText={setQ} placeholder={t("common.search")} placeholderTextColor={c.label2} style={{ flex: 1, color: c.label, fontSize: 17 }} />
      </View>
      <Section>
        {list.map((d: any) => (
          <Row key={d.key} title={s.lang === "hi" ? d.hi : d.name} sub={s.lang === "hi" ? d.name : d.hi} chevron={false}
            right={d.key === s.district ? <Icon name="checkSmall" size={20} color={c.accent} sw={2.2} /> : undefined} onPress={() => { onPick(d.key); close(); }} />
        ))}
      </Section>
    </Sheet>
  );
}

export function CropSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (k: string) => void }) {
  const { meta, s, t, c } = useApp();
  return (
    <Sheet visible={visible} title={t("settings.crop")} onClose={onClose}>
      <Section>
        {(meta?.crops ?? []).map((x: any) => (
          <Row key={x.name} title={s.lang === "hi" ? x.hi : x.name} sub={s.lang === "hi" ? x.name : x.hi} chevron={false}
            right={x.name === s.crop ? <Icon name="checkSmall" size={20} color={c.accent} sw={2.2} /> : undefined} onPress={() => { onPick(x.name); onClose(); }} />
        ))}
      </Section>
    </Sheet>
  );
}

const VERDICT_KEYS = ["sell", "hold", "split", "abstain"];

export function AnswerSheet({ question, onClose, onOpenMarket }: { question: string | null; onClose: () => void; onOpenMarket: (row: any, cmp: any) => void }) {
  const { api, s, t, c, set } = useApp();
  const f = useFmt();
  const [r, setR] = useState<any>(null);
  const [err, setErr] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const lang = s.answerLang ?? s.lang;
  const say = React.useCallback((text: string) => {
    Speech.stop(); setSpeaking(true);
    Speech.speak(text.replace(/\*/g, ""), { language: lang === "en" ? "en-IN" : "hi-IN", rate: 0.95, onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false) });
  }, [lang]);
  useEffect(() => {
    if (!question) return;
    let active = true;
    api("/api/ask", { text: question, home: s.district ?? "Kannuj", lang, costs: { commission_pct: s.commission, mandi_fee_pct: s.fee, labour_per_qtl: s.labour } })
      .then((res: any) => { if (!active) return; setR(res); if (!s.district && res.parsed?.home) set({ district: res.parsed.home }); if (s.speak && res.reply) say(res.reply); })
      .catch(() => { if(active)setErr(true); });
    return () => { active=false; Speech.stop(); };
  }, [question, api, lang, s.commission, s.district, s.fee, s.labour, s.speak, say, set]);
  const cmp = r?.compare, h = r?.hold, m = r?.msp, best = cmp?.best;
  const v = VERDICT_KEYS.includes(h?.verdict) ? h.verdict : "abstain";
  return (
    <Sheet visible={!!question} title={t("tab.home")} onClose={() => { Speech.stop(); onClose(); }}>
      {err ? <Offline /> : !r ? (<><Txt v="title3" color={c.label2} style={{ marginBottom: 16 }}>{t("answer.thinking")}</Txt><Loading h={60} /><Loading h={180} /></>) : (
        <>
          <Txt style={{ fontSize: 19, lineHeight: 29, marginBottom: 16 }}>
            {String(r.reply).split(/\*(.+?)\*/g).map((p: string, i: number) => <Txt key={i} weight={i % 2 ? 700 : 400} style={{ fontSize: 19, lineHeight: 29 }}>{p}</Txt>)}
          </Txt>
          <View style={{ marginBottom: 24 }}>
            <Btn small kind="tinted" icon={speaking ? "stop" : "speaker"} title={speaking ? t("answer.stop") : t("answer.listen")}
              onPress={() => (speaking ? (Speech.stop(), setSpeaking(false)) : say(r.reply))} />
          </View>
          {cmp ? (
            <>
              <Section title={t("answer.nearby")} foot={`${t("markets.in_hand")} · ${t("markets.updated", { date: f.date(cmp.data_end) })}`}>
                {cmp.rows.filter((x: any) => !x.stale).slice(0, 4).map((x: any, i: number) => (
                  <Row key={x.market} lead={<Txt v="subhead" weight={600} color={c.label3} style={{ width: 18 }}>{i + 1}</Txt>}
                    titleNode={<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Txt lines={1}>{mkt(x.market)}</Txt>{i === 0 ? <Badge label={t("markets.best")} /> : null}</View>}
                    sub={`${f.district(x.district)} · ${x.km} km`} value={inr(x.net)} valueBold valueSub={`${inr(x.price)}${t("common.per_q")}`}
                    onPress={() => { onClose(); setTimeout(() => onOpenMarket(x, cmp), 350); }} />
                ))}
              </Section>
              <Section title={t("answer.sell_or_hold")}>
                <Row tile={<Tile icon="clock" color="orange" />} title={t("verdict." + v)}
                  sub={h?.best ? t("verdict.range", { lo: inr(h.best.low), hi: inr(h.best.high), days: h.best.days }) : t(`verdict.${v}_body`)} />
              </Section>
              <Section title={t("answer.msp")}>
                <Row tile={<Tile icon="building" color="indigo" />} title={m.has_msp ? `${inr(m.price)}${t("common.per_q")}` : t("answer.no_msp")}
                  sub={m.has_msp ? (best && best.price < m.price ? t("answer.below_msp", { gap: inr(m.price - best.price) }) : m.season) : undefined} />
              </Section>
            </>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

export function MarketSheet({ row, cmp, onClose }: { row: any; cmp: any; onClose: () => void }) {
  const { api, s, t, c } = useApp();
  const f = useFmt();
  const [nb, setNb] = useState<number[]>([10, 8]);
  const [saath, setSaath] = useState<any>(null);
  useEffect(() => {
    if (!row) return;
    api("/api/saath", { commodity: cmp.commodity, market_district: row.district, home: cmp.home, my_qty: cmp.qty, neighbours: nb }).then(setSaath).catch(() => setSaath(null));
  }, [row, nb, api, cmp.commodity, cmp.home, cmp.qty]);
  if (!row) return null;
  return (
    <Sheet visible={!!row} title={mkt(row.market)} onClose={onClose}>
      <View style={{ alignItems: "center", marginVertical: 10, marginBottom: 24 }}>
        <Txt v="subhead" color={c.label2} style={{ alignSelf: "stretch", textAlign: "center" }}>{t("markets.in_hand")}</Txt>
        <Txt v="display" style={{ alignSelf: "stretch", textAlign: "center" }}>{inr(row.net)}</Txt>
        <Txt v="subhead" color={c.label2} style={{ alignSelf: "stretch", textAlign: "center" }}>{f.district(row.district)} · {row.km} km</Txt>
      </View>
      {row.surge ? (
        <Section><Row tile={<Tile icon="warning" color="red" />} title={t("markets.surge", { x: row.arrival_x })} /></Section>
      ) : null}
      <Section title={t("markets.breakdown")} foot={`${t("markets.reported")} ${f.date(row.price_date)}`}>
        <Row title={t("markets.gross")} sub={`${cmp.qty} ${t("common.q")} × ${inr(row.price)}`} value={inr(row.gross)} />
        <Row title={t("markets.freight")} sub={`${row.vehicle.trips}× ${s.lang === "hi" ? row.vehicle.hi : row.vehicle.label}`} value={"− " + inr(row.transport)} />
        <Row title={t("markets.commission")} value={"− " + inr(row.commission)} />
        <Row title={t("markets.fee")} value={"− " + inr(row.mandi_fee)} />
        <Row title={t("markets.labour")} value={"− " + inr(row.labour)} />
        <Row titleNode={<Txt weight={600}>{t("markets.net")}</Txt>} value={inr(row.net)} valueBold />
      </Section>
      <Section title={t("markets.share")} foot={t("markets.share_body")}>
        {nb.map((q, i) => (
          <Row key={i} tile={<Tile icon="people" color="teal" />} title={`${t("markets.neighbours")} ${i + 1}`}
            right={<Stepper label={f.qty(q)} onDec={() => setNb(p => p.map((v, j) => (j === i ? Math.max(1, v - 2) : v)))} onInc={() => setNb(p => p.map((v, j) => (j === i ? v + 2 : v)))} />} />
        ))}
        <Row tile={<Tile icon="plus" color="gray" />} titleNode={<Txt color={c.accent}>{t("markets.add_neighbour")}</Txt>} onPress={() => setNb(p => [...p, 10])} chevron={false} />
        <Row title={t("markets.you_save")} value={saath ? inr(saath.my_saving) : "…"} valueBold valueSub={saath ? t("markets.group_saves", { amount: inr(saath.village_saving) }) : undefined} />
      </Section>
    </Sheet>
  );
}
