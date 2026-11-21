"""How much money is left on the table by selling at the home-district mandi?

For every (district, crop, day) in the last 365 days of real Agmarknet data:
  home price  = median modal price of mandis in the farmer's own district that day
  best option = max over mandis within 150 km of (price - freight per quintal)
  gain        = best option - home price   (>= 0 by construction; 0 when home is best)
Freight: tractor-trolley, 40 q per trip, Rs 26 per km -> ~0.65 Rs/q/km.

Run from bhav/:  python ml/opportunity.py   -> models/opportunity.json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from app.geo import DISTRICTS, road_km  # noqa: E402

FREIGHT_RS_Q_KM = 26 / 40
RADIUS_KM = 150


def main() -> None:
    p = pd.read_parquet(ROOT / "data" / "processed" / "panel.parquet")
    p = p[p.district.isin(DISTRICTS)].sort_values(["commodity", "market", "date"])
    # robustness: use each mandi's 10-day price level, and only mandis that report regularly
    g = p.set_index("date").groupby(["commodity", "market"], sort=False).price
    p["price"] = g.transform(lambda s: s.rolling("10D").median()).to_numpy()
    p["n60"] = g.transform(lambda s: s.rolling("60D").count()).to_numpy()
    p = p[p.n60 >= 15]
    dists = sorted(p.district.unique())
    km = pd.DataFrame([(a, b, road_km(a, b)) for a in dists for b in dists], columns=["home", "district", "km"])
    km = km[km.km <= RADIUS_KM]

    rows = []
    for c, g in p.groupby("commodity"):
        home = g.groupby(["date", "district"]).price.median().rename("home_price").reset_index()
        mk = g[["date", "district", "market", "price"]]
        j = home.rename(columns={"district": "home"}).merge(km, on="home").merge(mk, on=["date", "district"])
        j["net"] = j.price - j.km * FREIGHT_RS_Q_KM
        best = j.loc[j.groupby(["date", "home"]).net.idxmax()]
        best = best.assign(gain=(best.net - best.home_price).clip(lower=0), commodity=c)
        rows.append(best[["date", "home", "commodity", "home_price", "market", "district", "km", "price", "net", "gain"]])
    b = pd.concat(rows, ignore_index=True)
    b["gain_pct"] = b.gain / b.home_price * 100

    out = {"method": __doc__.strip().splitlines()[0], "radius_km": RADIUS_KM, "freight_rs_per_q_km": FREIGHT_RS_Q_KM,
           "period": [str(b.date.min().date()), str(b.date.max().date())], "observations": int(len(b)), "by_crop": {}}
    for c, g in b.groupby("commodity"):
        out["by_crop"][c] = {
            "n": int(len(g)),
            "mean_gain_rs_q": round(float(g.gain.mean()), 1),
            "median_gain_rs_q": round(float(g.gain.median()), 1),
            "mean_gain_pct": round(float(g.gain_pct.mean()), 2),
            "median_gain_pct": round(float(g.gain_pct.median()), 2),
            "caveat": "Upper bound: includes variety/grade differences between mandis.",
            "share_days_gain_over_5pct": round(float((g.gain_pct > 5).mean()), 3),
            "share_home_is_best": round(float((g.gain == 0).mean()), 3),
            "gain_on_50q_rs": round(float(g.gain.mean() * 50)),
        }
    out["overall_mean_gain_pct"] = round(float(b.gain_pct.mean()), 2)
    (ROOT / "models" / "opportunity.json").write_text(json.dumps(out, indent=1))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
