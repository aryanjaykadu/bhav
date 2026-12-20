"""Bhav API + web app.

Run from bhav/:  python -m uvicorn app.main:app --port 8000 --host 0.0.0.0
(--host 0.0.0.0 lets the Android app on the same Wi-Fi reach it.)
"""
from __future__ import annotations

import logging
import os
import time
from collections import Counter, defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import advisor, card, channels, engine, parchi, pulse, telephony
from .circle import router as circle_router
from .crops import CROPS
from .geo import DISTRICTS, info
from .store import STALE_DAYS, Store, nan_to_none

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
STATIC = Path(__file__).resolve().parent.parent / "static"
store = Store()
QUERY_LOG: deque[dict] = deque(maxlen=500)
QUERY_COUNTS: Counter = Counter()


@asynccontextmanager
async def lifespan(_app):
    store.start_live(every_hours=float(os.environ.get("BHAV_REFRESH_HOURS", "3")))
    yield


app = FastAPI(title="Bhav", version="2.0.0", lifespan=lifespan)
app.include_router(circle_router)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

RATE = int(os.environ.get("BHAV_RATE_PER_MIN", "120"))
_hits: dict[str, deque] = defaultdict(deque)


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    """Per-client limit on the JSON API, so one script can't drain the server or the Claude budget."""
    if request.url.path.startswith("/api/") and RATE > 0:
        ip = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "?")).split(",")[0].strip()
        now = time.monotonic()
        q = _hits[ip]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= RATE:
            return JSONResponse({"detail": "Too many requests, try again in a minute."}, status_code=429)
        q.append(now)
    return await call_next(request)


async def twilio_form(request: Request) -> dict[str, str]:
    """Read a Twilio webhook form and reject it unless it carries a valid Twilio signature."""
    form = {k: str(v) for k, v in (await request.form()).items()}
    url = telephony.public_url(str(request.base_url)) + request.url.path + (f"?{request.url.query}" if request.url.query else "")
    if not telephony.signature_ok(url, form, request.headers.get("X-Twilio-Signature")):
        raise HTTPException(403, "Bad Twilio signature")
    return form


class CostsIn(BaseModel):
    commission_pct: float = Field(2.0, ge=0, le=15)
    mandi_fee_pct: float = Field(1.0, ge=0, le=10)
    labour_per_qtl: float = Field(8.0, ge=0, le=200)
    transport_override: float | None = Field(None, ge=0)


class CompareIn(BaseModel):
    commodity: str
    qty: float = Field(gt=0, le=10000)
    home: str
    costs: CostsIn = CostsIn()


class AskIn(BaseModel):
    text: str = Field(min_length=1, max_length=600)
    home: str = "Kannuj"
    lang: str = Field("hi", pattern="^(hi|en|bho|awa)$")
    costs: CostsIn = CostsIn()


class SaathIn(BaseModel):
    commodity: str
    market_district: str
    home: str
    my_qty: float = Field(gt=0)
    neighbours: list[float] = []


class ParchiIn(BaseModel):
    image_b64: str = Field(min_length=100, max_length=12_000_000)
    media_type: str = "image/jpeg"


def _check(commodity: str | None = None, district: str | None = None) -> None:
    if commodity is not None and commodity not in CROPS:
        raise HTTPException(400, f"Unknown commodity {commodity}")
    if district is not None and district not in DISTRICTS:
        raise HTTPException(400, f"Unknown district {district}")


def _clean(o):
    if isinstance(o, dict):
        return {k: _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v) for v in o]
    return nan_to_none(o)


@app.get("/api/meta")
def meta():
    m = store.metrics.get("horizons", {})
    present = set(store.panel.district.unique())
    return _clean({
        "circle": True, "data_end": str(store.data_end.date()), "live": store.live_status, "llm": advisor.llm_available(),
        "pulse": pulse.available(), "rows": int(len(store.panel)), "markets": int(store.panel.market.nunique()),
        "districts": [info(d) for d in DISTRICTS if d in present],
        "crops": [{"name": k, "hi": v["hi"], "emoji": v["emoji"], "has_msp": k in store.msp} for k, v in CROPS.items()],
        "vehicles": engine.VEHICLES, "stale_days": STALE_DAYS,
        "model": {h: {k: m.get(h, {}).get(k) for k in ("skill_vs_naive_pct", "p10_p90_coverage", "mae_naive_rs", "mae_model_rs")} for h in m},
        "opportunity": {c: {k: v[k] for k in ("median_gain_rs_q", "median_gain_pct", "share_home_is_best")}
                        for c, v in store.opportunity.get("by_crop", {}).items()},
    })


@app.post("/api/compare")
def compare(body: CompareIn):
    _check(body.commodity, body.home)
    return _clean(engine.compare(store, body.commodity, body.qty, body.home, engine.Costs(**body.costs.model_dump())))


