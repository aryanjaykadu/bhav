"""Bhav Parchi: photograph the mandi sale slip, get it audited.

Claude (vision) reads the slip into structured fields; deterministic checks then audit it:
  1. arithmetic: weight x rate vs gross, gross - deductions vs net paid
  2. rate vs the official Agmarknet price for that mandi/district on that date
  3. deductions as % of gross vs configurable fair limits
Every audited slip is also a ground-truth transaction price - data Agmarknet doesn't have.
"""
from __future__ import annotations

import difflib
import json

import numpy as np
import pandas as pd

from . import advisor
from .crops import CROPS
from .geo import DISTRICTS, find
from .store import Store

LIMITS = {"commission_pct": 2.5, "mandi_fee_pct": 2.0, "other_pct": 1.5}
KIND_HI = {"commission": "आढ़त", "mandi_fee": "मंडी शुल्क", "other": "अन्य"}

SCHEMA = {
    "type": "object",
    "properties": {
        "legible": {"type": "boolean"},
        "mandi_name": {"type": ["string", "null"]},
        "district": {"type": ["string", "null"]},
        "date": {"type": ["string", "null"], "description": "YYYY-MM-DD"},
        "commodity": {"type": ["string", "null"], "enum": [*CROPS.keys(), None]},
        "weight_quintal": {"type": ["number", "null"]},
        "bags": {"type": ["number", "null"]},
        "rate_rs_per_quintal": {"type": ["number", "null"]},
        "gross_amount": {"type": ["number", "null"]},
        "deductions": {"type": "array", "items": {"type": "object", "properties": {
            "label": {"type": "string"}, "kind": {"type": "string", "enum": ["commission", "mandi_fee", "labour", "transport", "weighing", "other"]},
            "amount": {"type": "number"}}, "required": ["label", "kind", "amount"], "additionalProperties": False}},
        "net_paid": {"type": ["number", "null"]},
        "buyer": {"type": ["string", "null"]},
        "notes": {"type": ["string", "null"]},
    },
    "required": ["legible", "mandi_name", "district", "date", "commodity", "weight_quintal", "bags",
                 "rate_rs_per_quintal", "gross_amount", "deductions", "net_paid", "buyer", "notes"],
    "additionalProperties": False,
}

SAMPLE = {  # a typed-up example slip for demos without a camera/API key - labelled as sample
    "legible": True, "mandi_name": "Kannauj APMC", "district": "Kannuj", "date": None, "commodity": "Potato",
    "weight_quintal": 38.5, "bags": 80, "rate_rs_per_quintal": 440, "gross_amount": 16940,
    "deductions": [{"label": "आढ़त", "kind": "commission", "amount": 678},
                   {"label": "मंडी शुल्क", "kind": "mandi_fee", "amount": 169},
                   {"label": "पल्लेदारी", "kind": "labour", "amount": 640},
                   {"label": "तुलाई", "kind": "weighing", "amount": 300}],
    "net_paid": 15153, "buyer": "M/s Example Traders", "notes": "SAMPLE slip for demo",
}


def read_slip(image_b64: str, media_type: str) -> dict | None:
    text = advisor.call_claude_vision(
        "You read Indian agricultural mandi sale slips (parchi / J-form / bikri parchi), often handwritten in Hindi. "
        "Extract the fields exactly as written; convert kg to quintal (100 kg = 1 quintal). If a field is unreadable, use null. "
        "Classify each deduction: aadhat/commission -> commission; mandi shulk/cess -> mandi_fee; palledari/hamali -> labour; "
        "tulai/dharmkanta -> weighing; bhada -> transport. Do not guess numbers you cannot read.",
        image_b64, media_type, SCHEMA)
    if not text:
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None


