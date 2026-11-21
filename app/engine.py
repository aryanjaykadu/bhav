"""Deterministic money engine over real mandi data. No LLM touches these numbers."""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from .crops import CROPS
from .geo import DISTRICTS, info, road_km
from .store import STALE_DAYS, Store, nan_to_none

VEHICLES = {
    "pickup": {"label": "Pickup", "hi": "पिकअप", "cap": 15, "per_km": 18, "min": 450},
    "trolley": {"label": "Tractor-trolley", "hi": "ट्रैक्टर-ट्रॉली", "cap": 40, "per_km": 26, "min": 700},
    "truck": {"label": "Truck (10 t)", "hi": "ट्रक", "cap": 100, "per_km": 48, "min": 1600},
}
SURGE = math.log(2)  # arrivals at least 2x the mandi's 60-day median


@dataclass
class Costs:
    commission_pct: float = 2.0
    mandi_fee_pct: float = 1.0
    labour_per_qtl: float = 8.0
    transport_override: float | None = None


def best_transport(qty: float, km: float) -> dict:
    best = None
    for key, v in VEHICLES.items():
        trips = max(1, math.ceil(qty / v["cap"]))
        cost = trips * max(v["min"], v["per_km"] * km)
        if best is None or cost < best["cost"]:
            best = {"vehicle": key, "label": v["label"], "hi": v["hi"], "trips": trips, "cost": round(cost)}
    return best


def _row(store: Store, r, qty: float, home: str, costs: Costs) -> dict:
    km = road_km(home, r.district)
    t = best_transport(qty, km)
    transport = costs.transport_override if costs.transport_override is not None else t["cost"]
    # Rank on the 10-day price LEVEL: a single day's modal print swings with variety/quality mix.
    gross = r.level * qty
    commission = gross * costs.commission_pct / 100
    fee = gross * costs.mandi_fee_pct / 100
    labour = costs.labour_per_qtl * qty
    net = gross - transport - commission - fee - labour
    d = info(r.district)
    surge = bool(np.isfinite(r.arr_ratio) and r.arr_ratio > SURGE)
    out = {
        "market": r.market, "district": r.district, "district_name": d["name"], "district_hi": d["hi"],
        "lat": d["lat"], "lon": d["lon"], "km": km,
        "price": round(float(r.level)), "last_print": round(float(r.price)), "level": round(float(r.level)),
        "price_date": str(r.date.date()),
        "age_days": int(r.age_days), "stale": bool(r.age_days > STALE_DAYS), "source": r.source,
        "arrival_t": nan_to_none(round(float(r.arrival_t), 1)) if np.isfinite(r.arrival_t) else None,
        "arrival_x": round(float(np.exp(r.arr_ratio)), 2) if np.isfinite(r.arr_ratio) else None,
        "surge": surge,
        "gross": round(gross), "transport": round(transport), "vehicle": t, "commission": round(commission),
        "mandi_fee": round(fee), "labour": round(labour), "net": round(net),
        "net_per_qtl": round(net / qty) if qty else 0,
    }
    for h in (7, 14, 28):
        if hasattr(r, f"pulse_{h}_mid"):
            out[f"pulse_{h}"] = [round(float(getattr(r, f"pulse_{h}_{k}"))) for k in ("lo", "mid", "hi")]
    return out


def compare(store: Store, commodity: str, qty: float, home: str, costs: Costs | None = None,
            radius_km: float = 160, limit: int = 12) -> dict:
    """Bhav Net: rank real mandis by money in hand after freight, commission, fee and labour."""
    costs = costs or Costs()
    m = store.markets(commodity)
    m = m[m.district.isin(DISTRICTS)]
    # Variety guard: a mandi far off the state's typical level is usually reporting a different
    # variety/grade under the same name (e.g. fine paddy as common paddy) - not a real option.
    state_med = m[m.age_days <= STALE_DAYS].level.median()
    hi_x = 1.25 if commodity == "Paddy" else 1.4   # "Paddy(Common)" reports mix in fine varieties
    fresh_lv = m[m.age_days <= STALE_DAYS].level
    q1, q3 = fresh_lv.quantile(0.25), fresh_lv.quantile(0.75)
    iqr = q3 - q1
    # ratio guard + Tukey fences on today's state-wide distribution
    odd = (m.level > state_med * hi_x) | (m.level < state_med * 0.6) | (m.level > q3 + 1.5 * iqr) | (m.level < q1 - 1.5 * iqr)
    outliers = int(odd.sum())
    m = m[~odd]
    m = m[[road_km(home, d) <= radius_km for d in m.district]]
    rows = [_row(store, r, qty, home, costs) for r in m.itertuples()]
    rows.sort(key=lambda r: r["net"], reverse=True)
    fresh = [r for r in rows if not r["stale"]]
    best = fresh[0] if fresh else None
    home_rows = [r for r in fresh if r["district"] == home]
    home_best = max(home_rows, key=lambda r: r["net"]) if home_rows else None
    nearest = min(fresh, key=lambda r: r["km"]) if fresh else None
    baseline = home_best or nearest
    highest_quote = max(fresh, key=lambda r: r["price"]) if fresh else None
    surges = [r for r in fresh if r["surge"]]
    shown = fresh[:limit] + [r for r in rows if r["stale"]][:3]
    return {
        "commodity": commodity, "commodity_hi": CROPS[commodity]["hi"], "emoji": CROPS[commodity]["emoji"],
        "qty": qty, "home": home, "home_name": info(home)["name"], "home_hi": info(home)["hi"],
        "rows": shown, "count_fresh": len(fresh), "count_stale": len(rows) - len(fresh),
        "best": best, "baseline": baseline, "highest_quote": highest_quote,
        "gain_vs_home": (best["net"] - baseline["net"]) if best and baseline else 0,
        "quote_trap": bool(best and highest_quote and highest_quote["market"] != best["market"]),
        "surges": surges[:5], "costs": costs.__dict__, "data_end": str(store.data_end.date()),
        "state_level": round(float(state_med)) if np.isfinite(state_med) else None, "variety_outliers_excluded": outliers,
    }


