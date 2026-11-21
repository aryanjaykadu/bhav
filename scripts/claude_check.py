"""Smoke-test the Claude path on real data: parsing, Hindi advisory, and (optionally) slip reading.

Run from bhav/:  python scripts/claude_check.py [path/to/parchi.jpg]
"""
import base64
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.stdout.reconfigure(encoding="utf-8")
logging.basicConfig(level=logging.WARNING)

from app import advisor, engine, parchi  # noqa: E402
from app.store import Store  # noqa: E402

QUESTIONS = [
    "कन्नौज में 60 क्विंटल आलू है, आज बेचूँ या रुकूँ?",
    "Hardoi me 80 bori dhan hai, kahan bechu?",
    "bhaiya hamre lage 3 ton sarson ba, Bareilly ke paas, ka kari?",
    "आगरा से 40 क्विंटल प्याज़ बेचना है",
]

if not advisor.llm_available():
    sys.exit("No Anthropic credentials found. Put ANTHROPIC_API_KEY=... in bhav/.env and rerun.")

store = Store()
ok = True
for q in QUESTIONS:
    print("=" * 70, "\nQ:", q)
    rules = advisor.parse_rules(q)
    p = advisor.parse(q)
    print("rules :", {k: rules[k] for k in ("commodity", "qty", "home")})
    print("claude:", {k: p[k] for k in ("commodity", "qty", "home", "intent", "parser")})
    ok &= p["parser"] == "claude"
    if not (p["commodity"] and p["qty"]):
        continue
    cmp_ = engine.compare(store, p["commodity"], p["qty"], p["home"])
    hold = engine.hold_or_sell(store, p["commodity"], cmp_["best"]["market"], p["qty"]) if cmp_["best"] else {"verdict": "abstain"}
    text, how = advisor.explain({"compare": cmp_, "hold": hold, "msp": engine.msp_info(store, p["commodity"])})
    print(f"reply ({how}):\n{text}")
    ok &= how == "claude"

if len(sys.argv) > 1:
    img = Path(sys.argv[1])
    slip = parchi.read_slip(base64.b64encode(img.read_bytes()).decode(), "image/png" if img.suffix.lower() == ".png" else "image/jpeg")
    print("=" * 70, "\nPARCHI:", slip)
    if slip:
        print(parchi.audit(store, slip)["flags"])
    ok &= slip is not None

print("=" * 70)
print("ALL CLAUDE PATHS OK" if ok else "SOME CALLS FELL BACK - see warnings above")
