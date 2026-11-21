"""Language layer: understand the farmer, explain computed answers, read slip photos.

Claude (claude-opus-5-5) is used when credentials exist (ANTHROPIC_API_KEY in env or bhav/.env,
or an `ant auth login` profile). Every number Claude sees was computed by engine.py, and
Claude is instructed to use only those. Without credentials, rules + Hindi templates run.
"""
from __future__ import annotations

import json
import logging
import os
import re
from pathlib import Path

from .crops import CROPS, find_crop
from .geo import DISTRICTS, find, info

log = logging.getLogger("bhav.advisor")
MODEL = "claude-opus-5-5"
FALLBACK_BETA = "server-side-fallback-2026-07-01"


def _has_credentials() -> bool:
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"):
        return True
    cfg = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config")) / "anthropic"
    return cfg.exists()


try:
    import anthropic
    _client = (anthropic.Anthropic()
               if os.environ.get("BHAV_DISABLE_LLM") != "1" and _has_credentials() else None)
except Exception:
    _client = None


def llm_available() -> bool:
    return _client is not None


def _disable() -> None:
    global _client
    _client = None


def _call(system: str, content, *, json_schema: dict | None = None, max_tokens: int = 2000, effort: str = "low") -> str | None:
    if not _client:
        return None
    output_config: dict = {"effort": effort}
    if json_schema:
        output_config["format"] = {"type": "json_schema", "schema": json_schema}
    try:
        resp = _client.beta.messages.create(
            model=MODEL, max_tokens=max_tokens, betas=[FALLBACK_BETA], fallbacks="default",
            output_config=output_config, system=system, messages=[{"role": "user", "content": content}],
        )
    except anthropic.AuthenticationError as e:
        log.warning("Claude auth failed, using offline rules from now on: %s", e)
        _disable()
        return None
    except anthropic.APIStatusError as e:
        log.warning("Claude API error %s: %s", e.status_code, e.message)
        return None
    except anthropic.APIConnectionError as e:
        log.warning("Claude unreachable: %s", e)
        return None
    except anthropic.AnthropicError as e:
        log.warning("Claude client error, using offline rules: %s", e)
        _disable()
        return None
    if resp.stop_reason == "refusal":
        log.warning("Claude declined the request; using fallback")
        return None
    return "".join(b.text for b in resp.content if b.type == "text") or None


def call_claude_vision(system: str, image_b64: str, media_type: str, schema: dict) -> str | None:
    content = [{"type": "image", "source": {"type": "base64", "media_type": media_type, "data": image_b64}},
               {"type": "text", "text": "Read this mandi sale slip."}]
    return _call(system, content, json_schema=schema, max_tokens=4000, effort="medium")


# ------------------------------------------------------------------ parsing
_QTY = [
    (r"(\d+(?:\.\d+)?)\s*(?:quintal|quintals|qtl|q\b|kuntal|kwintal|क्विंटल|कुंतल|कुन्तल)", 1.0),
    (r"(\d+(?:\.\d+)?)\s*(?:ton|tonne|tonnes|टन)", 10.0),
    (r"(\d+(?:\.\d+)?)\s*(?:kg|kilo|किलो)", 0.01),
]
_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def parse_rules(text: str, default_home: str = "Kannuj") -> dict:
    t = text.translate(_DIGITS).lower()
    crop = find_crop(text)
    qty = None
    for pat, mult in _QTY:
        if m := re.search(pat, t):
            qty = round(float(m.group(1)) * mult, 2)
            break
    if qty is None and (m := re.search(r"(\d+(?:\.\d+)?)\s*(?:bori|bora|bag|bags|बोरी|बोरा|katta|कट्टा)", t)):
        qty = round(float(m.group(1)) * (CROPS[crop]["bag_kg"] if crop else 50) / 100, 2)
    if qty is None and (m := re.search(r"\b(\d{1,4})\b", t)):
        qty = float(m.group(1))
    home = find(text)
    hold = any(w in t for w in ["ruk", "wait", "hold", "store", "रुक", "रोक", "स्टोर", "इंतज़ार", "इंतजार", "baad"])
    return {"commodity": crop, "qty": qty, "home": home or default_home, "home_given": home is not None,
            "intent": "hold" if hold else "sell", "parser": "rules"}


_PARSE_SCHEMA = {
    "type": "object",
    "properties": {
        "commodity": {"type": ["string", "null"], "enum": [*CROPS.keys(), None]},
        "qty_quintal": {"type": ["number", "null"]},
        "district": {"type": ["string", "null"], "enum": [*DISTRICTS.keys(), None]},
        "intent": {"type": "string", "enum": ["sell", "hold", "parchi", "msp", "other"]},
    },
    "required": ["commodity", "qty_quintal", "district", "intent"],
    "additionalProperties": False,
}


