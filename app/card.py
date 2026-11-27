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
# Devanagari and Latin come from separate Noto fonts on Linux; Windows' Nirmala covers both.
FONT_NAMES = {
    "bold": ["NotoSansDevanagari-Bold.ttf", "NotoSansDevanagari-ExtraBold.ttf", "Nirmala.ttc", "NirmalaB.ttf"],
    "regular": ["NotoSansDevanagari-Regular.ttf", "Nirmala.ttc", "NirmalaUI.ttf"],
    "latin-bold": ["NotoSans-Bold.ttf", "Nirmala.ttc", "segoeuib.ttf", "DejaVuSans-Bold.ttf"],
    "latin-regular": ["NotoSans-Regular.ttf", "Nirmala.ttc", "segoeui.ttf", "DejaVuSans.ttf"],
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
    index = 1 if kind.endswith("bold") and path.lower().endswith(".ttc") else 0   # Nirmala.ttc: 0 regular, 1 bold
    layout = ImageFont.Layout.RAQM if RAQM else ImageFont.Layout.BASIC
    return ImageFont.truetype(path, size, index=index, layout_engine=layout)


LATIN_ONLY = set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz·•()&")


def _runs(text: str) -> list[tuple[str, bool]]:
    """Split text into (run, is_devanagari). Latin letters and · need the Latin font; Devanagari needs
    the Devanagari font; digits, ₹, spaces and punctuation exist in both and join the run they sit in."""
    out: list[tuple[str, bool]] = []
    for ch in text:
        if "ऀ" <= ch <= "ॿ" or ch in "‌‍":
            deva = True
        elif ch in LATIN_ONLY:
            deva = False
        else:
            deva = out[-1][1] if out else True
        if out and out[-1][1] == deva:
            out[-1] = (out[-1][0] + ch, deva)
        else:
            out.append((ch, deva))
    return out


def _text(d: ImageDraw.ImageDraw, xy: tuple[float, float], text: str, weight: str, size: int, fill, anchor: str = "la") -> None:
    """Draw mixed Hindi/Latin text, each run in a font that has its glyphs. anchor: l/r/m + a/m."""
    runs = [(t, _font(weight if deva else f"latin-{weight}", size)) for t, deva in _runs(text)]
    width = sum(f.getlength(t) for t, f in runs)
    x, y = xy
    if anchor[0] == "r":
        x -= width
    elif anchor[0] == "m":
        x -= width / 2
    v = "s" if anchor[1] == "a" else "m"
    base = _font(weight, size)
    asc = base.getmetrics()[0]
    for t, f in runs:
        if v == "s":
            d.text((x, y + asc), t, font=f, fill=fill, anchor="ls")
        else:
            d.text((x, y), t, font=f, fill=fill, anchor="lm")
        x += f.getlength(t)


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

    _text(d, (pad, 74), "भाव", "bold", 76, ink)
    date = _hi_date(compare.get("data_end", ""))
    _text(d, (W - pad, 96), date, "regular", 34, soft, "ra")

    title = f"{CROPS[crop]['hi']} · {district_hi} के पास"
    _text(d, (pad, 214), title, "bold", 64, ink)
    sub = f"{int(compare['qty'])} क्विंटल पर, भाड़ा-आढ़त-शुल्क काटकर हाथ में"
    _text(d, (pad, 304), sub, "regular", 34, soft)

    rows = [r for r in compare["rows"] if not r.get("stale")][:3]
    y = 384
    for i, r in enumerate(rows):
        box = (pad - 24, y, W - pad + 24, y + 150)
        d.rounded_rectangle(box, radius=38, fill=(255, 255, 255, 60 if i == 0 else 34))
        cx, cy = pad + 34, y + 75
        d.ellipse((cx - 34, cy - 34, cx + 34, cy + 34), fill=(255, 255, 255, 110 if i == 0 else 60))
        _text(d, (cx, cy), str(i + 1), "bold", 40, ink, "mm")
        name = r["market"].replace(" APMC", "").replace("(Grain)", "").strip()
        _text(d, (pad + 96, y + 26), name, "bold", 44, ink)
        _text(d, (pad + 96, y + 86), f"{r['km']:g} km · मंडी भाव {_inr(r['price'])}", "regular", 30, soft)
        _text(d, (W - pad, y + 36), _inr(r["net_per_qtl"]), "bold", 56, ink, "ra")
        _text(d, (W - pad, y + 104), "हाथ में / क्विंटल", "regular", 26, soft, "ra")
        y += 170
    if not rows:
        _text(d, (pad, 470), "आज आसपास कोई ताज़ा भाव नहीं आया।", "bold", 44, ink)

    _text(d, (pad, H - 132), "Agmarknet के सरकारी भाव से", "regular", 30, soft)
    if footer:
        _text(d, (pad, H - 86), footer, "bold", 32, ink)

    out = io.BytesIO()
    img.save(out, "PNG", optimize=True)
    return out.getvalue()
