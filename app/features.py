"""Feature engineering for Bhav Pulse, shared by training (ml/train.py) and the API.

All features at date t use only information available on or before t.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

HORIZONS = (7, 14, 28)
QUANTILES = (0.1, 0.5, 0.9)
COMMODITY_CODES = {"Potato": 0, "Wheat": 1, "Onion": 2, "Mustard": 3, "Paddy": 4, "Tomato": 5}

FEATURES = [
    "commodity_code", "lp", "r7", "r14", "r28", "vol28", "prem", "arr_ratio", "state_arr_ratio",
    "state_r7", "state_r28", "season_drift_7", "season_drift_14", "season_drift_28", "msp_ratio",
    "doy_sin", "doy_cos", "n_obs_60",
]


def seasonal_index(monthly: pd.DataFrame) -> dict[str, dict[int, float]]:
    """Ratio-to-12-month-centred-moving-average, averaged per calendar month, normalised to mean 1."""
    out: dict[str, dict[int, float]] = {}
    for c, g in monthly.groupby("commodity"):
        g = g.sort_values("month").copy()
        g["ma"] = g.price.rolling(12, center=True, min_periods=9).mean()
        g["ratio"] = g.price / g.ma
        g["m"] = pd.to_datetime(g.month).dt.month
        si = g.groupby("m").ratio.mean()
        si = si / si.mean()
        out[c] = {int(k): float(v) for k, v in si.items() if np.isfinite(v)}
    return out


def _season_drift(dates: pd.Series, commodities: pd.Series, si: dict, h: int) -> np.ndarray:
    m0 = dates.dt.month.to_numpy()
    m1 = (dates + pd.Timedelta(days=h)).dt.month.to_numpy()
    out = np.full(len(dates), np.nan)
    for i, (c, a, b) in enumerate(zip(commodities.to_numpy(), m0, m1)):
        s = si.get(c)
        if s and a in s and b in s:
            out[i] = np.log(s[b] / s[a])
    return out


def _asof_lag(df: pd.DataFrame, col: str, days: int, keys: list[str], tol: int = 4) -> pd.Series:
    left = df[keys + ["date"]].copy()
    left["_i"] = np.arange(len(df))
    left["_t"] = left.date - pd.Timedelta(days=days)
    right = df[keys + ["date", col]].rename(columns={"date": "_t", col: "_v"})
    m = pd.merge_asof(left.sort_values("_t"), right.sort_values("_t"), on="_t", by=keys,
                      direction="nearest", tolerance=pd.Timedelta(days=tol))
    return m.sort_values("_i")["_v"].to_numpy()


def build_features(panel: pd.DataFrame, si: dict, msp: dict) -> pd.DataFrame:
    df = panel.sort_values(["commodity", "market", "date"]).reset_index(drop=True).copy()
    keys = ["commodity", "market"]
    # Price LEVEL = median of the market's reports over the last 10 days. Single-day modal
    # prints jump with variety/quality mix; the level is what a farmer can plan around.
    df["level"] = (df.set_index("date").groupby(keys, sort=False).price
                   .transform(lambda s: s.rolling("10D").median()).to_numpy())
    df["lp"] = np.log(df.level)
    for k in (7, 14, 28):
        df[f"r{k}"] = df.lp - _asof_lag(df, "lp", k, keys)

    # rolling stats over the previous 28/60 days, per market series
    g = df.set_index("date").groupby(keys, sort=False)
    df["vol28"] = g.lp.transform(lambda s: s.diff().rolling("28D").std()).to_numpy()
    df["n_obs_60"] = g.lp.transform(lambda s: s.rolling("60D").count()).to_numpy()
    arr_med = g.arrival_t.transform(lambda s: s.rolling("60D", closed="left", min_periods=3).median()).to_numpy()
    df["arr_ratio"] = np.log1p(df.arrival_t) - np.log1p(arr_med)

    # statewide context per commodity-day
    st = df.groupby(["commodity", "date"]).agg(state_lp=("lp", "median"), state_arr=("arrival_t", "sum")).reset_index()
    st = st.sort_values(["commodity", "date"])
    st["state_arr_med"] = st.groupby("commodity").state_arr.transform(lambda s: s.shift(1).rolling(10, min_periods=3).median())
    st["state_arr_ratio"] = np.log1p(st.state_arr) - np.log1p(st.state_arr_med)
    for k in (7, 28):
        st[f"state_r{k}"] = st.state_lp - _asof_lag(st, "state_lp", k, ["commodity"])
    df = df.merge(st[["commodity", "date", "state_lp", "state_arr_ratio", "state_r7", "state_r28"]], on=["commodity", "date"], how="left")
    df["prem"] = df.lp - df.state_lp

    for h in HORIZONS:
        df[f"season_drift_{h}"] = _season_drift(df.date, df.commodity, si, h)
    msp_p = df.commodity.map({k: v["price"] for k, v in msp.items()})
    df["msp_ratio"] = df.level / msp_p
    doy = df.date.dt.dayofyear
    df["doy_sin"] = np.sin(2 * np.pi * doy / 365.25)
    df["doy_cos"] = np.cos(2 * np.pi * doy / 365.25)
    df["commodity_code"] = df.commodity.map(COMMODITY_CODES)
    return df


def add_targets(df: pd.DataFrame, tol: int = 3) -> pd.DataFrame:
    keys = ["commodity", "market"]
    for h in HORIZONS:
        left = df[keys + ["date"]].copy()
        left["_i"] = np.arange(len(df))
        left["_t"] = left.date + pd.Timedelta(days=h)
        right = df[keys + ["date", "lp"]].rename(columns={"date": "_t", "lp": "_v"})
        right["_found"] = right._t
        m = pd.merge_asof(left.sort_values("_t"), right.sort_values("_t"), on="_t", by=keys,
                          direction="nearest", tolerance=pd.Timedelta(days=tol)).sort_values("_i")
        ok = (m._found > m.date).to_numpy()
        df[f"y{h}"] = np.where(ok, m._v.to_numpy() - df.lp.to_numpy(), np.nan)
    return df
