"""Twilio plumbing: request signatures, the missed-call line and outbound call-backs.

Missed-call line: the farmer rings Bhav's number and hangs up (or Bhav rejects the call, so the
farmer pays nothing). Bhav calls back within seconds and speaks today's best mandi for the crop,
quantity and district it remembers for that number; first-time callers are asked by voice.

Environment:
  TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN  — account credentials (also enable signature checks)
  TWILIO_NUMBER                          — the Bhav number calls are placed from (E.164)
  PUBLIC_URL                             — https URL Twilio reaches this server at
  BHAV_CALLBACKS_PER_DAY                 — call-backs per caller per day (default 5)
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import logging
import os
import threading
import time
from collections import defaultdict
from datetime import date

import httpx

log = logging.getLogger("bhav.telephony")

_calls: dict[tuple[str, str], int] = defaultdict(int)
_lock = threading.Lock()


def configured() -> bool:
    return all(os.environ.get(k) for k in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_NUMBER"))


def public_url(fallback: str) -> str:
    return (os.environ.get("PUBLIC_URL") or fallback).rstrip("/")


def signature_ok(url: str, params: dict[str, str], signature: str | None) -> bool:
    """Twilio request validation: HMAC-SHA1 over the full URL plus sorted POST params.
    Always true when no auth token is configured (local development and the simulator)."""
    token = os.environ.get("TWILIO_AUTH_TOKEN")
    if not token:
        return True
    if not signature:
        return False
    payload = url + "".join(k + params[k] for k in sorted(params))
    digest = base64.b64encode(hmac.new(token.encode(), payload.encode(), hashlib.sha1).digest()).decode()
    return hmac.compare_digest(digest, signature)


def allow_callback(phone: str) -> bool:
    """Cost guard: a few call-backs per number per day."""
    limit = int(os.environ.get("BHAV_CALLBACKS_PER_DAY", "5"))
    key = (phone, date.today().isoformat())
    with _lock:
        if _calls[key] >= limit:
            return False
        _calls[key] += 1
        return True


def call_back(phone: str, answer_url: str, delay_s: float = 4.0) -> None:
    """Place the outbound call a few seconds after the missed call (runs in a background task)."""
    if not configured():
        log.info("missed call from %s: Twilio not configured, no call-back", phone[-4:])
        return
    time.sleep(delay_s)
    sid, token = os.environ["TWILIO_ACCOUNT_SID"], os.environ["TWILIO_AUTH_TOKEN"]
    try:
        r = httpx.post(f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Calls.json",
                       data={"To": phone, "From": os.environ["TWILIO_NUMBER"], "Url": answer_url, "Method": "POST"},
                       auth=(sid, token), timeout=20)
        if r.status_code >= 300:
            log.warning("call-back to %s failed: %s %s", phone[-4:], r.status_code, r.text[:200])
    except httpx.HTTPError as e:
        log.warning("call-back to %s failed: %s", phone[-4:], e)
