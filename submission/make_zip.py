"""Build a compact evaluation kit from the Git checkout, with a self-contained demo."""
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
LIMIT = 20_000_000
OUT = ROOT / "build/Bhav-Evaluation.zip"
DIRECTORIES = (
    "app/", "static/", "ml/", "collectors/", "design/", "tests/", "scripts/",
    "models/", "data/processed/", "mobile/src/", "mobile/modules/", "mobile/assets/", "docs/", "ios/",
    ".github/workflows/",
)
FILES = {
    "README.md", "CONCEPT.md", "FORM_ANSWERS.md", "requirements.txt", "pytest.ini",
    "mobile/app.json", "mobile/package.json", "mobile/package-lock.json", "mobile/LICENSE",
    "mobile/metro.config.js", "mobile/tsconfig.json", "mobile/eslint.config.js",
    "Dockerfile", ".dockerignore", "render.yaml", "submission/JURY.md",
    "submission/README.md", "submission/make_zip.py",
}
EARLIER = ("Bhav_onepager.pdf", "Bhav_android_demo_720.mp4", "architecture.png")
GUIDE = """BHAV  /  भाव
What will I take home?

1. Extract this folder and open Bhav-Offline.html in a browser. No sign-in or install.
   In Farm Autopilot, choose Group and lower the bid to ₹810. Check the ₹815 counteroffer.
   Return Home.
2. Select Try ₹760. A ₹6,390 advantage becomes a ₹400 shortfall.
3. Set the loss limit to ₹1,250. See why 10 whole quintals fit all nine past examples.
4. In Village hub, exchange a bulletin QR, load the Kannauj road example, calculate shared freight and review it in the ledger.
   Android nearby sharing uses the same private village phrase on both phones.
5. In Farmer circle, start a new listing for 50 q of Kannauj potatoes at ₹800/q.
   Two example buyers cover 40 q for ₹32,575 before costs. Raise the price to ₹810.
6. Enter ₹9,900/q to see the unit warning.

The offline demo uses a 20 December 2026 snapshot. Examples are estimates.
Marketplace drafts stay on this device. For two-person testing see source/docs/CIRCLE.md.
The motor demo uses simulated signals. No machinery is needed.

Source and evidence     source/README.md
Evaluation guide        source/submission/README.md
Earlier materials       earlier/  (previous interface and data snapshot)
Full Git history        https://github.com/aryanjaykadu/bhav
"""


def main():
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    paths = sorted(x for x in tracked if x in FILES or x.startswith(DIRECTORIES))
    missing = FILES.difference(paths)
    if missing:
        raise RuntimeError(f"Missing project files: {sorted(missing)}")
    subprocess.run([sys.executable, "scripts/jury_demo.py"], cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory(dir=OUT.parent) as temp:
        draft = Path(temp) / OUT.name
        with zipfile.ZipFile(draft, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            z.writestr("START-HERE.txt", GUIDE)
            z.write(OUT.parent / "Bhav-Offline.html", "Bhav-Offline.html")
            for f in paths:
                p = ROOT / f
                if p.is_symlink() or p.name.startswith(".env") or p.suffix in {".pem", ".key", ".sqlite"}:
                    raise ValueError(f"Unexpected file: {f}")
                z.write(p, "source/" + f)
            for name in EARLIER:
                z.write(ROOT / "submission" / name, "earlier/" + name)
        with zipfile.ZipFile(draft) as z:
            if z.testzip() is not None or draft.stat().st_size >= LIMIT:
                raise ValueError("Archive failed integrity or 20 MB size check")
        draft.replace(OUT)
    print(f"{OUT.name} · {OUT.stat().st_size:,} bytes · {len(paths)} project files")


if __name__ == "__main__":
    main()
