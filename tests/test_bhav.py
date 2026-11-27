"""Bhav tests: money maths, slip audit, parsing, channels, API. Run from bhav/:  python -m pytest -q"""
import os
import sys
from pathlib import Path

import pytest

os.environ["BHAV_DISABLE_LLM"] = "1"          # deterministic: rules + templates
os.environ["BHAV_AS_OF"] = "data"             # freshness relative to the newest report, not the wall clock
import tempfile  # noqa: E402
os.environ["BHAV_STATE_DIR"] = tempfile.mkdtemp(prefix="bhav-test-")   # never touch real farmer profiles
os.environ.pop("TWILIO_AUTH_TOKEN", None)
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import advisor, channels, engine, parchi  # noqa: E402
from app.store import Store  # noqa: E402


@pytest.fixture(scope="session")
def store():
    return Store()


@pytest.fixture(scope="session")
def client():
    from fastapi.testclient import TestClient
    from app.main import app
    return TestClient(app)


# ---------------------------------------------------------------- money engine
def test_transport_picks_cheapest_vehicle():
    t = engine.best_transport(60, 100)
    costs = []
    for v in engine.VEHICLES.values():
        trips = -(-60 // v["cap"])
        costs.append(trips * max(v["min"], v["per_km"] * 100))
    assert t["cost"] == round(min(costs))


def test_net_equals_gross_minus_every_cost(store):
    c = engine.compare(store, "Potato", 50, "Kannuj")
    assert c["rows"], "expected live mandi rows"
    for r in c["rows"]:
        assert r["net"] == pytest.approx(r["gross"] - r["transport"] - r["commission"] - r["mandi_fee"] - r["labour"], abs=2)


def test_best_is_highest_net_among_fresh(store):
    c = engine.compare(store, "Wheat", 40, "Bareilly")
    fresh = [r for r in c["rows"] if not r["stale"]]
    assert c["best"]["net"] == max(r["net"] for r in fresh)


def test_stale_reports_never_recommended(store):
    c = engine.compare(store, "Paddy", 30, "Hardoi")
    assert not c["best"]["stale"]


def test_hold_verdict_consistent_with_range(store):
    c = engine.compare(store, "Potato", 50, "Kannuj")
    h = engine.hold_or_sell(store, "Potato", c["best"]["market"], 50)
    if h["verdict"] == "hold":
        assert h["best"]["gain_low"] > 0
    if h["verdict"] == "sell":
        assert h["best"]["gain_high"] <= 0 or h["best"]["gain_per_qtl"] <= 0


def test_no_msp_for_potato_and_current_paddy_msp(store):
    assert engine.msp_info(store, "Potato")["has_msp"] is False
    m = engine.msp_info(store, "Paddy")
    assert m["price"] == 2441 and m["season"] == "KMS 2026-27"


def test_saath_pooling_never_costs_more(store):
    s = engine.saath("Potato", "Lucknow", "Kannuj", 12, [10, 8, 15])
    assert s["my_cost_pooled"] <= s["my_cost_alone"]
    assert s["village_saving"] >= 0


# ---------------------------------------------------------------- slip audit
def test_sample_slip_flags_weight_commission_and_rate(store):
    a = parchi.audit(store, dict(parchi.SAMPLE))
    text = " ".join(f["en"] for f in a["flags"])
    assert "Weight looks low" in text
    assert "Commission" in text
    assert a["verdict"] == "unfair"


def test_fair_slip_passes(store):
    slip = {**parchi.SAMPLE, "weight_quintal": 40.0, "rate_rs_per_quintal": None, "gross_amount": None, "net_paid": None,
            "deductions": [{"label": "fee", "kind": "mandi_fee", "amount": 100}]}
    a = parchi.audit(store, slip)
    assert not [f for f in a["flags"] if f["level"] == "high"]


# ---------------------------------------------------------------- language parsing
@pytest.mark.parametrize("text,crop,qty,home", [
    ("कन्नौज में 60 क्विंटल आलू है", "Potato", 60, "Kannuj"),
    ("Hardoi me 80 bori dhan hai", "Paddy", 32, "Hardoi"),
    ("bareilly 3 ton gehun", "Wheat", 30, "Bareilly"),
    ("आगरा से ४० क्विंटल प्याज़", "Onion", 40, "Agra"),
])
def test_rule_parser(text, crop, qty, home):
    p = advisor.parse_rules(text)
    assert (p["commodity"], p["qty"], p["home"]) == (crop, qty, home)


def test_answers_have_no_emoji_and_use_real_numbers(store):
    c = engine.compare(store, "Potato", 60, "Kannuj")
    h = engine.hold_or_sell(store, "Potato", c["best"]["market"], 60)
    f = {"compare": c, "hold": h, "msp": engine.msp_info(store, "Potato")}
    for text in (advisor.explain_template(f), advisor.explain_template_en(f)):
        assert advisor.inr(c["best"]["net"]) in text
        assert not any(0x1F300 <= ord(ch) <= 0x1FAFF for ch in text)


# ---------------------------------------------------------------- WhatsApp / IVR
def test_whatsapp_remembers_the_farmer(store, tmp_path, monkeypatch):
    monkeypatch.setattr(channels, "USERS", tmp_path / "users.json")
    phone = "whatsapp:+910000000001"
    assert "भाव" in channels.handle_text(store, phone, "नमस्ते")
    r1 = channels.handle_text(store, phone, "कन्नौज में 60 क्विंटल आलू")
    assert "₹" in r1 and "1." in r1
    r2 = channels.handle_text(store, phone, "भाव")          # next day: one word is enough
    assert r2.split("\n")[0] == r1.split("\n")[0]
    assert "Hello" in channels.handle_text(store, phone, "english")


def test_whatsapp_webhook_returns_twiml(client):
    r = client.post("/whatsapp", data={"From": "whatsapp:+910000000002", "Body": "Hardoi 80 bori dhan"})
    assert r.status_code == 200 and r.text.startswith("<?xml") and "<Message>" in r.text


def test_ivr_flow(client):
    r = client.post("/ivr/voice", data={"From": "+910000000003"})
    assert "<Gather" in r.text and 'language="hi-IN"' in r.text
    r = client.post("/ivr/answer", data={"From": "+910000000003", "SpeechResult": "कन्नौज में साठ क्विंटल आलू"})
    assert "<Say" in r.text


# ---------------------------------------------------------------- API smoke
@pytest.mark.parametrize("path", ["/api/meta", "/api/atlas", "/api/model", "/api/pulse?commodity=Potato&district=Agra", "/api/parchi/sample"])
def test_api_endpoints(client, path):
    assert client.get(path).status_code == 200


# ---------------------------------------------------------------- production surface
def test_price_card_is_a_png(client):
    r = client.get("/card/Kannuj/Potato.png?qty=50")
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert r.content[1:4] == b"PNG" and len(r.content) > 20_000
    assert client.get("/card/Nowhere/Potato.png").status_code == 400


def test_whatsapp_price_answer_carries_the_card(client):
    r = client.post("/whatsapp", data={"From": "whatsapp:+910000000001", "Body": "कन्नौज में 50 क्विंटल आलू"})
    assert "<Media>" in r.text and "/card/Kannuj/Potato.png" in r.text
    help_ = client.post("/whatsapp", data={"From": "whatsapp:+910000000002", "Body": "hello"})
    assert "<Media>" not in help_.text


def test_forget_deletes_the_profile(client):
    phone = "whatsapp:+910000000003"
    client.post("/whatsapp", data={"From": phone, "Body": "हरदोई 80 बोरी धान"})
    assert channels.profile(phone).get("crop") == "Paddy"
    client.post("/whatsapp", data={"From": phone, "Body": "हटाओ"})
    assert channels.profile(phone) == {}


def test_missed_call_is_rejected_and_called_back(client):
    r = client.post("/missed", data={"From": "+910000000004"})
    assert "<Reject" in r.text
    client.post("/whatsapp", data={"From": "+910000000004", "Body": "50 क्विंटल आलू कन्नौज"})
    back = client.post("/missed/answer", data={"To": "+910000000004"})
    assert "<Say" in back.text and "₹" in back.text


def test_twilio_signature_is_enforced_when_configured(client, monkeypatch):
    from app import telephony
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "secret")
    assert client.post("/whatsapp", data={"From": "x", "Body": "hello"}).status_code == 403
    url, params = "http://testserver/whatsapp", {"From": "x", "Body": "hello"}
    import base64, hashlib, hmac
    sig = base64.b64encode(hmac.new(b"secret", (url + "Bodyhello" + "Fromx").encode(), hashlib.sha1).digest()).decode()
    assert telephony.signature_ok(url, params, sig)
    assert client.post("/whatsapp", data=params, headers={"X-Twilio-Signature": sig}).status_code == 200


def test_health_and_legal_pages(client):
    h = client.get("/healthz").json()
    assert h["ok"] and h["data_end"]
    assert "Privacy" in client.get("/privacy").text and "{{CONTACT}}" not in client.get("/terms").text
