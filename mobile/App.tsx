import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts } from "@expo-google-fonts/inter";
import { BlurTargetView } from "expo-blur";
import { StatusBar } from "expo-status-bar";
import React, { ComponentRef, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { AppProvider, useApp } from "./src/core";
import { Glass, Icon, Txt } from "./src/kit";
import Home from "./src/screens/Home";
import Markets from "./src/screens/Markets";
import Prices from "./src/screens/Prices";
import Settings from "./src/screens/Settings";
import Slip from "./src/screens/Slip";
import { AnswerSheet, MarketSheet } from "./src/sheets";
import * as Haptics from "expo-haptics";

const TABS = [["home", "home"], ["markets", "markets"], ["prices", "prices"], ["slip", "slip"], ["settings", "settings"]] as const;
type Tab = (typeof TABS)[number][0];

function Shell() {
  const { c, t, dark, ready } = useApp();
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
        {tab === "home" && <Home onAsk={setQuestion} onGo={k => setTab(k as Tab)} />}
        {tab === "markets" && <Markets onOpenMarket={openMarket} />}
        {tab === "prices" && <Prices />}
        {tab === "slip" && <Slip />}
        {tab === "settings" && <Settings />}
      </BlurTargetView>

      {/* status-bar material, like a scrolled iOS navigation bar */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top }}>
        <Glass target={target} radius={0} style={{ flex: 1, borderWidth: 0 }}><View /></Glass>
      </View>

      <View style={{ position: "absolute", left: 12, right: 12, bottom: insets.bottom + 10 }}>
        <Glass target={target} radius={32} style={{ shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
          <View style={{ flexDirection: "row", height: 64, padding: 5 }}>
            {TABS.map(([k, ic]) => {
              const on = tab === k;
              return (
                <Pressable key={k} style={{ flex: 1, borderRadius: 26, alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: on ? c.fill2 : "transparent" }}
                  onPress={() => { if (!on) Haptics.selectionAsync(); setTab(k); }}>
                  <Icon name={ic} size={24} color={on ? c.accent : c.label2} />
                  <Txt v="caption" weight={500} color={on ? c.accent : c.label2} style={{ fontSize: 10.5, lineHeight: 13 }}>{t("tab." + k)}</Txt>
                </Pressable>
              );
            })}
          </View>
        </Glass>
      </View>

      <AnswerSheet question={question} onClose={() => setQuestion(null)} onOpenMarket={openMarket} />
      {market ? <MarketSheet row={market.row} cmp={market.cmp} onClose={() => setMarket(null)} /> : null}
    </View>
  );
}

export default function App() {
  const [ok] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  return (
    <SafeAreaProvider>
      <AppProvider>{ok ? <Shell /> : <View style={{ flex: 1 }} />}</AppProvider>
    </SafeAreaProvider>
  );
}
