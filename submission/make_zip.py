"""Build the hackathon attachment: submission/Bhav_submission.zip (must stay under 20 MB).

Run from bhav/:  python submission/make_zip.py
"""
import io
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SUB = ROOT / "submission"
OUT = SUB / "Bhav_submission.zip"
LIMIT = 20 * 1024 * 1024

SOURCE_DIRS = ["app", "static", "ml", "collectors", "design", "tests", "scripts", "models", "data/processed",
               "mobile/src", "mobile/assets"]
SOURCE_FILES = ["README.md", "CONCEPT.md", "FORM_ANSWERS.md", "requirements.txt", "pytest.ini",
                "mobile/App.tsx", "mobile/index.ts", "mobile/app.json", "mobile/package.json", "mobile/tsconfig.json"]
SKIP = {"__pycache__", ".pytest_cache", "node_modules", "android", ".expo"}

README = """Bhav · भाव — hackathon submission
====================================

Open first:
  Bhav_onepager.pdf          two-page overview: the idea, the evidence, how it is built
  Bhav_android_demo.mp4      100-second screen recording of the Android app on live data
  architecture.png           system diagram
  screenshots/               web app (desktop, light + dark) and Android app
  FORM_ANSWERS.md            the five form answers

Source (runs locally):
  source/README.md           how to run the backend, web app and Android app
  source/app                 FastAPI backend: money engine, Pulse model, slip audit, Atlas, WhatsApp + IVR webhooks
  source/static              web app;  source/mobile  Expo (React Native) Android app
  source/ml, collectors      data pipeline and model training;  source/tests  22 automated tests

Data: Agmarknet (DMI), UPAG (DA&FW), data.gov.in — Government Open Data License – India.
"""


def add_tree(z, rel):
    base = ROOT / rel
    for p in sorted(base.rglob("*")):
        if p.is_file() and not (SKIP & set(p.parts)) and p.suffix not in {".pyc", ".log"}:
            z.write(p, "source/" + p.relative_to(ROOT).as_posix())


with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.writestr("README.txt", README)
    z.write(SUB / "Bhav_onepager.pdf", "Bhav_onepager.pdf")
    z.write(SUB / "Bhav_android_demo_720.mp4", "Bhav_android_demo.mp4")
    z.write(SUB / "architecture.png", "architecture.png")
    z.write(ROOT / "FORM_ANSWERS.md", "FORM_ANSWERS.md")
    for png in sorted((SUB / "screenshots").glob("*.png")):
        im = Image.open(png).convert("RGB")
        if im.width > 1600:
            im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=86, optimize=True, progressive=True)
        z.writestr(f"screenshots/{png.stem}.jpg", buf.getvalue())
    for d in SOURCE_DIRS:
        add_tree(z, d)
    for f in SOURCE_FILES:
        z.write(ROOT / f, "source/" + f)

size = OUT.stat().st_size
print(f"{OUT.name}: {size / 1024 / 1024:.2f} MB ({'OK' if size < LIMIT else 'TOO BIG'})")
with zipfile.ZipFile(OUT) as z:
    names = z.namelist()
    print(len(names), "files;", sum(n.startswith("source/") for n in names), "source files")
    assert not any(n.endswith(".env") or "channel_users" in n for n in names), "secret or personal file in zip"
