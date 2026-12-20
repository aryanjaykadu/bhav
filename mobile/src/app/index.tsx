import Animated,{FadeInDown,LinearTransition} from "react-native-reanimated";
import { BlurTargetView } from "expo-blur";
import { StatusBar } from "expo-status-bar";
import React, { ComponentRef, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../core";
import { Glass, Icon, Txt } from "../kit";
import Home from "../screens/Home";
import Markets from "../screens/Markets";
import Prices from "../screens/Prices";
import Settings from "../screens/Settings";
import Slip from "../screens/Slip";
import { AnswerSheet, MarketSheet } from "../sheets";
import * as Haptics from "expo-haptics";

const TABS = [["home", "home"], ["markets", "markets"], ["prices", "prices"], ["slip", "slip"], ["settings", "settings"]] as const;
type Tab = (typeof TABS)[number][0];

export default function Shell() {
  const { c, t, dark, ready,s } = useApp();
  const insets = useSafeAreaInsets();
  const target = useRef<ComponentRef<typeof View>>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [question, setQuestion] = useState<string | null>(null);
  const [market, setMarket] = useState<{ row: any; cmp: any } | null>(null);
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  const openMarket = (row: any, cmp: any) => setMarket({ row, cmp });
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? "light" : "dark"} />
      <BlurTargetView ref={target} style={{ flex: 1, backgroundColor: c.bg }}>
        <Animated.View key={tab} style={{flex:1}} entering={s.motion?undefined:FadeInDown.duration(220)}>
        {tab === "home" && <Home onAsk={setQuestion} onGo={k => setTab(k as Tab)} />}
        {tab === "markets" && <Markets onOpenMarket={openMarket} />}
        {tab === "prices" && <Prices />}
        {tab === "slip" && <Slip />}
        {tab === "settings" && <Settings />}
        </Animated.View>
      </BlurTargetView>

      {/* status-bar material, like a scrolled iOS navigation bar */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top }}>
        <Glass target={target} radius={0} style={{ flex: 1, borderWidth: 0 }}><View /></Glass>
      </View>

      <View style={{ position: "absolute", left: 12, right: 12, bottom: insets.bottom + 10 }}>
        <Glass target={target} radius={32} style={{ shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
          <View style={{ flexDirection: "row", height: 64, padding: 5 }}>
            <Animated.View pointerEvents="none" layout={s.motion?undefined:LinearTransition.duration(220)}
              style={{position:"absolute",top:5,bottom:5,left:`${TABS.findIndex(([key])=>key===tab)*20}%`,width:"20%",backgroundColor:c.accentTint,borderRadius:28}}/>
            {TABS.map(([k, ic]) => {
              const on = tab === k;
              return (
                <Pressable key={k} style={{ flex: 1, borderRadius: 26, alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: "transparent" }}
                  onPress={() => { if (!on) Haptics.selectionAsync(); setTab(k); }}>
                  <Icon name={ic} size={24} color={on ? c.accent : c.label2} />
                  <Txt v="caption" weight={500} color={on ? c.accent : c.label2} style={{ fontSize: 10.5, lineHeight: 13 }}>{t("tab." + k)}</Txt>
                </Pressable>
              );
            })}
          </View>
        </Glass>
      </View>

      <AnswerSheet key={question} question={question} onClose={() => setQuestion(null)} onOpenMarket={openMarket} />
      {market ? <MarketSheet row={market.row} cmp={market.cmp} onClose={() => setMarket(null)} /> : null}
    </View>
  );
}

