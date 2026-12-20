/* "Life" components: everything animates on the UI thread (Reanimated), never the JS thread. */
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleProp, TextInput, TextStyle, View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { useApp } from "./core";

const AText = Animated.createAnimatedComponent(TextInput);
const APath = Animated.createAnimatedComponent(Path);

/** Rupee amount that counts up on the UI thread (no JS re-renders per frame). */
export function CountUpInr({ value, style, ms = 900 }: { value: number; style: StyleProp<TextStyle>; ms?: number }) {
  const { s } = useApp();
  const v = useSharedValue(s.motion ? value : 0);
  useEffect(() => { v.value = s.motion ? value : withTiming(value, { duration: ms, easing: Easing.out(Easing.cubic) }); }, [value, ms, s.motion, v]);
  const props = useAnimatedProps(() => {
    const n = Math.round(v.value);
    let str = String(Math.abs(n));
    if (str.length > 3) {
      const tail = str.slice(-3);
      let head = str.slice(0, -3);
      let out = "";
      while (head.length > 2) { out = "," + head.slice(-2) + out; head = head.slice(0, -2); }
      str = head + out + "," + tail;
    }
    const text = (n < 0 ? "−₹" : "₹") + str;
    return { text, defaultValue: text } as any;
  });
  return <AText editable={false} underlineColorAndroid="transparent" animatedProps={props} style={[{ padding: 0, margin: 0 }, style]} />;
}

/** Sparkline that draws itself in (stroke-dashoffset animated on the UI thread). */
export function Sparkline({ values, width, height, color }: { values: number[]; width: number; height: number; color: string }) {
  const { s } = useApp();
  const pts = values.length > 2 ? values : [];
  const lo = Math.min(...pts), hi = Math.max(...pts);
  const P = pts.map((y, i) => [(i / (pts.length - 1)) * width, height - 5 - ((y - lo) / (hi - lo || 1)) * (height - 10)]);
  const d = P.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
  let len = 0;
  for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const off = useSharedValue(s.motion ? 0 : len);
  useEffect(() => { if (!s.motion) { off.value = len; off.value = withDelay(250, withTiming(0, { duration: 1100, easing: Easing.out(Easing.cubic) })); } }, [d, len, off, s.motion]);
  const ap = useAnimatedProps(() => ({ strokeDashoffset: off.value }));
  if (!pts.length) return null;
  const last = P[P.length - 1];
  return (
    <Svg width={width} height={height}>
      <Path d={`${d}L${width} ${height}L0 ${height}Z`} fill={color} opacity={0.14} />
      <APath d={d} stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[len, len]} animatedProps={ap} />
      <Circle cx={last[0]} cy={last[1]} r={3.5} fill={color} />
    </Svg>
  );
}

/** Time-of-day sky behind a screen's header (static gradient — free to render). */
export function Sky({ colors, height = 380 }: { colors: [string, string]; height?: number }) {
  const { c } = useApp();
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height }}>
      <LinearGradient colors={[colors[0], colors[1], c.bg]} locations={[0, 0.45, 1]} style={{ flex: 1 }} />
    </View>
  );
}
