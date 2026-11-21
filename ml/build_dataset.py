"""Merge every real data source into one clean Uttar Pradesh panel.

Sources (all Agmarknet / UPAG, Government Open Data License - India):
  data/agm_daily/*.csv                         - our collector, api.agmarknet.gov.in (daily, latest)
  data/raw/tracker_mandi_prices_snapshot.csv   - data.gov.in daily pulls (Jul-Aug 2026)
  data/raw/arr_market_daily_sample.csv.gz      - market x day sample, every ~6th day (Nov 2025 - Oct 2026)
  data/raw/arr_state_monthly.csv.gz            - state x month price + arrivals (2019 - 2026)
  data/raw/arr_msp.csv.gz                      - MSP history

Outputs (data/processed/):
  panel.parquet   date, commodity, district, market, arrival_t, price, source
  monthly.parquet month, commodity, price, arrivals_t (UP)
  msp.json        latest MSP per commodity

Run from bhav/:  python ml/build_dataset.py
"""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"

CROPS = {  # Agmarknet name -> Bhav name
    "Potato": "Potato", "Wheat": "Wheat", "Onion": "Onion", "Mustard": "Mustard",
    "Paddy(Common)": "Paddy", "Paddy(Dhan)(Common)": "Paddy", "Tomato": "Tomato",
}
MSP_NAMES = {"Wheat": "Wheat", "Rapeseed/ mustard": "Mustard", "Paddy Common": "Paddy"}
# Seasons announced after the UPAG extract was taken. Source: Union Cabinet decision, 13 May 2026
# (kharif marketing season 2026-27: common paddy Rs 2,441/q, up Rs 72).
MSP_OVERRIDES = {"Paddy": {"price": 2441.0, "season": "KMS 2026-27", "source": "Union Cabinet, 13 May 2026"}}


def _norm_market(s: pd.Series) -> pd.Series:
    return s.astype(str).str.strip()


def load_panel() -> pd.DataFrame:
    parts = []
    daily_dir = ROOT / "data" / "agm_daily"
    files = sorted(daily_dir.glob("*.csv")) if daily_dir.exists() else []
    if files:
        d = pd.concat([pd.read_csv(f) for f in files if f.stat().st_size > 80], ignore_index=True)
        d = d.rename(columns={"modal_price": "price"})
        d["source"] = "agmarknet_api"
        parts.append(d[["date", "commodity", "district", "market", "arrival_t", "price", "source"]])

    t = pd.read_csv(RAW / "tracker_mandi_prices_snapshot.csv", low_memory=False)
    t = t[t.state == "Uttar Pradesh"].copy()
    t["date"] = pd.to_datetime(t.arrival_date, format="%d/%m/%Y").dt.strftime("%Y-%m-%d")
    # several varieties per market-day: keep the mean modal price
    t = t.groupby(["date", "commodity", "district", "market"], as_index=False).modal_price.mean()
    t = t.rename(columns={"modal_price": "price"})
    t["arrival_t"] = float("nan")
    t["source"] = "data_gov_in"
    parts.append(t[["date", "commodity", "district", "market", "arrival_t", "price", "source"]])

    s = pd.read_csv(RAW / "arr_market_daily_sample.csv.gz")
    s = s[s.state == "Uttar Pradesh"].rename(columns={"modal_price_rs_qtl": "price"})
    s["source"] = "agmarknet_sample"
    parts.append(s[["date", "commodity", "district", "market", "arrival_t", "price", "source"]])

    p = pd.concat(parts, ignore_index=True)
    p["commodity"] = p.commodity.map(CROPS)
    p = p.dropna(subset=["commodity", "price"])
    p["market"] = _norm_market(p.market)
    p["district"] = _norm_market(p.district)
    p["date"] = pd.to_datetime(p.date)
    p["arrival_t"] = pd.to_numeric(p.arrival_t, errors="coerce")
    p = p[(p.price > 50) & (p.price < 100000)]
    # source priority on duplicates: live API > data.gov.in > sample
    prio = {"agmarknet_api": 0, "data_gov_in": 1, "agmarknet_sample": 2}
    p["_p"] = p.source.map(prio)
    p = p.sort_values("_p").drop_duplicates(["date", "commodity", "market"]).drop(columns="_p")
    # drop absurd jumps (data-entry errors): > 4x the market's median for that commodity
    med = p.groupby(["commodity", "market"]).price.transform("median")
    p = p[(p.price < med * 4) & (p.price > med / 4)]
    return p.sort_values(["commodity", "market", "date"]).reset_index(drop=True)


def load_monthly() -> pd.DataFrame:
    m = pd.read_csv(RAW / "arr_state_monthly.csv.gz")
    m = m[m.state == "Uttar Pradesh"].copy()
    m["commodity"] = m.commodity.map(CROPS)
    m = m.dropna(subset=["commodity"])
    m = m.groupby(["month", "commodity"], as_index=False).agg(price=("price_rs_qtl", "mean"), arrivals_t=("arrivals_t", "sum"))
    return m.sort_values(["commodity", "month"]).reset_index(drop=True)


def load_msp() -> dict:
    m = pd.read_csv(RAW / "arr_msp.csv.gz")
    m = m[(m.Metric == "MSP") & m.Crop.isin(MSP_NAMES)]
    out = {}
    for crop, g in m.groupby("Crop"):
        g = g.sort_values("Year")
        last = g.iloc[-1]
        prev = g.iloc[-2] if len(g) > 1 else last
        out[MSP_NAMES[crop]] = {"price": float(last.Value), "season": f"{'RMS' if last.Season == 'Rabi' else 'KMS'} {last.Year}",
                                "previous": float(prev.Value), "history": {r.Year: float(r.Value) for r in g.itertuples()}}
    for crop, o in MSP_OVERRIDES.items():
        if crop in out and o["price"] != out[crop]["price"]:
            out[crop]["history"][o["season"].split()[-1]] = o["price"]
            out[crop].update(previous=out[crop]["price"], price=o["price"], season=o["season"], source=o["source"])
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    panel = load_panel()
    panel.to_parquet(OUT / "panel.parquet", index=False)
    monthly = load_monthly()
    monthly.to_parquet(OUT / "monthly.parquet", index=False)
    msp = load_msp()
    (OUT / "msp.json").write_text(json.dumps(msp, indent=1))
    print("panel", panel.shape, panel.date.min().date(), "->", panel.date.max().date())
    print(panel.groupby("source").size().to_string())
    print(panel.groupby("commodity").agg(rows=("price", "size"), markets=("market", "nunique"), days=("date", "nunique")).to_string())
    print("monthly", monthly.shape, monthly.month.min(), "->", monthly.month.max())
    print("msp", {k: (v["price"], v["season"]) for k, v in msp.items()})


if __name__ == "__main__":
    main()
