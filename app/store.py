"""Real market data for Bhav: the processed Agmarknet panel plus a live top-up.

On startup the store loads data/processed/panel.parquet (built by ml/build_dataset.py) and,
in a background thread, pulls any missing recent days from the public Agmarknet 2.0 API so
prices stay current. All derived tables (features, Pulse forecasts) are rebuilt after a top-up.
"""
from __future__ import annotations

import json
import logging
import os
import sys
import threading
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

from .features import build_features, seasonal_index
from .geo import DISTRICTS

ROOT = Path(__file__).resolve().parent.parent
PROC = ROOT / "data" / "processed"
MODELS = ROOT / "models"
DAILY = ROOT / "data" / "agm_daily"
log = logging.getLogger("bhav.store")

STALE_DAYS = 4       # a mandi report older than this is not used for advice
FEATURE_WINDOW = 150  # days of history used for live features


def _json(p: Path, default):
    try:
        return json.loads(p.read_text())
    except (OSError, json.JSONDecodeError):
        return default


class Store:
    def __init__(self) -> None:
        self.lock = threading.RLock()
        self.msp = _json(PROC / "msp.json", {})
        self.metrics = _json(MODELS / "metrics.json", {})
        self.tide = _json(MODELS / "tide.json", {})
        self.opportunity = _json(MODELS / "opportunity.json", {})
        monthly = pd.read_parquet(PROC / "monthly.parquet")
        self.season = seasonal_index(monthly)
        self.monthly = monthly
        self.panel = pd.read_parquet(PROC / "panel.parquet")
        self.panel = self.panel[self.panel.district.isin(DISTRICTS)]
        self.live_status = {"state": "idle", "added_days": 0}
        self._rebuild()

    # ------------------------------------------------------------------ build
    def _rebuild(self) -> None:
        from . import pulse  # late import: pulse loads the model
        p = self.panel
        end = p.date.max()
        recent = p[p.date > end - pd.Timedelta(days=FEATURE_WINDOW)]
        feat = build_features(recent, self.season, self.msp)
        latest = feat.sort_values("date").groupby(["commodity", "market"]).tail(1).copy()
        # BHAV_AS_OF=data judges freshness against the newest report instead of the wall clock (tests, demos).
        today = end if os.environ.get("BHAV_AS_OF") == "data" else pd.Timestamp(date.today())
        latest["age_days"] = (today - latest.date).dt.days
        latest = pulse.attach(latest)
        with self.lock:
            self.feat = feat
            self.latest = latest.set_index(["commodity", "market"], drop=False)
            self.data_end = end

    def refresh_live(self, max_days: int = 10) -> None:
        """Fetch missing recent days from Agmarknet (runs in a background thread)."""
        sys.path.insert(0, str(ROOT))
        try:
            from collectors.agmarknet_daily import OUT, collect_day
        except ImportError:
            return
        self.live_status["state"] = "fetching"
        OUT.mkdir(parents=True, exist_ok=True)
        added = []
        today = date.today()
        for i in range(max_days):
            day = (today - timedelta(days=i)).isoformat()
            f = OUT / f"{day}.csv"
            if f.exists() and i > 0:      # always re-pull today: reports keep arriving
                continue
            try:
                n = collect_day(day)
                if n:
                    added.append(day)
            except Exception as e:  # offline / rate limited: keep what we have
                log.warning("live fetch %s failed: %s", day, e)
                self.live_status["error"] = str(e)[:200]
                break
        # Merge every collected day the panel doesn't have yet - including days fetched by an earlier run.
        panel_end = self.panel.date.max().date()
        pending = sorted({f.stem for f in OUT.glob("*.csv") if f.stem > panel_end.isoformat()} | set(added))
        frames = [pd.read_csv(OUT / f"{d}.csv") for d in pending if (OUT / f"{d}.csv").stat().st_size > 0]
        frames = [f for f in frames if len(f)]
        if frames:
            new = pd.concat(frames, ignore_index=True)
            if len(new):
                new = new.rename(columns={"modal_price": "price"})
                new["date"] = pd.to_datetime(new.date)
                new["source"] = "agmarknet_api"
                new["commodity"] = new.commodity.replace({"Paddy(Common)": "Paddy"})
                new = new[new.commodity.isin(["Potato", "Wheat", "Onion", "Mustard", "Paddy", "Tomato"])]
                new = new[new.district.isin(DISTRICTS)]
                cols = ["date", "commodity", "district", "market", "arrival_t", "price", "source"]
                merged = pd.concat([self.panel[~self.panel.date.isin(new.date.unique())], new[cols]], ignore_index=True)
                with self.lock:
                    self.panel = merged.sort_values(["commodity", "market", "date"]).reset_index(drop=True)
                self._rebuild()
        self.live_status = {"state": "done", "added_days": len(added), "days": added,
                            "data_end": str(self.data_end.date())}

    def start_live(self, every_hours: float = 0) -> None:
        """Pull missing days now; with every_hours > 0, keep re-pulling today in the background."""
        def loop() -> None:
            import time
            while True:
                try:
                    self.refresh_live()
                except Exception as e:  # never let the refresher die
                    log.warning("live refresh failed: %s", e)
                if every_hours <= 0:
                    return
                time.sleep(every_hours * 3600)
        threading.Thread(target=loop, daemon=True, name="bhav-live").start()

    # ------------------------------------------------------------------ queries
    def markets(self, commodity: str) -> pd.DataFrame:
        with self.lock:
            try:
                return self.latest.loc[commodity].copy()
            except KeyError:
                return self.latest.iloc[0:0].copy()

    def series(self, commodity: str, market: str, days: int = 120) -> pd.DataFrame:
        p = self.panel
        s = p[(p.commodity == commodity) & (p.market == market)]
        return s[s.date > s.date.max() - pd.Timedelta(days=days)].sort_values("date")

    def district_series(self, commodity: str, district: str, days: int = 120) -> pd.DataFrame:
        p = self.panel
        s = p[(p.commodity == commodity) & (p.district == district)]
        s = s[s.date > p.date.max() - pd.Timedelta(days=days)]
        return s.groupby("date", as_index=False).agg(price=("price", "median"), arrival_t=("arrival_t", "sum"))

    def best_month(self, commodity: str) -> dict:
        si = self.season.get(commodity, {})
        if not si:
            return {}
        months = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        hi_m = max(si, key=si.get)
        lo_m = min(si, key=si.get)
        return {"index": {months[int(k)]: round(v, 3) for k, v in sorted(si.items(), key=lambda kv: int(kv[0]))},
                "best": months[int(hi_m)], "worst": months[int(lo_m)],
                "swing_pct": round((si[hi_m] / si[lo_m] - 1) * 100, 1),
                "source": "UP state monthly Agmarknet prices 2019-2026, ratio to 12-month moving average"}


def nan_to_none(v):
    if isinstance(v, (float, np.floating)) and not np.isfinite(v):
        return None
    if isinstance(v, np.integer):
        return int(v)
    if isinstance(v, np.floating):
        return float(v)
    return v
