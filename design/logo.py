"""Bhav logo: a sunrise over a sown field, with the भ monogram.

Writes:
  design/brand/mark-1024.png         master app icon (squircle)
  mobile/assets/icon.png, android-icon-*.png, splash-icon.png, favicon.png
  static/brand/mark.svg, static/icon.svg (vector for the web)
Run from bhav/:  python design/logo.py
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "design" / "brand"
OUT.mkdir(parents=True, exist_ok=True)
FONT = "C:/Windows/Fonts/Nirmala.ttc"
SS = 4  # supersampling


def font(px):
    for i in (1, 0):
        try:
            f = ImageFont.truetype(FONT, px, index=i)
            if "Bold" in " ".join(f.getname()):
                return f
        except OSError:
            pass
    return ImageFont.truetype(FONT, px, index=0)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def gradient(w, h, stops, angle_deg=135):
    """Linear multi-stop gradient."""
    img = Image.new("RGB", (w, h))
    px = img.load()
    a = math.radians(angle_deg)
    dx, dy = math.cos(a), math.sin(a)
    proj = [x * dx + y * dy for x, y in ((0, 0), (w, 0), (0, h), (w, h))]
    lo, hi = min(proj), max(proj)
    cols = [(p, hexrgb(c)) for p, c in stops]
    for y in range(h):
        for x in range(w):
            t = ((x * dx + y * dy) - lo) / (hi - lo)
            for i in range(len(cols) - 1):
                if cols[i][0] <= t <= cols[i + 1][0]:
                    k = (t - cols[i][0]) / (cols[i + 1][0] - cols[i][0] or 1)
                    px[x, y] = lerp(cols[i][1], cols[i + 1][1], k)
                    break
            else:
                px[x, y] = cols[-1][1] if t > cols[-1][0] else cols[0][1]
    return img


def squircle_mask(s, r_frac=0.2237):
    m = Image.new("L", (s, s), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * r_frac), fill=255)
    return m


def horizon(s, x):
    """Top edge of the field: a gentle hill."""
    return s * (0.665 - 0.045 * math.sin(math.pi * x / s * 0.95 + 0.25))


def scene(s, with_glyph=True, glyph_scale=0.46):
    S = s * SS
    sky = gradient(S // 8, S // 8, [(0, "#FFD27A"), (0.5, "#FF9F45"), (1, "#F0603A")], 110).resize((S, S), Image.BICUBIC)
    img = sky.convert("RGBA")
    d = ImageDraw.Draw(img)
    # sun: soft glow + disc, sitting on the horizon to the right
    cx, cy, r = S * 0.70, S * 0.60, S * 0.165
    gm = Image.new("L", (S, S), 0)
    ImageDraw.Draw(gm).ellipse((cx - r * 2.0, cy - r * 2.0, cx + r * 2.0, cy + r * 2.0), fill=130)
    glow = Image.new("RGBA", (S, S), (255, 238, 196, 255))
    glow.putalpha(gm.filter(ImageFilter.GaussianBlur(S * 0.06)))
    img.alpha_composite(glow)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 244, 214, 255))
    # field
    field = gradient(S // 8, S // 8, [(0, "#3DBE6E"), (1, "#0F5E33")], 90).resize((S, S), Image.BICUBIC).convert("RGBA")
    fm = Image.new("L", (S, S), 0)
    pts = [(x, horizon(S, x)) for x in range(0, S + 1, S // 64)] + [(S, S), (0, S)]
    ImageDraw.Draw(fm).polygon(pts, fill=255)
    img.paste(field, (0, 0), fm)
    # furrows converging to a vanishing point under the sun (drawn on their own layer so alpha blends)
    fl = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fl)
    vx = S * 0.70
    vy = horizon(S, vx)
    for k in (-0.55, -0.15, 0.25, 0.65, 1.05):
        x0 = S * (0.5 + k * 0.95)
        steps = [(vx + (x0 - vx) * t, vy + (S - vy) * t) for t in [i / 30 for i in range(31)]]
        steps = [pt for pt in steps if pt[1] > horizon(S, pt[0]) + S * 0.004]
        if len(steps) > 1:
            fd.line(steps, fill=(255, 255, 255, 58), width=int(S * 0.008))
    img.alpha_composite(fl)
    if with_glyph:
        f = font(int(S * glyph_scale))
        g = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        gd = ImageDraw.Draw(g)
        bb = gd.textbbox((0, 0), "भ", font=f)
        w, h = bb[2] - bb[0], bb[3] - bb[1]
        x, y = S * 0.42 - w / 2 - bb[0], S * 0.47 - h / 2 - bb[1]
        sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((x, y + S * 0.012), "भ", font=f, fill=(90, 30, 0, 110))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(S * 0.012)))
        gd.text((x, y), "भ", font=f, fill=(255, 255, 255, 255))
        img.alpha_composite(g)
    return img


def icon(s=1024):
    S = s * SS
    img = scene(s)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(img, (0, 0), squircle_mask(S))
    return out.resize((s, s), Image.LANCZOS)


master = icon(1024)
master.save(OUT / "mark-1024.png")
M = ROOT / "mobile" / "assets"
master.convert("RGB").save(M / "icon.png") if False else Image.alpha_composite(Image.new("RGBA", master.size, (255, 255, 255, 0)), master).save(M / "icon.png")
# Android adaptive icon: full-bleed scene background + glyph-only foreground (inside the 66% safe zone)
S = 1024
bg = scene(S, with_glyph=False).resize((S, S), Image.LANCZOS)
bg.convert("RGB").save(M / "android-icon-background.png")
fg = Image.new("RGBA", (S * SS, S * SS), (0, 0, 0, 0))
f = font(int(S * SS * 0.40))
gd = ImageDraw.Draw(fg)
bb = gd.textbbox((0, 0), "भ", font=f)
x, y = S * SS * 0.46 - (bb[2] - bb[0]) / 2 - bb[0], S * SS * 0.47 - (bb[3] - bb[1]) / 2 - bb[1]
shadow = Image.new("RGBA", fg.size, (0, 0, 0, 0))
ImageDraw.Draw(shadow).text((x, y + S * SS * 0.01), "भ", font=f, fill=(90, 30, 0, 110))
fg.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(S * SS * 0.01)))
gd.text((x, y), "भ", font=f, fill=(255, 255, 255, 255))
fg.resize((S, S), Image.LANCZOS).save(M / "android-icon-foreground.png")
mono = Image.new("RGBA", (S * SS, S * SS), (0, 0, 0, 0))
ImageDraw.Draw(mono).text((x, y), "भ", font=f, fill=(255, 255, 255, 255))
mono.resize((S, S), Image.LANCZOS).save(M / "android-icon-monochrome.png")
icon(512).save(M / "splash-icon.png")
icon(64).save(M / "favicon.png")
print("logo rendered")
