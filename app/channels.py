"""WhatsApp and IVR (phone call) channels — the way most UP farmers will actually reach Bhav.

* WhatsApp: Twilio-compatible webhook (POST /whatsapp, form fields From + Body) -> TwiML reply.
* IVR:      Twilio Voice webhooks (POST /ivr/voice, /ivr/answer). The caller speaks in Hindi;
            Twilio's speech recognition sends the text; Bhav answers in spoken Hindi.
* Simulator: POST /api/chat {phone, text} returns the same reply, for demos without an account.

Each phone number gets a small profile (district, crop, quantity, language), so a farmer can
just send "आज का भाव?" the next morning.
"""
from __future__ import annotations

import json
import os
import re
import threading
from pathlib import Path
from xml.sax.saxutils import escape

from . import advisor, engine
from .crops import CROPS
from .geo import info
from .store import Store

# Farmer profiles live outside the image in production (BHAV_STATE_DIR = a persistent disk).
USERS = Path(os.environ.get("BHAV_STATE_DIR") or Path(__file__).resolve().parent.parent / "data") / "channel_users.json"
_lock = threading.Lock()

HELP = {
    "hi": ("नमस्ते! मैं *भाव* हूँ 🌾\n"
           "अपनी फ़सल, मात्रा और ज़िला लिखिए या बोलिए, जैसे:\n"
           "• कन्नौज में 60 क्विंटल आलू\n• हरदोई 80 बोरी धान\n\n"
           "फिर कभी भी बस *भाव* लिखिए — आपकी फ़सल का आज का सबसे अच्छा दाम मिलेगा।\n"
           "English के लिए *english* लिखें।"),
    "en": ("Hello! I'm *Bhav* 🌾\n"
           "Send your crop, quantity and district, e.g.:\n"
           "• 60 quintal potato Kannauj\n• 80 bags paddy Hardoi\n\n"
           "After that just send *bhav* any time for today's best market.\n"
           "हिन्दी के लिए *hindi* लिखें।"),
}
GREETINGS = {"hi", "hello", "namaste", "नमस्ते", "help", "मदद", "start", "menu", "हेलो"}
REPEAT = {"bhav", "भाव", "aaj", "आज", "आज का भाव", "today", "price", "rate", "दाम"}
FORGET = {"delete", "stop", "forget", "हटाओ", "मिटाओ", "भूल जाओ", "बंद"}