@app.get("/api/hold")
def hold(commodity: str, market: str, qty: float = 50):
    _check(commodity)
    return _clean(engine.hold_or_sell(store, commodity, market, qty))


@app.post("/api/saath")
def saath(body: SaathIn):
    _check(body.commodity, body.home)
    _check(None, body.market_district)
    return engine.saath(body.commodity, body.market_district, body.home, body.my_qty, body.neighbours)


@app.get("/api/pulse")
def pulse_view(commodity: str, district: str):
    """District price history, per-mandi calibrated ranges, seasonality and arrival-surge context."""
    _check(commodity, district)
    hist = store.district_series(commodity, district, 180)
    m = store.markets(commodity)
    m = m[(m.district == district) & (m.age_days <= STALE_DAYS)]
    markets = []
    for r in m.itertuples():
        row = {"market": r.market, "price": round(float(r.price)), "level": round(float(r.level)), "date": str(r.date.date()),
               "arrival_x": round(float(np.exp(r.arr_ratio)), 2) if np.isfinite(r.arr_ratio) else None}
        for h in pulse.horizons():
            row[f"p{h}"] = [round(float(getattr(r, f"pulse_{h}_{k}"))) for k in ("lo", "mid", "hi")]
        markets.append(row)
    return _clean({
        "commodity": commodity, "district": info(district),
        "history": [{"date": str(r.date.date()), "price": round(float(r.price)), "arrival_t": round(float(r.arrival_t), 1)}
                    for r in hist.itertuples()],
        "markets": markets, "season": store.best_month(commodity), "tide": store.tide.get(commodity),
        "msp": engine.msp_info(store, commodity), "model": store.metrics.get("horizons", {}),
    })


@app.post("/api/ask")
def ask(body: AskIn):
    p = advisor.parse(body.text, body.home)
    if not p["commodity"]:
        return {"parsed": p, "need": "commodity", "reply": "Which crop are you selling? Potato, wheat, paddy, mustard, onion or tomato." if body.lang == "en"
                else "कौन सी फ़सल बेचनी है? आलू, गेहूं, धान, सरसों, प्याज़ या टमाटर?"}
    if not p["qty"]:
        return {"parsed": p, "need": "qty", "reply": f"How much {p['commodity'].lower()} do you have, in quintals or bags?" if body.lang == "en"
                else f"कितना {CROPS[p['commodity']]['hi']} है? क्विंटल या बोरी में बताइए।"}
    _check(p["commodity"], p["home"])
    cmp_ = engine.compare(store, p["commodity"], p["qty"], p["home"], engine.Costs(**body.costs.model_dump()))
    hold_ = (engine.hold_or_sell(store, p["commodity"], cmp_["best"]["market"], p["qty"]) if cmp_["best"]
             else {"verdict": "abstain", "reason": "no_data", "options": []})
    facts = {"compare": cmp_, "hold": hold_, "msp": engine.msp_info(store, p["commodity"])}
    reply, explainer = advisor.explain(facts, body.lang)
    QUERY_COUNTS[p["home"]] += 1
    QUERY_LOG.appendleft({"t": datetime.now().isoformat(timespec="seconds"), "district": p["home"],
                          "commodity": p["commodity"], "qty": p["qty"]})
    return _clean({"parsed": p, "reply": reply, "explainer": explainer, **facts})


@app.post("/api/parchi")
def parchi_read(body: ParchiIn):
    if not advisor.llm_available():
        raise HTTPException(503, "Reading slip photos needs Claude. Add ANTHROPIC_API_KEY to bhav/.env, or try the sample slip.")
    slip = parchi.read_slip(body.image_b64, body.media_type)
    if not slip:
        raise HTTPException(502, "Could not read the slip. Try a sharper, well-lit photo.")
    if not slip.get("legible"):
        return {"slip": slip, "flags": [], "verdict": "illegible"}
    return _clean(parchi.audit(store, slip))


@app.get("/api/parchi/sample")
def parchi_sample():
    return _clean({**parchi.audit(store, dict(parchi.SAMPLE)), "sample": True})