def parse(text: str, default_home: str = "Kannuj") -> dict:
    base = parse_rules(text, default_home)
    out = _call(
        "Extract fields from an Uttar Pradesh farmer's message (Hindi, Hinglish, Awadhi, Bhojpuri, Braj or English). "
        "Crops: aloo=Potato, gehun=Wheat, dhan=Paddy, sarson=Mustard, pyaz=Onion, tamatar=Tomato. "
        "Quantity in quintals: 1 bori/katta = 50 kg = 0.5 q (paddy bori 40 kg), 1 ton = 10 q, 100 kg = 1 q. "
        "district must be one of the enum values (Agmarknet spellings, e.g. Kannauj -> 'Kannuj', Farrukhabad -> 'Farukhabad'). "
        "intent: hold if asking about waiting/storing, msp if asking about MSP/sarkari kharid, parchi if about a sale slip.",
        text, json_schema=_PARSE_SCHEMA, max_tokens=1500)
    if not out:
        return base
    try:
        p = json.loads(out)
    except json.JSONDecodeError:
        return base
    return {"commodity": p.get("commodity") or base["commodity"], "qty": p.get("qty_quintal") or base["qty"],
            "home": p.get("district") or base["home"], "home_given": bool(p.get("district")) or base["home_given"],
            "intent": p.get("intent") or base["intent"], "parser": "claude"}


# ------------------------------------------------------------------ explaining
def inr(n: float) -> str:
    n = int(round(n))
    s = str(abs(n))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        head = ",".join([head[max(0, i - 2):i] for i in range(len(head), 0, -2)][::-1])
        s = f"{head},{tail}"
    return ("-" if n < 0 else "") + "₹" + s


_MON_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"]
_MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def nice_date(iso: str, lang: str = "hi") -> str:
    try:
        y, m, d = (int(x) for x in str(iso)[:10].split("-"))
    except ValueError:
        return str(iso)
    return f"{d} {(_MON_EN if lang == 'en' else _MON_HI)[m - 1]}"


def explain_template(f: dict) -> str:
    """Hindi answer without emoji: short sentences, the key numbers marked *like this*."""
    c, h, msp = f["compare"], f["hold"], f["msp"]
    crop = c["commodity_hi"]
    best = c["best"]
    if not best:
        return (f"{c['home_hi']} के 160 km के अंदर {crop} का ताज़ा दाम नहीं मिला। "
                "पुराने आँकड़ों पर सलाह देना ठीक नहीं — कल फिर देखिए।")
    m = best["market"].replace(" APMC", "")
    L = [f"{c['qty']:g} क्विंटल {crop} के लिए सबसे अच्छी मंडी *{m}* है, {best['district_hi']} में, {best['km']:g} km दूर।",
         f"वहाँ दाम {inr(best['price'])} प्रति क्विंटल है ({nice_date(best['price_date'])} का भाव)। भाड़ा, आढ़त और मंडी शुल्क काटकर हाथ में करीब *{inr(best['net'])}* आएँगे।"]
    if c["gain_vs_home"] > 0 and c["baseline"]["market"] != best["market"]:
        L.append(f"यह अपने ज़िले की मंडी ({c['baseline']['market'].replace(' APMC', '')}) से {inr(c['gain_vs_home'])} ज़्यादा है।")
    if best.get("surge"):
        L.append(f"ध्यान दें: आज वहाँ आवक सामान्य से {best['arrival_x']} गुना है, दाम दब सकता है।")
    v, b = h.get("verdict"), h.get("best")
    if v == "hold" and b:
        L.append(f"{b['days']} दिन रुकने पर {h['storage_hi']} का खर्च काटकर भी फ़ायदा दिखता है।")
    elif v == "sell":
        L.append(f"रुकने से फ़ायदा नहीं दिखता — {h['storage_hi']} का खर्च ज़्यादा पड़ेगा। आज बेचना ठीक है।")
    elif v == "split" and b:
        L.append(f"आगे दाम {inr(b['low'])} से {inr(b['high'])} के बीच कहीं भी जा सकता है, इसलिए आधा आज बेचें, आधा रोकें।")
    else:
        L.append("रुकने या बेचने पर पक्की सलाह के लिए ताज़ा आँकड़े कम हैं।")
    if msp["has_msp"]:
        if best["price"] < msp["price"]:
            L.append(f"सरकारी समर्थन मूल्य {inr(msp['price'])} है, बाज़ार उससे नीचे है — सरकारी केंद्र पर बेचना बेहतर हो सकता है।")
        else:
            L.append(f"सरकारी समर्थन मूल्य {inr(msp['price'])} है ({msp['season']})।")
    else:
        L.append(f"{crop} का कोई समर्थन मूल्य नहीं है, इसलिए सही मंडी चुनना ही असली बचत है।")
    return "\n".join(L)


