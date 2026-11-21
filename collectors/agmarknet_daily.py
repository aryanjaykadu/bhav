"""Collect daily market-level prices + arrivals for Uttar Pradesh from the public
Agmarknet 2.0 API (api.agmarknet.gov.in, dashboard `market_details_sp`).

Resumable: one CSV per day under data/agm_daily/. Throttled to stay well inside the
portal's rate limit. Data is Government of India open data (GODL) - attribute Agmarknet.

Usage (from bhav/):  python collectors/agmarknet_daily.py --days 365
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

API = "https://api.agmarknet.gov.in/v1/dashboard-data/"
UP_STATE_ID = 34
COMMODITIES = {24: "Potato", 1: "Wheat", 23: "Onion", 12: "Mustard", 2: "Paddy(Common)", 65: "Tomato"}
OUT = Path(__file__).resolve().parent.parent / "data" / "agm_daily"
FIELDS = ["date", "commodity", "state", "district", "market", "mkt_id", "arrival_t", "modal_price"]
PAUSE_S = 1.8


def fetch(day: str, page: int) -> dict:
    body = json.dumps({"dashboard": "market_details_sp", "date": day, "commodity": list(COMMODITIES),
                       "state": [UP_STATE_ID], "limit": 500, "page": page, "format": "json"}).encode()
    req = urllib.request.Request(API, data=body, method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(20 * (attempt + 1))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            time.sleep(10 * (attempt + 1))
    raise RuntimeError(f"gave up on {day} page {page}")


def collect_day(day: str) -> int:
    rows, page = [], 1
    while True:
        j = fetch(day, page)
        recs = (j.get("data") or {}).get("records") or []
        for r in recs:
            if r.get("status") != "Reported Markets":
                continue
            try:
                price = float(r["modal_price_wt"])
            except (TypeError, ValueError):
                continue
            if price <= 0:
                continue
            rows.append({"date": day, "commodity": r["cmdt_name"], "state": r["state_name"],
                         "district": r["district_name"], "market": r["mkt_name"], "mkt_id": r["mkt_id"],
                         "arrival_t": r.get("arrival_qty") or "", "modal_price": price})
        pg = j.get("pagination") or {}
        time.sleep(PAUSE_S)
        if not pg.get("next_page") and page >= (pg.get("total_pages") or 1):
            break
        page += 1
    tmp = OUT / f"{day}.csv.part"
    with tmp.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(rows)
    tmp.replace(OUT / f"{day}.csv")
    return len(rows)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=365)
    ap.add_argument("--end", default=(date.today() - timedelta(days=1)).isoformat())
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    end = date.fromisoformat(a.end)
    for i in range(a.days):
        day = (end - timedelta(days=i)).isoformat()
        if (OUT / f"{day}.csv").exists():
            continue
        try:
            n = collect_day(day)
            print(f"{day}: {n} rows", flush=True)
        except Exception as e:  # keep going; a rerun fills gaps
            print(f"{day}: FAILED {e}", file=sys.stderr, flush=True)


if __name__ == "__main__":
    main()
