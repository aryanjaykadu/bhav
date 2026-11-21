/* Settings persisted per device. Everything works if storage is blocked. */
const KEY = "bhav.settings.v2";
const DEFAULTS = {
  lang: (navigator.language || "hi").startsWith("en") ? "en" : "hi",
  answerLang: null,          // null = same as app language
  name: "", district: null, crop: null, qty: 50, unit: "q",
  commission: 2, fee: 1, labour: 8,
  theme: "system", glass: "full", text: "standard", motion: false, speak: false,
};
function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...DEFAULTS }; }
}
export const S = load();
export function save(patch) {
  Object.assign(S, patch);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ }
  applyPrefs();
}
export function applyPrefs() {
  const r = document.documentElement;
  r.lang = S.lang;
  if (S.theme === "system") delete r.dataset.theme; else r.dataset.theme = S.theme;
  r.dataset.glass = S.glass;
  r.dataset.text = S.text;
  if (S.motion) r.dataset.motion = "reduce"; else delete r.dataset.motion;
}
export const costs = () => ({ commission_pct: S.commission, mandi_fee_pct: S.fee, labour_per_qtl: S.labour });
export const answerLang = () => S.answerLang || S.lang;