def _load() -> dict:
    try:
        return json.loads(USERS.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def _save(users: dict) -> None:
    try:
        USERS.parent.mkdir(parents=True, exist_ok=True)
        USERS.write_text(json.dumps(users, ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError:
        pass


def _strip(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("‍", "")).strip()


def handle_text(store: Store, phone: str, text: str, voice: bool = False, meta: dict | None = None) -> str:
    """One farmer message in -> one reply out. Pure function of (profile, text, data).
    When the reply is a price answer, meta["card"] gets (crop, district, qty) for the share card."""
    text = _strip(text or "")
    with _lock:
        users = _load()
        prof = users.get(phone, {"lang": "hi"})
    lang = prof.get("lang", "hi")
    low = text.lower()

    if low in FORGET:
        with _lock:
            users = _load()
            users.pop(phone, None)
            _save(users)
        return ("आपकी जानकारी हटा दी गई। फिर से शुरू करने के लिए कभी भी *नमस्ते* लिखें।" if lang != "en"
                else "Your details are deleted. Send *hello* any time to start again.")
    if low in {"english", "eng", "angrezi"}:
        prof["lang"] = "en"
        reply = HELP["en"]
    elif low in {"hindi", "हिंदी", "हिन्दी"}:
        prof["lang"] = "hi"
        reply = HELP["hi"]
    elif not text or low in GREETINGS:
        reply = HELP[lang]
    else:
        p = advisor.parse(text, prof.get("district") or "Kannuj")
        crop = p["commodity"] or (prof.get("crop") if low in REPEAT or not p["commodity"] else None)
        qty = p["qty"] or prof.get("qty")
        home = p["home"] if p.get("home_given") else (prof.get("district") or p["home"])
        if not crop:
            reply = ("कौन सी फ़सल? आलू, गेहूं, धान, सरसों, प्याज़ या टमाटर।" if lang != "en"
                     else "Which crop? Potato, wheat, paddy, mustard, onion or tomato.")
        elif not qty:
            prof.update(crop=crop, district=home)
            reply = (f"कितना {CROPS[crop]['hi']} है? जैसे: 50 क्विंटल या 100 बोरी।" if lang != "en"
                     else f"How much {crop.lower()}? e.g. 50 quintal or 100 bags.")
        else:
            prof.update(crop=crop, qty=qty, district=home)
            cmp_ = engine.compare(store, crop, qty, home)
            hold = (engine.hold_or_sell(store, crop, cmp_["best"]["market"], qty) if cmp_["best"]
                    else {"verdict": "abstain", "options": []})
            msp = engine.msp_info(store, crop)
            reply, _ = advisor.explain({"compare": cmp_, "hold": hold, "msp": msp}, lang)
            if meta is not None and cmp_["best"]:
                meta["card"] = (crop, home, qty)
            if not voice and cmp_["best"]:
                top = [r for r in cmp_["rows"] if not r["stale"]][:3]
                head = "आसपास की 3 सबसे अच्छी मंडियाँ (हाथ में):" if lang != "en" else "Top 3 nearby markets (in hand):"
                lines = [f"{i + 1}. {r['market'].replace(' APMC', '')} · {r['km']:g} km · {advisor.inr(r['net'])}" for i, r in enumerate(top)]
                tail = ("दोबारा देखने के लिए बस *भाव* लिखें।" if lang != "en" else "Send *bhav* any time to check again.")
                reply = f"{reply}\n\n{head}\n" + "\n".join(lines) + f"\n\n{tail}"
    with _lock:
        users = _load()
        users[phone] = prof
        _save(users)
    return reply


# ---------------------------------------------------------------- TwiML
def twiml_message(text: str, media: str | None = None) -> str:
    body = f"<Body>{escape(text)}</Body>" + (f"<Media>{escape(media)}</Media>" if media else "")
    return f'<?xml version="1.0" encoding="UTF-8"?><Response><Message>{body}</Message></Response>'


def _say(text: str, lang: str) -> str:
    voice, code = ("Polly.Aditi", "hi-IN") if lang != "en" else ("Polly.Aditi", "en-IN")
    clean = re.sub(r"[*•🌾]", "", text)
    return f'<Say voice="{voice}" language="{code}">{escape(clean)}</Say>'


def twiml_voice_welcome(base: str) -> str:
    return ('<?xml version="1.0" encoding="UTF-8"?><Response>'
            f'<Gather input="speech" language="hi-IN" speechTimeout="auto" action="{base}/ivr/answer" method="POST">'
            + _say("नमस्ते, भाव में आपका स्वागत है। अपनी फ़सल, कितनी मात्रा, और अपना ज़िला बोलिए। जैसे — कन्नौज में साठ क्विंटल आलू।", "hi")
            + '</Gather>' + _say("कोई आवाज़ नहीं आई। फिर से कॉल करें।", "hi") + '</Response>')


def twiml_voice_answer(store: Store, phone: str, speech: str, base: str) -> str:
    reply = handle_text(store, phone, speech, voice=True)
    lang = _load().get(phone, {}).get("lang", "hi")
    return ('<?xml version="1.0" encoding="UTF-8"?><Response>' + _say(reply, lang)
            + f'<Gather input="speech" language="hi-IN" speechTimeout="auto" action="{base}/ivr/answer" method="POST">'
            + _say("कोई और सवाल हो तो बोलिए। नहीं तो फ़ोन रख सकते हैं।", "hi") + '</Gather></Response>')


def profile(phone: str) -> dict:
    p = _load().get(phone, {})
    if p.get("district"):
        p["district_hi"] = info(p["district"])["hi"]
    return p


# ---------------------------------------------------------------- missed-call line
def twiml_reject() -> str:
    """Reject the incoming call as busy: the farmer is not charged; Bhav calls back."""
    return '<?xml version="1.0" encoding="UTF-8"?><Response><Reject reason="busy"/></Response>'


def twiml_call_back(store: Store, phone: str, base: str) -> str:
    """What the farmer hears when Bhav calls back: today's answer for their saved crop, or a question."""
    prof = _load().get(phone, {})
    if not (prof.get("crop") and prof.get("qty")):
        return twiml_voice_welcome(base)
    reply = handle_text(store, phone, "भाव", voice=True)
    lang = prof.get("lang", "hi")
    return ('<?xml version="1.0" encoding="UTF-8"?><Response>'
            + _say("नमस्ते, भाव से बोल रहे हैं।" if lang != "en" else "Hello, this is Bhav.", lang)
            + _say(reply, lang)
            + f'<Gather input="speech" language="hi-IN" speechTimeout="auto" action="{base}/ivr/answer" method="POST">'
            + _say("कोई और फ़सल या सवाल हो तो बोलिए।" if lang != "en" else "Ask about another crop, or hang up.", lang)
            + '</Gather></Response>')
