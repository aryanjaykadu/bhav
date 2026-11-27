"""Bhav Card: a 1080×1080 price card for village WhatsApp groups.

Every WhatsApp answer carries one, so the farmer who asks can forward today's top three
mandis (money in hand, after freight and fees) to the whole group. Rendered with Pillow;
Devanagari needs Pillow's raqm layout (libraqm + fribidi, installed in the Docker image).
"""
from __future__ import annotations

import io
import os
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

from .crops import CROPS

W = H = 1080
# crop → (light, deep) from design/tokens.json
GRAD = {"Potato": ("#E39A5B", "#9A5320"), "Wheat": ("#F4C24A", "#B97A08"), "Paddy": ("#4CC97A", "#17703A"),
        "Mustard": ("#FFE15A", "#E0A800"), "Onion": ("#EE7FA2", "#9C2350"), "Tomato": ("#FF7B5C", "#B42614")}
INK = {"Mustard": (43, 33, 0)}

FONT_DIRS = [Path("/usr/share/fonts"), Path("C:/Windows/Fonts"), Path("/System/Library/Fonts")]
FONT_NAMES = {
    "bold": ["NotoSansDevanagari-Bold.ttf", "NotoSansDevanagari-ExtraBold.ttf", "Nirmala.ttc", "NirmalaB.ttf"],
    "regular": ["NotoSansDevanagari-Regular.ttf", "Nirmala.ttc", "NirmalaUI.ttf"],
}
RAQM = features.check("raqm")


@lru_cache(maxsize=None)
def _font_path(kind: str) -> str | None:
    env = os.environ.get(f"BHAV_FONT_{kind.upper()}")
    if env and Path(env).exists():
        return env
    for name in FONT_NAMES[kind]:
        for d in FONT_DIRS:
            if d.exists():
                hit = next(d.rglob(name), None)
                if hit:
                    return str(hit)
    return None


@lru_cache(maxsize=64)
def _font(kind: str, size: int) -> ImageFont.FreeTypeFont:
    path = _font_path(kind)
    if not path:
        return ImageFont.load_default(size)
    index = 1 if kind == "bold" and path.lower().endswith(".ttc") else 0   # Nirmala.ttc: 0 regular, 1 bold
    layout = ImageFont.Layout.RAQM if RAQM else ImageFont.Layout.BASIC
    return ImageFont.truetype(path, size, index=index, layout_engine=layout)


def _hex(c: str) -> tuple[int, int, int]:
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def _background(crop: str) -> Image.Image:
    a, b = (_hex(x) for x in GRAD.get(crop, GRAD["Potato"]))
    small = Image.new("RGB", (64, 64))
    px = small.load()
    for y in range(64):
        for x in range(64):
            t = min(1.0, (x + y) / 126)
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    img = small.resize((W, H), Image.BICUBIC)
    # Sunrise glow: blur only the mask, so the edge fades to the gradient instead of to black.
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).ellipse((W - 560, -300, W + 300, 540), fill=130)
    img.paste(Image.new("RGB", (W, H), (255, 226, 150)), (0, 0), mask.filter(ImageFilter.GaussianBlur(110)))
    return img


def _inr(v: float) -> str:
    v = int(round(v))
    s = str(abs(v))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        s = ",".join(parts) + "," + tail
    return ("-" if v < 0 else "") + "₹" + s


MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"]


def _hi_date(iso: str) -> str:
    try:
        y, m, dd = (int(x) for x in iso[:10].split("-"))
        return f"{dd} {MONTHS_HI[m - 1]} {y}"
    except (ValueError, IndexError):
        return iso


def render(compare: dict, district_hi: str, footer: str = "") -> bytes:
    """compare = engine.compare(...) output. Returns PNG bytes."""
    crop = compare["commodity"]
    ink = INK.get(crop, (255, 255, 255))
    soft = ink + (205,)
    img = _background(crop)
    d = ImageDraw.Draw(img, "RGBA")          # RGBA mode blends translucent fills over the gradient
    pad = 84

    d.text((pad, 74), "भाव", font=_font("bold", 76), fill=ink)
    date = _hi_date(compare.get("data_end", ""))
    d.text((W - pad, 96), date, font=_font("regular", 34), fill=soft, anchor="ra")

    title = f"{CROPS[crop]['hi']} · {district_hi} के पास"
    d.text((pad, 214), title, font=_font("bold", 64), fill=ink)
    sub = f"{int(compare['qty'])} क्विंटल पर, भाड़ा-आढ़त-शुल्क काटकर हाथ में"
    d.text((pad, 304), sub, font=_font("regular", 34), fill=soft)

    rows = [r for r in compare["rows"] if not r.get("stale")][:3]
    y = 384
    for i, r in enumerate(rows):
        box = (pad - 24, y, W - pad + 24, y + 150)
        d.rounded_rectangle(box, radius=38, fill=(255, 255, 255, 60 if i == 0 else 34))
        cx, cy = pad + 34, y + 75
        d.ellipse((cx - 34, cy - 34, cx + 34, cy + 34), fill=(255, 255, 255, 110 if i == 0 else 60))
        d.text((cx, cy), str(i + 1), font=_font("bold", 40), fill=ink, anchor="mm")
        name = r["market"].replace(" APMC", "").replace("(Grain)", "").strip()
        d.text((pad + 96, y + 26), name, font=_font("bold", 44), fill=ink)
        d.text((pad + 96, y + 86), f"{r['km']:g} km · मंडी भाव {_inr(r['price'])}", font=_font("regular", 30), fill=soft)
        d.text((W - pad, y + 36), _inr(r["net_per_qtl"]), font=_font("bold", 56), fill=ink, anchor="ra")
        d.text((W - pad, y + 104), "हाथ में / क्विंटल", font=_font("regular", 26), fill=soft, anchor="ra")
        y += 170
    if not rows:
        d.text((pad, 470), "आज आसपास कोई ताज़ा भाव नहीं आया।", font=_font("bold", 44), fill=ink)

    d.text((pad, H - 132), "Agmarknet के सरकारी भाव से", font=_font("regular", 30), fill=soft)
    if footer:
        d.text((pad, H - 86), footer, font=_font("bold", 32), fill=ink)

    out = io.BytesIO()
    img.save(out, "PNG", optimize=True)
    return out.getvalue()
