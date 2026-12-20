/* Bhav UI kit for Android/iOS — mirrors static/js/ui.js and the Design System page. */
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import React, { Children, ComponentRef, isValidElement, ReactNode, RefObject, useEffect, useState } from "react";
import {
  ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Switch, Text, TextInput, TextStyle, View, ViewStyle,
} from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { useApp } from "./core";
import { ICONS } from "./design/icons";
import { TOKENS } from "./design/tokens";

export const TILE = { blue: "#0A84FF", green: "#34C759", orange: "#FF9500", gray: "#8E8E93", indigo: "#5856D6", purple: "#AF52DE", pink: "#FF2D55", teal: "#30B0C7", red: "#FF3B30" };
const FONT: Record<number, string> = { 400: "Inter_400Regular", 500: "Inter_500Medium", 600: "Inter_600SemiBold", 700: "Inter_700Bold", 800: "Inter_800ExtraBold" };
type Variant = keyof typeof TOKENS.type;

/* ---------------- text & icons ---------------- */
const DEVA = /[ऀ-ॿ]/;
function hasDeva(n: ReactNode): boolean {
  if (typeof n === "string") return DEVA.test(n);
  if (Array.isArray(n)) return n.some(hasDeva);
  return false;
}
export function Txt({ v = "body", color, style, children, lines, weight }: {
  v?: Variant; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; weight?: 400 | 500 | 600 | 700 | 800;
}) {
  const { c, scale, s } = useApp();
  const [size, lh, w] = TOKENS.type[v] as unknown as [number, number, number];
  const fw = weight ?? w;
  // Inter has no Devanagari: Hindi text uses the system font (Noto Devanagari) so Android measures it correctly.
  const sys = s.lang === "hi" || hasDeva(children);
  return (
    <Text numberOfLines={lines} style={[{
      // Noto Sans Devanagari ships Regular + Bold only: snap to those so Android measures and draws with the same face.
      fontFamily: sys ? undefined : FONT[fw] ?? FONT[400], fontWeight: sys ? (fw >= 600 ? "bold" : "normal") : undefined,
      fontSize: size * scale, lineHeight: lh * scale * (sys ? 1.18 : 1.06), color: color ?? c.label,
      letterSpacing: size >= 28 ? -0.6 : size >= 20 ? -0.3 : -0.1,
    }, style]}>{children}</Text>
  );
}
export function Icon({ name, size = 22, color, sw = 1.75 }: { name: string; size?: number; color?: string; sw?: number }) {
  const { c } = useApp();
  const col = color ?? c.label;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[name] ?? []).map((s, i) => s[0] === "p" ? <Path key={i} d={s[1]} /> : <Circle key={i} cx={s[1]} cy={s[2]} r={s[3]} />)}
    </Svg>
  );
}
export const Tile = ({ icon, color }: { icon: string; color: keyof typeof TILE }) => (
  <View style={{ width: 30, height: 30, borderRadius: 7, backgroundColor: TILE[color], alignItems: "center", justifyContent: "center" }}>
    <Icon name={icon} size={19} color="#fff" sw={2} />
  </View>
);

/* ---------------- press feedback ---------------- */
export function Tap({ onPress, children, style, haptic = true, disabled }: { onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; haptic?: boolean; disabled?: boolean }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable disabled={disabled || !onPress} onPress={() => { if (haptic) Haptics.selectionAsync(); onPress?.(); }}
      onPressIn={() => { s.set(withTiming(0.97, { duration: 90 })); }} onPressOut={() => { s.set(withSpring(1, { damping: 18, stiffness: 300 })); }}>
      <Animated.View style={[style, a]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ---------------- screen with large title ---------------- */
export function Screen({ title, sub, children, onRefresh }: { title: string; sub?: ReactNode; children: ReactNode; onRefresh?: () => void }) {
  const { c } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120, paddingHorizontal: 16 }}
      keyboardShouldPersistTaps="handled">
      <Txt v="largeTitle">{title}</Txt>
      {sub ? <View style={{ marginTop: 4, marginBottom: 20 }}>{typeof sub === "string" ? <Txt v="subhead" color={c.label2}>{sub}</Txt> : sub}</View> : <View style={{ height: 18 }} />}
      <Animated.View entering={FadeIn.duration(220)}>{children}</Animated.View>
    </ScrollView>
  );
}