def audit(store: Store, slip: dict) -> dict:
    flags, checks = [], []
    w, rate, gross, net = (slip.get(k) for k in ("weight_quintal", "rate_rs_per_quintal", "gross_amount", "net_paid"))
    deds = slip.get("deductions") or []
    if w and slip.get("bags") and slip.get("commodity") in CROPS:
        expected = slip["bags"] * CROPS[slip["commodity"]]["bag_kg"] / 100
        diff = (w - expected) / expected * 100
        checks.append({"check": "weight_vs_bags", "expected_q": round(expected, 2), "slip_q": w, "diff_pct": round(diff, 1)})
        if diff < -3:
            flags.append({"level": "high", "en": f"Weight looks low: {slip['bags']:g} bags should weigh about {expected:.1f} q, slip says {w:g} q ({diff:.1f}%).",
                          "hi": f"वज़न कम लग रहा है: {slip['bags']:g} बोरी ≈ {expected:.1f} क्विंटल होनी चाहिए, पर्ची में {w:g} क्विंटल ({diff:.1f}%)।"})
    if w and rate and gross:
        calc = w * rate
        if abs(calc - gross) > max(50, 0.01 * gross):
            flags.append({"level": "high", "en": f"Arithmetic: {w:g} q × ₹{rate:g} = ₹{calc:,.0f}, but slip shows ₹{gross:,.0f}.",
                          "hi": f"हिसाब गलत: {w:g} × ₹{rate:g} = ₹{calc:,.0f}, पर्ची में ₹{gross:,.0f}।"})
        checks.append({"check": "gross_arithmetic", "calc": round(calc), "slip": gross})
    if gross and net is not None:
        calc_net = gross - sum(d["amount"] for d in deds)
        checks.append({"check": "net_arithmetic", "calc": round(calc_net), "slip": net})
        if abs(calc_net - net) > max(50, 0.005 * gross):
            flags.append({"level": "high", "en": f"Net paid ₹{net:,.0f} doesn't match gross minus deductions (₹{calc_net:,.0f}).",
                          "hi": f"भुगतान ₹{net:,.0f} है, जबकि कटौती के बाद ₹{calc_net:,.0f} बनता है।"})
    if gross:
        by = {}
        for d in deds:
            by[d["kind"]] = by.get(d["kind"], 0) + d["amount"]
        for kind, lim_key in (("commission", "commission_pct"), ("mandi_fee", "mandi_fee_pct"), ("other", "other_pct")):
            if kind in by:
                pct = by[kind] / gross * 100
                checks.append({"check": f"{kind}_pct", "pct": round(pct, 2), "limit": LIMITS[lim_key]})
                if pct > LIMITS[lim_key]:
                    flags.append({"level": "medium", "en": f"{kind.replace('_', ' ').title()} is {pct:.1f}% of sale (typical ≤ {LIMITS[lim_key]}%).",
                                  "hi": f"{KIND_HI[kind]} की कटौती बिक्री का {pct:.1f}% है (आमतौर पर ≤ {LIMITS[lim_key]}%)।"})
    official = None
    c = slip.get("commodity")
    if rate and c in CROPS:
        district = slip.get("district") if slip.get("district") in DISTRICTS else find(slip.get("mandi_name") or "")
        m = store.markets(c)
        cand = m
        if slip.get("mandi_name"):
            names = list(m.market)
            hit = difflib.get_close_matches(slip["mandi_name"], names, n=1, cutoff=0.55)
            if hit:
                cand = m[m.market == hit[0]]
            elif district:
                cand = m[m.district == district]
        elif district:
            cand = m[m.district == district]
        if len(cand):
            when = pd.Timestamp(slip["date"]) if slip.get("date") else store.data_end
            s = store.panel
            s = s[(s.commodity == c) & s.market.isin(cand.market) & (s.date.between(when - pd.Timedelta(days=3), when + pd.Timedelta(days=1)))]
            ref = float(s.price.median()) if len(s) else float(cand.price.median())
            official = {"market": ", ".join(cand.market.unique()[:2]), "price": round(ref),
                        "date_window": str(when.date()), "gap_pct": round((rate - ref) / ref * 100, 1)}
            if rate < ref * 0.92:
                flags.append({"level": "high", "en": f"Your rate ₹{rate:g}/q is {abs(official['gap_pct'])}% below the official modal price ₹{ref:,.0f} reported for {official['market']}.",
                              "hi": f"आपका भाव ₹{rate:g}/क्विंटल, सरकारी मॉडल भाव ₹{ref:,.0f} से {abs(official['gap_pct'])}% कम है।"})
    total_loss = 0.0
    if official and w and rate and rate < official["price"]:
        total_loss = (official["price"] - rate) * w
    return {"slip": slip, "checks": checks, "flags": flags, "official": official,
            "estimated_shortfall_rs": round(total_loss), "verdict": "fair" if not flags else ("review" if all(f["level"] == "medium" for f in flags) else "unfair"),
            "limits": LIMITS}