@app.get("/api/atlas")
def atlas():
    """Bhav Atlas: real district signals - mandis below MSP, arrival surges, price slides, farmer questions."""
    lat = store.latest.reset_index(drop=True)
    fresh = lat[lat.age_days <= STALE_DAYS]
    end = store.data_end
    p = store.panel
    week = p[p.date > end - pd.Timedelta(days=7)]
    arrivals = week.groupby("district").arrival_t.sum()
    out = []
    for d in DISTRICTS:
        f = fresh[fresh.district == d]
        if f.empty and d not in arrivals.index:
            continue
        signals, score = [], 0.0
        for crop, mspd in store.msp.items():
            g = f[f.commodity == crop]
            if len(g) == 0:
                continue
            below = g[g.level < mspd["price"]]
            if len(below):
                gap = float(((below.level - mspd["price"]) / mspd["price"]).median() * 100)
                share = len(below) / len(g)
                score += min(45, share * -gap * 3)
                signals.append({"type": "below_msp", "commodity": crop, "gap_pct": round(gap, 1),
                                "markets_below": int(len(below)), "markets": int(len(g)), "msp": mspd["price"]})
        for crop, g in f.groupby("commodity"):
            r7 = g.r7.median()
            if np.isfinite(r7) and r7 < -0.06:
                score += min(20, -r7 * 150)
                signals.append({"type": "price_drop", "commodity": crop, "change_pct": round(float((np.exp(r7) - 1) * 100), 1)})
            s = g[g.arr_ratio > engine.SURGE]
            if len(s):
                score += min(10, 4 * len(s))
                signals.append({"type": "surge", "commodity": crop, "markets": [str(x) for x in s.market[:3]],
                                "x": round(float(np.exp(s.arr_ratio.max())), 1)})
        q = QUERY_COUNTS.get(d, 0)
        score += min(15, q * 5)
        i = info(d)
        out.append({"district": d, "name": i["name"], "hi": i["hi"], "lat": i["lat"], "lon": i["lon"],
                    "score": round(min(100, score)), "arrivals_7d_t": round(float(arrivals.get(d, 0)), 0),
                    "queries": q, "signals": signals, "fresh_reports": int(len(f))})
    out.sort(key=lambda r: r["score"], reverse=True)
    actions = []
    for r in out:
        for s in r["signals"]:
            if s["type"] == "below_msp" and s["markets_below"] >= 1 and s["gap_pct"] < -3:
                actions.append({"district": r["name"], "kind": "procure", "commodity": s["commodity"],
                                "severity": round(-s["gap_pct"] * s["markets_below"] / s["markets"], 1),
                                "text_hi": f"{r['hi']}: {CROPS[s['commodity']]['hi']} {s['markets']} में से {s['markets_below']} मंडियों में MSP "
                                           f"(₹{s['msp']:,.0f}) से नीचे, औसतन {abs(s['gap_pct'])}% कम। यहाँ ख़रीद केंद्र पहले खोलें।",
                                "text": f"{s['commodity']} below MSP in {s['markets_below']}/{s['markets']} mandis of {r['name']} "
                                        f"(median {s['gap_pct']}% under ₹{s['msp']:,.0f}). Prioritise procurement centres here."})
    actions.sort(key=lambda a: -a["severity"])
    stale = lat[lat.age_days > STALE_DAYS].groupby("district").age_days.min()
    total_below = sum(1 for r in out for s in r["signals"] if s["type"] == "below_msp")
    return _clean({"data_end": str(end.date()), "districts": out, "actions": actions[:10],
                   "summary": {"districts": len(out), "below_msp_signals": total_below,
                               "surges": sum(1 for r in out for s in r["signals"] if s["type"] == "surge")},
                   "stale": [{"district": info(d)["name"], "days": int(v)} for d, v in stale.sort_values(ascending=False).head(8).items()],
                   "recent_queries": list(QUERY_LOG)[:15]})


class ChatIn(BaseModel):
    phone: str = Field("+910000000000", max_length=32)
    text: str = Field("", max_length=600)


@app.post("/api/chat")
def chat(body: ChatIn):
    """Same brain as the WhatsApp webhook - used by the in-app simulator."""
    reply = channels.handle_text(store, body.phone, body.text)
    return {"reply": reply, "profile": channels.profile(body.phone)}


def _xml(body: str) -> Response:
    return Response(body, media_type="application/xml")


@app.post("/whatsapp")
async def whatsapp(request: Request):
    """Twilio WhatsApp webhook: form fields From, Body -> TwiML reply, with a forwardable price card."""
    form = await twilio_form(request)
    meta: dict = {}
    reply = channels.handle_text(store, form.get("From", "unknown"), form.get("Body", ""), meta=meta)
    media = None
    if "card" in meta:
        crop, district, qty = meta["card"]
        media = f"{telephony.public_url(str(request.base_url))}/card/{district}/{crop}.png?qty={int(qty)}"
    return _xml(channels.twiml_message(reply, media))


@app.post("/ivr/voice")
async def ivr_voice(request: Request):
    """Twilio Voice webhook for an incoming call: greet and listen (Hindi speech)."""
    await twilio_form(request)
    return _xml(channels.twiml_voice_welcome(telephony.public_url(str(request.base_url))))