/* ---------------- grouped lists ---------------- */
export function Section({ title, foot, children, style }: { title?: string; foot?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useApp();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[{ marginBottom: 28 }, style]}>
      {title ? <Txt v="footnote" color={c.label2} style={{ marginLeft: 16, marginBottom: 7 }}>{title}</Txt> : null}
      <View style={{ backgroundColor: c.surface, borderRadius: 12, overflow: "hidden" }}>
        {items.map((ch, i) => (
          <View key={i}>
            {i > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.separator, marginLeft: (ch.props as any).tile ? 58 : 16 }} />}
            {ch}
          </View>
        ))}
      </View>
      {foot ? <Txt v="footnote" color={c.label2} style={{ marginHorizontal: 16, marginTop: 7 }}>{foot}</Txt> : null}
    </View>
  );
}
export function Row({ tile, lead, title, sub, value, valueSub, valueBold, right, onPress, chevron, titleNode }: {
  tile?: ReactNode; lead?: ReactNode; title?: string; titleNode?: ReactNode; sub?: string; value?: string; valueSub?: string; valueBold?: boolean;
  right?: ReactNode; onPress?: () => void; chevron?: boolean;
}) {
  const { c } = useApp();
  const stacked = isValidElement(right) && right.type === Seg;
  const showChev = chevron ?? !!onPress;
  const body = (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: stacked ? "wrap" : "nowrap", gap: 14, minHeight: 48, paddingVertical: 10, paddingHorizontal: 16 }}>
      {tile}{lead}
      <View style={{ flex: 1, minWidth: 0 }}>
        {titleNode ?? <Txt lines={2}>{title}</Txt>}
        {sub ? <Txt v="subhead" color={c.label2} lines={2}>{sub}</Txt> : null}
      </View>
      {stacked ? <View style={{width:"100%"}}>{right}</View> : right ?? (value != null ? (
        <View style={{ alignItems: "flex-end" }}>
          <Txt color={valueBold ? c.label : c.label2} weight={valueBold ? 600 : 400}>{value}</Txt>
          {valueSub ? <Txt v="footnote" color={c.label2}>{valueSub}</Txt> : null}
        </View>) : null)}
      {showChev && <Icon name="chevronRight" size={18} color={c.label3} sw={2} />}
    </View>
  );
  return onPress ? <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} android_ripple={{ color: c.fill }}>{body}</Pressable> : body;
}