def explain_template_en(f: dict) -> str:
    c, h, msp = f["compare"], f["hold"], f["msp"]
    crop = c["commodity"].lower()
    best = c["best"]
    if not best:
        return f"No recent {crop} prices within 160 km of {c['home_name']}. Bhav won't advise on old data. Check again tomorrow."
    m = best["market"].replace(" APMC", "")
    L = [f"For {c['qty']:g} quintal of {crop}, your best market is *{m}* in {best['district_name']}, {best['km']:g} km away.",
         f"It's paying {inr(best['price'])} a quintal (as of {nice_date(best['price_date'], 'en')}). After freight, commission and fees you'd take home about *{inr(best['net'])}*."]
    if c["gain_vs_home"] > 0 and c["baseline"]["market"] != best["market"]:
        L.append(f"That's {inr(c['gain_vs_home'])} more than {c['baseline']['market'].replace(' APMC', '')} in your district.")
    if best.get("surge"):
        L.append(f"Heads up: arrivals there are {best['arrival_x']}x normal today, so prices may dip.")
    v, b = h.get("verdict"), h.get("best")
    if v == "hold" and b:
        L.append(f"Holding {b['days']} days looks worth it even after {h['storage']} costs.")
    elif v == "sell":
        L.append(f"Holding isn't likely to pay; {h['storage']} would cost more. Selling today makes sense.")
    elif v == "split" and b:
        L.append(f"Prices could land anywhere from {inr(b['low'])} to {inr(b['high'])}, so consider selling half now and holding half.")
    else:
        L.append("There isn't enough recent data to advise on holding.")
    if msp["has_msp"]:
        if best["price"] < msp["price"]:
            L.append(f"The support price is {inr(msp['price'])} and the market is below it, so a government centre may pay more.")
        else:
            L.append(f"The support price is {inr(msp['price'])} ({msp['season']}).")
    else:
        L.append(f"There's no support price for {crop}, so choosing the right market is where the money is.")
    return "\n".join(L)


LANG_PROMPT = {
    "hi": "simple spoken Hindi (Devanagari script)",
    "en": "plain, warm English",
    "bho": "simple spoken Bhojpuri as used in eastern Uttar Pradesh (Devanagari script)",
    "awa": "simple spoken Awadhi as used around Lucknow and Ayodhya (Devanagari script)",
}


def explain(f: dict, lang: str = "hi") -> tuple[str, str]:
    tpl = explain_template_en(f) if lang == "en" else explain_template(f)
    c = f["compare"]
    if not c["best"]:
        return tpl, "template"
    keep = ("market", "district_name", "district_hi", "km", "price", "price_date", "net", "net_per_qtl", "transport", "surge", "arrival_x")
    slim = {
        "crop": c["commodity"], "crop_hi": c["commodity_hi"], "qty_quintal": c["qty"], "farmer_district": c["home_name"],
        "best": {k: c["best"].get(k) for k in keep},
        "home_district_option": {k: c["baseline"].get(k) for k in keep} if c["baseline"] else None,
        "extra_money_vs_home": c["gain_vs_home"],
        "hold": {k: f["hold"].get(k) for k in ("verdict", "best", "reason", "storage", "storage_hi")},
        "msp": f["msp"],
    }
    out = _call(
        f"You are Bhav, a trusted market advisor for small farmers in Uttar Pradesh. Reply in {LANG_PROMPT.get(lang, LANG_PROMPT['hi'])}, "
        "the way a respected, experienced neighbour would talk: at most 85 words, 4-6 short sentences, one idea per line. "
        "Use ONLY numbers present in the JSON - never invent, round differently or recompute prices. Mention the price date. "
        "If hold.verdict is 'split' say the future price is uncertain and suggest selling part now. If 'abstain', say data is too thin. "
        "If best.surge is true, warn that arrivals are high today. If msp.has_msp is false say plainly this crop has no support price. "
        "If msp exists and best.price is below msp.price, say a government procurement centre may pay more. Use the rupee sign with Indian digit grouping. "
        "Mark the one or two most important numbers with *asterisks*. No emoji, no headers, no lists, no mention of AI or models.",
        json.dumps(slim, ensure_ascii=False, default=str), max_tokens=2500)
    return (out, "claude") if out else (tpl, "template")


def district_label(key: str) -> str:
    return info(key)["hi"]