@app.post("/ivr/answer")
async def ivr_answer(request: Request):
    form = await twilio_form(request)
    return _xml(channels.twiml_voice_answer(store, form.get("From", "caller"), form.get("SpeechResult", ""),
                                            telephony.public_url(str(request.base_url))))


@app.post("/missed")
async def missed_call(request: Request, tasks: BackgroundTasks):
    """Missed-call line: reject (free for the farmer), then call back with today's price."""
    form = await twilio_form(request)
    phone = form.get("From", "")
    base = telephony.public_url(str(request.base_url))
    if phone and telephony.allow_callback(phone):
        tasks.add_task(telephony.call_back, phone, f"{base}/missed/answer")
    return _xml(channels.twiml_reject())


@app.post("/missed/answer")
async def missed_answer(request: Request):
    """TwiML for Bhav's call-back; Twilio sends the farmer's number as To."""
    form = await twilio_form(request)
    return _xml(channels.twiml_call_back(store, form.get("To", ""), telephony.public_url(str(request.base_url))))


@app.get("/card/{district}/{crop}.png")
def price_card(district: str, crop: str, qty: float = 50):
    """Bhav Card image (1080×1080 PNG) for WhatsApp; cached until the data changes."""
    _check(crop, district)
    qty = min(max(qty, 1), 2000)
    png = _card_png(district, crop, int(qty), str(store.data_end.date()), store.live_status.get("state", ""))
    return Response(png, media_type="image/png", headers={"Cache-Control": "public, max-age=1800"})


_card_cache: dict[tuple, bytes] = {}


def _card_png(district: str, crop: str, qty: int, data_end: str, _state: str) -> bytes:
    key = (district, crop, qty, data_end)
    if key not in _card_cache:
        if len(_card_cache) > 256:
            _card_cache.clear()
        cmp_ = engine.compare(store, crop, qty, district)
        footer = os.environ.get("BHAV_CARD_FOOTER", "WhatsApp पर पूछें: भाव")
        _card_cache[key] = card.render(_clean(cmp_), info(district)["hi"], footer)
    return _card_cache[key]


class LeadIn(BaseModel):
    kind: str = Field(pattern="^(storage|truck|fpo|government|partner)$")
    name: str = Field("", max_length=120)
    phone: str = Field(min_length=6, max_length=20)
    organisation: str = Field("", max_length=160)
    district: str = Field("", max_length=40)
    commodity: str = Field("", max_length=20)
    qty: float | None = Field(None, ge=0, le=100000)
    note: str = Field("", max_length=600)
    consent: bool = Field(description="Farmer/buyer agreed to be called about this request")


LEADS = Path(os.environ.get("BHAV_STATE_DIR") or STATIC.parent / "data") / "leads.jsonl"


@app.post("/api/leads")
def create_lead(body: LeadIn):
    """Requests that partners act on: storage + warehouse loan, a pooled truck, an FPO or government licence."""
    if not body.consent:
        raise HTTPException(400, "Consent is needed before anyone can call you.")
    import json
    LEADS.parent.mkdir(parents=True, exist_ok=True)
    with LEADS.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"t": datetime.now().isoformat(timespec="seconds"), **body.model_dump()}, ensure_ascii=False) + chr(10))
    return {"ok": True}


@app.get("/api/leads")
def list_leads(request: Request):
    """Admin export (JSON lines → list). Needs BHAV_ADMIN_TOKEN as a Bearer token."""
    import json
    token = os.environ.get("BHAV_ADMIN_TOKEN")
    if not token or request.headers.get("authorization") != f"Bearer {token}":
        raise HTTPException(401, "Admin token required")
    if not LEADS.exists():
        return []
    return [json.loads(line) for line in LEADS.read_text(encoding="utf-8").splitlines() if line.strip()]


@app.get("/business")
def business():
    return _legal("business.html")


@app.get("/healthz")
def healthz():
    return {"ok": True, "data_end": str(store.data_end.date()), "live": store.live_status,
            "llm": advisor.llm_available(), "telephony": telephony.configured()}


def _legal(name: str) -> Response:
    email = os.environ.get("BHAV_CONTACT_EMAIL", "")
    contact = (f'Write to <a href="mailto:{email}">{email}</a>.' if email
               else "Contact details will be published here before public launch.")
    html = (STATIC / name).read_text(encoding="utf-8").replace("{{CONTACT}}", contact)
    return Response(html, media_type="text/html")


@app.get("/privacy")
def privacy():
    return _legal("privacy.html")


@app.get("/terms")
def terms():
    return _legal("terms.html")


@app.get("/api/model")
def model_card():
    return _clean({"metrics": store.metrics, "tide": store.tide, "opportunity": store.opportunity,
                   "season": {c: store.best_month(c) for c in CROPS}})


app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")
