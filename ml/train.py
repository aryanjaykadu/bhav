"""Train Bhav Pulse: quantile gradient-boosted forecasts of UP mandi price levels at 7/14/28 days.

Evaluation is deliberately strict:
  * time split: fit window -> calibration window (45 d) -> test window (45 d), with embargo gaps
  * baseline: persistence ("the level stays where it is"), which is hard to beat for prices
  * calibration window sets (a) how far to trust the model's median (shrinkage alpha) and
    (b) how much to widen the P10-P90 band (conformalised quantile regression), and the test
    window then measures both honestly.

Run from bhav/:  python ml/train.py
Outputs: models/pulse.joblib, models/metrics.json, models/season.json, models/tide.json
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.inspection import permutation_importance

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from app.features import FEATURES, HORIZONS, QUANTILES, add_targets, build_features, seasonal_index  # noqa: E402

PROC = ROOT / "data" / "processed"
MODELS = ROOT / "models"
WINDOW = 45


def fit(X, y, q):
    m = HistGradientBoostingRegressor(
        loss="quantile", quantile=q, max_iter=500, learning_rate=0.03, max_leaf_nodes=31,
        min_samples_leaf=60, l2_regularization=2.0, categorical_features=[0], random_state=7,
        early_stopping=False,
    )
    return m.fit(X, y)


def fit_set(d, y):
    X = d[FEATURES].to_numpy()
    return {q: fit(X, d[y].to_numpy(), q) for q in QUANTILES}


def predict_set(ms, d):
    X = d[FEATURES].to_numpy()
    return {q: m.predict(X) for q, m in ms.items()}


def calibrate(pred, y):
    """alpha: best shrink of the median toward 0 (persistence); margin: CQR widening for 80% coverage."""
    alphas = np.linspace(0, 1, 21)
    maes = [np.mean(np.abs(a * pred[0.5] - y)) for a in alphas]
    alpha = float(alphas[int(np.argmin(maes))])
    scores = np.maximum(pred[0.1] - y, y - pred[0.9])
    margin = float(np.quantile(scores, 0.8))
    return alpha, margin


def score(pred, d, y, alpha, margin, h):
    lvl = d.level.to_numpy()
    yt = d[y].to_numpy()
    actual = lvl * np.exp(yt)
    med = alpha * pred[0.5]
    mae_model = np.mean(np.abs(lvl * np.exp(med) - actual))
    mae_naive = np.mean(np.abs(lvl - actual))
    seas = np.nan_to_num(d[f"season_drift_{h}"].to_numpy())
    mae_seas = np.mean(np.abs(lvl * np.exp(seas) - actual))
    lo, hi = pred[0.1] - margin, pred[0.9] + margin
    big = np.abs(yt) > 0.03
    out = {
        "test_rows": int(len(d)),
        "mae_model_rs": round(float(mae_model), 1), "mae_naive_rs": round(float(mae_naive), 1),
        "mae_seasonal_naive_rs": round(float(mae_seas), 1),
        "skill_vs_naive_pct": round(float((1 - mae_model / mae_naive) * 100), 1),
        "direction_accuracy_big_moves": round(float(np.mean(np.sign(pred[0.5][big]) == np.sign(yt[big]))), 3) if big.any() else None,
        "big_move_share": round(float(big.mean()), 3),
        "p10_p90_coverage": round(float(np.mean((yt >= lo) & (yt <= hi))), 3),
        "median_band_width_pct": round(float(np.median(np.exp(hi) - np.exp(lo)) * 100), 1),
        "per_crop": {},
    }
    dd = d.assign(_m=med)
    for c, g in dd.groupby("commodity"):
        a = g.level * np.exp(g[y])
        mm = float(np.mean(np.abs(g.level * np.exp(g._m) - a)))
        mn = float(np.mean(np.abs(g.level - a)))
        out["per_crop"][c] = {"n": int(len(g)), "mae_model": round(mm, 1), "mae_naive": round(mn, 1),
                              "skill_pct": round((1 - mm / mn) * 100, 1) if mn else None}
    return out


def main() -> None:
    t0 = time.time()
    panel = pd.read_parquet(PROC / "panel.parquet")
    monthly = pd.read_parquet(PROC / "monthly.parquet")
    msp = json.loads((PROC / "msp.json").read_text())
    si = seasonal_index(monthly)
    df = add_targets(build_features(panel, si, msp))
    end = df.date.max()
    test_from = end - pd.Timedelta(days=WINDOW)
    calib_from = test_from - pd.Timedelta(days=WINDOW)
    print(f"rows {len(df)}  markets {df.market.nunique()}  {df.date.min().date()} -> {end.date()}")
    print(f"fit < {calib_from.date()}  calib < {test_from.date()}  test >= {test_from.date()}")

    deploy, metrics = {}, {
        "trained_at": pd.Timestamp.now().isoformat(timespec="seconds"), "data_start": str(df.date.min().date()),
        "data_end": str(end.date()), "calib_from": str(calib_from.date()), "test_from": str(test_from.date()),
        "rows_total": int(len(df)), "markets": int(df.market.nunique()),
        "sources": panel.groupby("source").size().to_dict(), "horizons": {},
    }
    for h in HORIZONS:
        y = f"y{h}"
        d = df.dropna(subset=[y])
        gap = pd.Timedelta(days=h + 3)
        fit_d = d[d.date + gap < calib_from]
        cal_d = d[(d.date >= calib_from) & (d.date + gap < test_from)]
        test_d = d[d.date >= test_from]
        ms = fit_set(fit_d, y)
        alpha, margin = calibrate(predict_set(ms, cal_d), cal_d[y].to_numpy())
        # refit on fit+calib, score on untouched test
        ms2 = fit_set(d[d.date + gap < test_from], y)
        m = score(predict_set(ms2, test_d), test_d, y, alpha, margin, h)
        m.update({"alpha": alpha, "band_margin": round(margin, 4), "train_rows": int(len(fit_d) + len(cal_d))})
        metrics["horizons"][str(h)] = m
        print(f"h={h:>2} alpha {alpha:.2f} margin {margin:.3f} | MAE model {m['mae_model_rs']:6.1f} naive {m['mae_naive_rs']:6.1f} "
              f"seasonal {m['mae_seasonal_naive_rs']:6.1f} | skill {m['skill_vs_naive_pct']:5.1f}% | dir {m['direction_accuracy_big_moves']} "
              f"| cover {m['p10_p90_coverage']:.2f} width {m['median_band_width_pct']}%")
        # deployment model: all data
        deploy[h] = {"models": fit_set(d, y), "alpha": alpha, "margin": margin}

    d14 = df.dropna(subset=["y14"])
    tr = d14[d14.date + pd.Timedelta(days=17) < test_from]
    te = d14[d14.date >= test_from]
    if len(te) > 200:
        imp = fit(tr[FEATURES].to_numpy(), tr["y14"].to_numpy(), 0.5)
        pi = permutation_importance(imp, te[FEATURES].to_numpy(), te["y14"].to_numpy(), n_repeats=4,
                                    random_state=0, scoring="neg_mean_absolute_error")
        metrics["feature_importance_h14"] = dict(sorted(
            {f: round(float(v), 5) for f, v in zip(FEATURES, pi.importances_mean)}.items(), key=lambda kv: -kv[1]))

    # Bhav Tide: arrival surges vs price, per crop
    tide = {}
    for c, g in df.dropna(subset=["arr_ratio", "y7"]).groupby("commodity"):
        g = g[np.isfinite(g.arr_ratio) & np.isfinite(g.prem)]
        if len(g) < 200:
            continue
        x = g.arr_ratio.to_numpy()
        v = np.var(x)
        surge = g[g.arr_ratio > np.log(2)]
        normal = g[np.abs(g.arr_ratio) < 0.2]
        tide[c] = {
            "n": int(len(g)),
            "same_day_prem_pct_per_doubling": round(float(np.cov(x, g.prem)[0, 1] / v * np.log(2) * 100), 2),
            "next_week_pct_per_doubling": round(float(np.cov(x, g.y7)[0, 1] / v * np.log(2) * 100), 2),
            "surge_days_prem_pct": round(float(surge.prem.mean() * 100), 2) if len(surge) > 30 else None,
            "normal_days_prem_pct": round(float(normal.prem.mean() * 100), 2) if len(normal) > 30 else None,
            "surge_n": int(len(surge)),
        }

    MODELS.mkdir(exist_ok=True)
    joblib.dump({"horizons": deploy, "features": FEATURES, "quantiles": QUANTILES}, MODELS / "pulse.joblib", compress=3)
    (MODELS / "metrics.json").write_text(json.dumps(metrics, indent=1, default=str))
    (MODELS / "season.json").write_text(json.dumps(si, indent=1))
    (MODELS / "tide.json").write_text(json.dumps(tide, indent=1))
    print("tide", json.dumps(tide))
    print("importance", list(metrics.get("feature_importance_h14", {}).items())[:8])
    print(f"done in {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()
