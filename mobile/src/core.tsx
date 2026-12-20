/* App state: settings (persisted), theme, i18n, API. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { offline } from "./offline";
import Constants from "expo-constants";
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { STRINGS } from "./design/strings";
import { TOKENS } from "./design/tokens";

export type Settings = {
  lang: "hi" | "en"; answerLang: "hi" | "en" | "bho" | "awa" | null; name: string;
  district: string | null; crop: string | null; qty: number; unit: "q" | "bori";
  commission: number; fee: number; labour: number;
  theme: "system" | "light" | "dark"; glass: "full" | "reduced" | "off"; text: "standard" | "large";
  motion: boolean; speak: boolean; server: string;
};
const DEFAULT_SERVER = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? "http://192.168.1.10:8000";
const DEFAULTS: Settings = {
  lang: "hi", answerLang: null, name: "", district: null, crop: null, qty: 50, unit: "q",
  commission: 2, fee: 1, labour: 8, theme: "system", glass: "full", text: "standard", motion: false, speak: false,
  server: DEFAULT_SERVER,
};
const KEY = "bhav.settings.v2";

export type Colors = typeof TOKENS.color.light;
type Ctx = {
  s: Settings; set: (p: Partial<Settings>) => void; ready: boolean;
  c: Colors; dark: boolean; scale: number;
  t: (k: string, v?: Record<string, string | number>) => string;
  meta: any; reloadMeta: () => void; metaError: boolean;
  api: <T = any>(path: string, body?: unknown) => Promise<T>;
};
const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppCtx)!;

export function AppProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [meta, setMeta] = useState<any>(null);
  const [metaError, setMetaError] = useState(false);
  const scheme = useColorScheme();

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => { if (v) { const saved = JSON.parse(v); if (saved.server === "http://192.172.1.143:8000") delete saved.server; setS({ ...DEFAULTS, ...saved }); } }).catch(() => {}).finally(() => setReady(true));
  }, []);
  const set = useCallback((p: Partial<Settings>) => {
    setS(prev => { const n = { ...prev, ...p }; AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => {}); return n; });
  }, []);

  const api = useCallback(async <T,>(path: string, body?: unknown): Promise<T> => {
    if (!s.server) return offline(path, body) as Promise<T>;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 40000);
    try {
      const r = await fetch(s.server.replace(/\/+$/, "") + path, body ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal,
      } : { signal: ctrl.signal });
      if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail ?? m; } catch {} throw new Error(m); }
      return (await r.json()) as T;
    } finally { clearTimeout(timer); }
  }, [s.server]);

  const reloadMeta = useCallback(() => {
    api("/api/meta").then(data=>{setMeta(data);setMetaError(false);}).catch(() => setMetaError(true));
  }, [api]);
  useEffect(() => { if (ready) reloadMeta(); }, [ready, reloadMeta]);

  const dark = s.theme === "dark" || (s.theme === "system" && scheme === "dark");
  const value = useMemo<Ctx>(() => ({
    s, set, ready, dark, c: (dark ? TOKENS.color.dark : TOKENS.color.light) as Colors, scale: s.text === "large" ? 1.12 : 1,
    t: (k, v = {}) => {
      const str = (STRINGS as any)[s.lang]?.[k] ?? (STRINGS as any).en[k] ?? k;
      return String(str).replace(/\{(\w+)\}/g, (_: string, key: string) => String(v[key] ?? ""));
    },
    meta, reloadMeta, metaError, api,
  }), [s, ready, dark, meta, metaError, api, reloadMeta, set]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

/* ---------- formatting ---------- */
export const inr = (n?: number | null) =>
  n == null || !isFinite(n) ? "—" : (n < 0 ? "−₹" : "₹") + Math.abs(Math.round(n)).toLocaleString("en-IN");
export const mkt = (m?: string) => String(m ?? "").replace(/ APMC$/i, "");
export function useFmt() {
  const { t, s, meta } = useApp();
  const months = t("months").split(",");
  const district = (k?: string | null) => {
    const d = meta?.districts?.find((x: any) => x.key === k);
    return d ? (s.lang === "hi" ? d.hi : d.name) : (k ?? "—");
  };
  const crop = (k?: string | null) => {
    const c = meta?.crops?.find((x: any) => x.name === k);
    return c ? (s.lang === "hi" ? c.hi : c.name) : (k ?? "—");
  };
  const date = (iso?: string) => { if (!iso) return "—"; const d = new Date(iso + "T00:00:00"); return `${d.getDate()} ${months[d.getMonth()]}`; };
  const qty = (q: number) => (s.unit === "bori" ? `${Math.round(q * 2)} ${t("units.bori")}` : `${q} ${t("common.q")}`);
  return { district, crop, date, qty, months };
}
export const median = (a: (number | null | undefined)[]) => {
  const b = a.filter((x): x is number => x != null).sort((x, y) => x - y);
  return b.length ? b[Math.floor(b.length / 2)] : null;
};

/* crop identity colour + time-of-day sky (from design/tokens.json) */
export function cropTheme(crop?: string | null) {
  const all = (TOKENS as any).crop;
  return all[crop ?? "Potato"] ?? all.Potato as { color: string; grad: [string, string]; ink: string; tint: string };
}
export function skyNow(dark: boolean): { colors: [string, string]; part: string } {
  const h = new Date().getHours();
  const part = h < 5 || h >= 20 ? "night" : h < 10 ? "dawn" : h < 17 ? "day" : "dusk";
  return { colors: (TOKENS as any).sky[dark ? "dark" : "light"][part], part };
}
export const ACTION = (TOKENS as any).action as Record<string, string>;
