"""Bhav Pulse inference: calibrated 7/14/28-day price ranges per mandi.

The trained model (ml/train.py) returns P10/P50/P90 of the log change in a mandi's price level.
Calibration from a held-out window sets `alpha` (how much of the median to trust; near 0
means "no better than today's price") and `margin` (band widening to hit 80% coverage).
"""
from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "pulse.joblib"
_bundle = joblib.load(MODEL_PATH) if MODEL_PATH.exists() else None


def available() -> bool:
    return _bundle is not None


def attach(latest: pd.DataFrame) -> pd.DataFrame:
    """Add pulse_{h}_{lo,mid,hi} price columns to the latest-row-per-market frame."""
    if _bundle is None or latest.empty:
        return latest
    X = latest[_bundle["features"]].to_numpy()
    for h, spec in _bundle["horizons"].items():
        ms, a, m = spec["models"], spec["alpha"], spec["margin"]
        q10, q50, q90 = (ms[q].predict(X) for q in (0.1, 0.5, 0.9))
        mid = a * q50
        lo = np.minimum(q10 - m, mid)
        hi = np.maximum(q90 + m, mid)
        latest[f"pulse_{h}_mid"] = latest.level * np.exp(mid)
        latest[f"pulse_{h}_lo"] = latest.level * np.exp(lo)
        latest[f"pulse_{h}_hi"] = latest.level * np.exp(hi)
    return latest


def horizons() -> list[int]:
    return sorted(_bundle["horizons"]) if _bundle else []