/* ---------------- controls ---------------- */
export function Seg<T extends string>({ options, value, onChange, full }: { options: [T, string][]; value: T; onChange: (v: T) => void; full?: boolean }) {
  const { c, dark, s } = useApp();
  const start=React.useRef({x:0,y:0});
  const [lay, setLay] = useState<Record<string, { x: number; w: number }>>({});
  const x = useSharedValue(0), w = useSharedValue(0);
  useEffect(() => { const l = lay[value]; if (l) { x.value = withTiming(l.x, { duration: s.motion?0:240 }); w.value = withTiming(l.w, { duration: s.motion?0:240 }); } }, [value, lay, w, x, s.motion]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: w.value }));
  return (
    <View
      onTouchStart={e=>{start.current={x:e.nativeEvent.pageX,y:e.nativeEvent.pageY};}}
      onMoveShouldSetResponderCapture={e=>{
        const dx=Math.abs(e.nativeEvent.pageX-start.current.x);
        return dx>10 && dx>1.5*Math.abs(e.nativeEvent.pageY-start.current.y);
      }}
      onResponderRelease={e=>{
        const dx=e.nativeEvent.pageX-start.current.x;
        if(Math.abs(dx)<10)return;
        const i=options.findIndex(([k])=>k===value);
        const steps=Math.max(1,Math.round(Math.abs(dx)/(lay[value]?.w||70)));
        const next=options[Math.max(0,Math.min(options.length-1,i+Math.sign(dx)*steps))][0];
        if(next!==value){Haptics.selectionAsync();onChange(next);}
      }}
      style={{ flexDirection: "row", backgroundColor: c.fill, borderRadius: 9, padding: 2, alignSelf: full ? "stretch" : "flex-start" }}>
      <Animated.View style={[{ position: "absolute", top: 2, bottom: 2, left: 0, borderRadius: 7, backgroundColor: dark ? "#636366" : "#fff",
        shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, thumb]} />
      {options.map(([k, label]) => (
        <Pressable accessibilityRole="button" accessibilityState={{selected:k===value}} key={k} style={{ flex: full ? 1 : undefined }} onLayout={e => { const { x: lx, width } = e.nativeEvent.layout; setLay(p => ({ ...p, [k]: { x: lx, w: width } })); }}
          onPress={() => { Haptics.selectionAsync(); onChange(k); }}>
          <Txt v="footnote" weight={k === value ? 600 : 500} style={{ paddingHorizontal: 9, paddingVertical: 10, textAlign: "center" }}>{label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}
export function Stepper({ label, onDec, onInc }: { label: string; onDec: () => void; onInc: () => void }) {
  const { c } = useApp();
  const b = (icon: string, f: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={icon==="minus"?"−":"+"} onPress={() => { Haptics.selectionAsync(); f(); }} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} size={18} sw={2} />
    </Pressable>);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: c.fill, borderRadius: 9 }}>
      {b("minus", onDec)}
      <View style={{ minWidth: 60, paddingHorizontal: 6, borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, borderColor: c.separator }}>
        <Txt v="subhead" weight={600} style={{ textAlign: "center" }}>{label}</Txt>
      </View>
      {b("plus", onInc)}
    </View>
  );
}
export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useApp();
  return <Switch value={value} onValueChange={v => { Haptics.selectionAsync(); onChange(v); }} trackColor={{ false: c.fill, true: c.positive }} thumbColor="#fff" ios_backgroundColor={c.fill} />;
}
export function Btn({ title, icon, kind = "filled", onPress, small, loading }: { title: string; icon?: string; kind?: "filled" | "tinted" | "gray" | "plain"; onPress?: () => void; small?: boolean; loading?: boolean }) {
  const { c } = useApp();
  const bg = { filled: c.accent, tinted: c.accentTint, gray: c.fill, plain: "transparent" }[kind];
  const fg = { filled: c.onAccent, tinted: c.accent, gray: c.label, plain: c.accent }[kind];
  return (
    <Tap onPress={onPress} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: small ? 44 : 50, paddingVertical: 6, paddingHorizontal: small ? 14 : 22,
      borderRadius: small ? 999 : 14, backgroundColor: bg, alignSelf: small ? "flex-start" : undefined }}>
      {loading ? <ActivityIndicator color={fg} /> : <>{icon ? <Icon name={icon} size={small ? 17 : 20} color={fg} /> : null}<Txt v={small ? "subhead" : "headline"} weight={600} color={fg} style={{ flexShrink: 1, textAlign: "center", paddingHorizontal: 2 }}>{title}</Txt></>}
    </Tap>
  );
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => {
  const { c } = useApp();
  return <View style={[{ backgroundColor: c.surface, borderRadius: 16, padding: 18 }, style]}>{children}</View>;
};
export function Badge({ label, tone = "accent" }: { label: string; tone?: "accent" | "warn" | "neg" | "gray" }) {
  const { c } = useApp();
  const [bg, fg] = { accent: [c.accentTint, c.accent], warn: [c.warningTint, c.warning], neg: [c.negativeTint, c.negative], gray: [c.fill, c.label2] }[tone];
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1, flexShrink: 0 }}><Txt v="caption" weight={600} lines={1} color={fg}>{label}</Txt></View>;
}
export function Chips({ items, value, onChange, colors }: { items: [string, string][]; value: string; onChange: (v: string) => void; colors?: Record<string, string> }) {
  const { c } = useApp();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginBottom: 16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {items.map(([k, l]) => {
        const on = k === value, col = colors?.[k];
        return (
          <Tap key={k} onPress={() => onChange(k)} style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
            backgroundColor: on ? (col ?? c.accent) : c.surface }}>
            {col ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: on ? "#fff" : col }} /> : null}
            <Txt v="subhead" weight={on ? 600 : 500} color={on ? (col?"#fff":c.onAccent) : c.label}>{l}</Txt>
          </Tap>
        );
      })}
    </ScrollView>
  );
}
export function SearchField({ value, onChange, onSubmit, placeholder, right }: { value: string; onChange: (v: string) => void; onSubmit: () => void; placeholder: string; right?: ReactNode }) {
  const { c, scale, s } = useApp();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 52, borderRadius: 16, backgroundColor: c.surface, paddingLeft: 14, paddingRight: 6 }}>
      <Icon name="leaf" size={20} color={c.label2} />
      <TextInput value={value} onChangeText={onChange} onSubmitEditing={onSubmit} returnKeyType="send" placeholder={placeholder} placeholderTextColor={c.label2}
        style={{ flex: 1, color: c.label, fontFamily: s.lang === "hi" ? undefined : FONT[400], fontSize: 17 * scale, paddingVertical: 8 }} />
      {right}
    </View>
  );
}
export function Loading({ h = 120 }: { h?: number }) {
  const { c } = useApp();
  return <View style={{ height: h, borderRadius: 12, backgroundColor: c.fill2, marginBottom: 12 }} />;
}
export function Offline({ onRetry }: { onRetry?: () => void }) {
  const { c, t } = useApp();
  return (
    <Card style={{ alignItems: "center", paddingVertical: 28, gap: 6 }}>
      <Icon name="server" size={28} color={c.label2} />
      <Txt v="headline">{t("common.offline")}</Txt>
      <Txt v="subhead" color={c.label2} style={{ textAlign: "center" }}>{t("common.offline_body")}</Txt>
      {onRetry ? <View style={{ marginTop: 10 }}><Btn small kind="tinted" title={t("common.retry")} onPress={onRetry} /></View> : null}
    </Card>
  );
}

