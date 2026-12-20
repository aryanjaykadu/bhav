import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { View } from "react-native";
import { inr, mkt, useApp } from "../core";
import { Badge, Btn, Card, Icon, Loading, Row, Screen, Section, Tile, TILE, Txt } from "../kit";

export default function Slip() {
  const { t, c, s, api } = useApp();
  const [a, setA] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const run = async (fn: () => Promise<any>) => {
    setBusy(true); setMsg(null); setA(null);
    try {
      const r = await fn(); setA(r);
      Haptics.notificationAsync(r.verdict === "fair" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    } catch (e: any) { setMsg(/Claude|ANTHROPIC/.test(String(e?.message)) ? t("slip.needs_key") : t("slip.illegible")); }
    finally { setBusy(false); }
  };
  const pick = async (camera: boolean) => {
    if(!s.server){setMsg(s.lang==="hi"?"फोटो के लिए सेटिंग में सर्वर जोड़ें।":"Connect a server in Settings to read photos.");return;}
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], base64: true, quality: 0.6 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets[0]?.base64) return;
    run(() => api("/api/parchi", { image_b64: res.assets[0].base64, media_type: "image/jpeg" }));
  };

  const st: Record<string, [string, keyof typeof TILE, string]> = {
    unfair: ["warning", "red", "slip.unfair"], review: ["info", "orange", "slip.review"], fair: ["check", "green", "slip.fair"], illegible: ["info", "gray", "slip.illegible"],
  };
  const sl = a?.slip;
  const status = a ? st[a.verdict] ?? st.review : null;
  return (
    <Screen title={t("slip.title")}>
      <Card style={{ alignItems: "center", paddingVertical: 28, marginBottom: 28 }}>
        <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: TILE.orange, alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
          <Icon name="slip" size={30} color="#fff" sw={1.9} />
        </View>
        <Txt v="callout" color={c.label2} style={{ textAlign: "center", marginBottom: 20 }}>{t("slip.body")}</Txt>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Btn icon="camera" title={t("slip.scan")} onPress={() => pick(true)} />
          <Btn icon="photo" kind="tinted" title={t("slip.pick")} onPress={() => pick(false)} />
        </View>
        <View style={{ marginTop: 12 }}><Btn kind="plain" title={t("slip.sample")} onPress={() => run(() => api("/api/parchi/sample"))} /></View>
      </Card>
      {busy ? <><Txt v="subhead" color={c.label2} style={{ marginBottom: 10, textAlign: "center" }}>{t("slip.reading")}</Txt><Loading h={200} /></> : null}
      {msg ? <Card><Txt color={c.label2}>{msg}</Txt></Card> : null}
      {a && sl && status ? (
        <>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 28 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: TILE[status[1]], alignItems: "center", justifyContent: "center" }}>
              <Icon name={status[0]} size={24} color="#fff" sw={2} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="title3" style={{ alignSelf: "stretch" }}>{t(status[2])}</Txt>{a.sample ? <View style={{ alignSelf: "flex-start", marginTop: 2 }}><Badge tone="gray" label={t("slip.sample_tag")} /></View> : null}
              {a.estimated_shortfall_rs > 0 ? <Txt v="subhead" color={c.negative}>{t("slip.shortfall", { amount: inr(a.estimated_shortfall_rs) })}</Txt> : null}
            </View>
          </Card>
          <Section title={t("slip.findings")} foot={a.official ? t("slip.official", { price: inr(a.official.price), market: mkt(a.official.market) }) : undefined}>
            {(a.flags ?? []).length ? a.flags.map((fl: any, i: number) => (
              <Row key={i} tile={<Tile icon={fl.level === "high" ? "warning" : "info"} color={fl.level === "high" ? "red" : "orange"} />} title={s.lang === "hi" ? fl.hi : fl.en} />
            )) : <Row tile={<Tile icon="check" color="green" />} title={t("slip.all_good")} />}
          </Section>
          <Section title={t("slip.on_slip")}>
            <Row title={t("slip.mandi")} value={mkt(sl.mandi_name)} />
            <Row title={t("slip.bags")} value={String(sl.bags ?? "—")} />
            <Row title={t("slip.weight")} value={sl.weight_quintal != null ? `${sl.weight_quintal} ${t("common.q")}` : "—"} />
            <Row title={t("slip.rate")} value={sl.rate_rs_per_quintal != null ? inr(sl.rate_rs_per_quintal) + t("common.per_q") : "—"} />
            <Row title={t("slip.gross")} value={inr(sl.gross_amount)} />
            {(sl.deductions ?? []).map((d: any, i: number) => <Row key={i} title={d.label} value={"− " + inr(d.amount)} />)}
            <Row titleNode={<Txt weight={600}>{t("slip.net")}</Txt>} value={inr(sl.net_paid)} valueBold />
          </Section>
        </>
      ) : null}
    </Screen>
  );
}