def hold_or_sell(store: Store, commodity: str, market: str, qty: float) -> dict:
    """Bhav Hold: is storing worth it after rent and shrinkage, given Pulse's calibrated range?"""
    c = CROPS[commodity]
    s = store.series(commodity, market, 90)
    history = [{"date": str(r.date.date()), "price": round(float(r.price))} for r in s.itertuples()]
    base = {"commodity": commodity, "market": market, "history": history, "storage": c["storage"],
            "storage_hi": c["storage_hi"], "storage_per_day": c["storage_rs_q_day"], "shrink_per_day": c["shrink_day"]}
    try:
        r = store.markets(commodity).loc[market]
    except KeyError:
        return {**base, "verdict": "abstain", "reason": "no_data", "options": []}
    if r.age_days > STALE_DAYS:
        return {**base, "verdict": "abstain", "reason": "stale", "age_days": int(r.age_days), "options": []}
    if not np.isfinite(r.n_obs_60) or r.n_obs_60 < 8 or not hasattr(r, "pulse_7_mid"):
        return {**base, "verdict": "abstain", "reason": "too_few_records", "options": []}
    now = float(r.level)  # same basis as Pulse, which forecasts the level
    options = []
    for h in (7, 14, 28):
        lo, mid, hi = (float(getattr(r, f"pulse_{h}_{k}")) for k in ("lo", "mid", "hi"))
        keep = 1 - c["shrink_day"] * h
        rent = c["storage_rs_q_day"] * h

        def val(p):
            return p * keep - rent - now
        options.append({"days": h, "expected_price": round(mid), "low": round(lo), "high": round(hi),
                        "gain_per_qtl": round(val(mid)), "gain_low": round(val(lo)), "gain_high": round(val(hi)),
                        "storage_cost_per_qtl": round(rent), "shrink_pct": round(c["shrink_day"] * h * 100, 2),
                        "total_gain": round(val(mid) * qty)})
    best = max(options, key=lambda o: o["gain_per_qtl"])
    if best["gain_low"] > 0:
        verdict = "hold"
    elif best["gain_high"] <= 0:
        verdict = "sell"
    elif best["gain_per_qtl"] > 0:
        verdict = "split"
    else:
        verdict = "sell" if best["gain_high"] < abs(best["gain_low"]) * 0.5 else "split"
    return {**base, "verdict": verdict, "now_price": round(now), "now_date": str(r.date.date()),
            "level": round(float(r.level)), "best": best, "options": options,
            "model": {"skill_vs_naive_pct": {h: store.metrics.get("horizons", {}).get(str(h), {}).get("skill_vs_naive_pct") for h in (7, 14, 28)},
                      "coverage": {h: store.metrics.get("horizons", {}).get(str(h), {}).get("p10_p90_coverage") for h in (7, 14, 28)}}}


def saath(commodity: str, market_district: str, home: str, my_qty: float, neighbours: list[float]) -> dict:
    km = road_km(home, market_district)
    alone = best_transport(my_qty, km)
    total = my_qty + sum(neighbours)
    pooled = best_transport(total, km)
    my_share = pooled["cost"] * my_qty / total
    each_alone = sum(best_transport(q, km)["cost"] for q in [my_qty, *neighbours])
    return {"market_district": market_district, "km": km, "farmers": 1 + len(neighbours), "total_qty": total,
            "alone": alone, "pooled": pooled, "my_cost_alone": alone["cost"], "my_cost_pooled": round(my_share),
            "my_saving": round(alone["cost"] - my_share),
            "my_saving_per_qtl": round((alone["cost"] - my_share) / my_qty, 1) if my_qty else 0,
            "village_saving": round(each_alone - pooled["cost"])}


def msp_info(store: Store, commodity: str) -> dict:
    m = store.msp.get(commodity)
    if not m:
        return {"has_msp": False, "commodity": commodity}
    note = {"Wheat": ("Procurement usually runs April–June at FCI/state centres.", "गेहूं की सरकारी खरीद आमतौर पर अप्रैल–जून में होती है।"),
            "Paddy": ("Kharif procurement runs Oct–Feb at UP govt. centres; register on the UP Food dept. portal.",
                      "धान की सरकारी खरीद अक्टूबर–फ़रवरी में होती है; खाद्य विभाग पोर्टल पर पंजीकरण ज़रूरी।"),
            "Mustard": ("Bought via NAFED/PSS only when market falls below MSP.", "भाव MSP से नीचे जाने पर ही NAFED/PSS से खरीद।")}
    en, hi = note.get(commodity, ("", ""))
    return {"has_msp": True, "commodity": commodity, "price": m["price"], "season": m["season"],
            "previous": m.get("previous"), "note": en, "note_hi": hi,
            "source": "UPAG / DA&FW MSP notifications"}