/* ---------------- sheet ---------------- */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { c, t } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle={Platform.OS === "ios" ? "pageSheet" : undefined} onRequestClose={onClose} transparent={Platform.OS !== "ios"}>
      <View style={{ flex: 1, backgroundColor: Platform.OS === "ios" ? c.bg : "rgba(0,0,0,0.35)", justifyContent: "flex-end" }}>
        <View style={{ height: Platform.OS === "ios" ? "100%" : "93%", backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden" }}>
          <View style={{ alignItems: "center", paddingTop: 6 }}><View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: c.label3 }} /></View>
          <View style={{ height: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 88, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separator }}>
            <Txt v="headline" style={{ alignSelf: "stretch", textAlign: "center" }}>{title}</Txt>
            <Pressable onPress={onClose} hitSlop={12} style={{ position: "absolute", right: 16, minWidth: 64, alignItems: "flex-end" }}>
              <Txt v="headline" lines={1} color={c.accent}>{t("common.done")}</Txt>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* ---------------- liquid glass (navigation layer) ---------------- */
type ViewRef = ComponentRef<typeof View>;
export function Glass({ target, radius, style, children }: { target: RefObject<ViewRef | null>; radius: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { c, s, dark } = useApp();
  if (s.glass === "off") {
    return <View style={[{ borderRadius: radius, backgroundColor: c.bg2, borderWidth: StyleSheet.hairlineWidth, borderColor: c.separator, overflow: "hidden" }, style]}>{children}</View>;
  }
  return (
    <View style={[{ borderRadius: radius, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: c.glassEdge }, style]}>
      <BlurView blurTarget={target} intensity={s.glass === "full" ? 80 : 45} tint={dark ? "dark" : "light"}
        blurMethod={Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: c.glass }]} />
      {children}
    </View>
  );
}
