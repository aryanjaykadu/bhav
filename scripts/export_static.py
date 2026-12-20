"""Export the web app as a static site (GitHub Pages) with every answer pre-computed by the real engine.

Run from bhav/:  BHAV_DISABLE_LLM=1 python scripts/export_static.py [out_dir]
Writes build/site/ : the web app + data/*.json. Free-text questions, the WhatsApp simulator and truck
pooling work in the browser (js/static-api.js); slip photos, Claude answers and phone channels need the server.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import sys
from pathlib import Path

os.environ.setdefault("BHAV_DISABLE_LLM", "1")
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app import advisor, engine, main  # noqa: E402
from app.channels import HELP  # noqa: E402
from app.crops import CROPS  # noqa: E402
from app.geo import DISTRICTS, INTRA_DISTRICT_KM, ROAD_FACTOR  # noqa: E402

QTYS = [25, 50, 100, 200]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "build" / "site"
store, clean = main.store, main._clean


def slug(s: str) -> str:
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", s.lower()))


def dump(rel: str, obj) -> None:
    p = OUT / "data" / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(clean(obj), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def wa_text(reply: str, cmp_: dict, lang: str) -> str:
    """Same layout as app/channels.handle_text for a price answer."""
    if not cmp_["best"]:
        return reply
    top = [r for r in cmp_["rows"] if not r["stale"]][:3]
    head = "आसपास की 3 सबसे अच्छी मंडियाँ (हाथ में):" if lang != "en" else "Top 3 nearby markets (in hand):"
    lines = [f"{i + 1}. {r['market'].replace(' APMC', '')} · {r['km']:g} km · {advisor.inr(r['net'])}" for i, r in enumerate(top)]
    tail = "दोबारा देखने के लिए बस *भाव* लिखें।" if lang != "en" else "Send *bhav* any time to check again."
    return f"{reply}\n\n{head}\n" + "\n".join(lines) + f"\n\n{tail}"


def main_export() -> None:
    print("refreshing live Agmarknet data…")
    store.refresh_live()
    print("data up to", store.data_end.date())
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ROOT / "static", OUT)

    meta = main.meta()
    meta["circle"] = False
    dump("meta.json", meta)
    dump("atlas.json", main.atlas())
    dump("model.json", main.model_card())
    dump("parchi_sample.json", main.parchi_sample())
    present = [d["key"] for d in meta["districts"]]
    dump("extra.json", {
        "intra_km": INTRA_DISTRICT_KM, "road_factor": ROAD_FACTOR, "vehicles": engine.VEHICLES,
        "coords": {k: [v[2], v[3]] for k, v in DISTRICTS.items()},
        "district_names": {k: list({k.split("(")[0].strip(), v[0], v[1]}) for k, v in DISTRICTS.items() if k in present},
        "aliases": {k: v["aliases"] for k, v in CROPS.items()},
        "bag_kg": {k: v["bag_kg"] for k, v in CROPS.items()}, "help": HELP,
    })

    holds = 0
    for crop in CROPS:
        msp = engine.msp_info(store, crop)
        for d in present:
            try:
                dump(f"pulse/{d}_{crop}.json", main.pulse_view(crop, d))
            except Exception as e:  # a district with no history for this crop
                print("  pulse skip", d, crop, e)
            for q in QTYS:
                cmp_ = engine.compare(store, crop, q, d)
                best = cmp_["best"]
                hold = engine.hold_or_sell(store, crop, best["market"], q) if best else {"verdict": "abstain", "reason": "no_data", "options": []}
                facts = clean({"compare": cmp_, "hold": hold, "msp": msp})
                hi, _ = advisor.explain(facts, "hi")
                en, _ = advisor.explain(facts, "en")
                dump(f"compare/{d}_{crop}_{q}.json", {**facts, "reply_hi": hi, "reply_en": en,
                                                      "wa_hi": wa_text(hi, facts["compare"], "hi"),
                                                      "wa_en": wa_text(en, facts["compare"], "en"), "explainer": "template"})
                for r in cmp_["rows"]:
                    hp = OUT / "data" / "hold" / f"{crop}_{slug(r['market'])}_{q}.json"
                    if not hp.exists():
                        dump(f"hold/{crop}_{slug(r['market'])}_{q}.json", engine.hold_or_sell(store, crop, r["market"], q))
                        holds += 1
        print(f"  {crop} done")

    # Make the copied app work from a sub-path and from files instead of the server.
    shutil.copy(ROOT / "scripts" / "static_api.js", OUT / "js" / "static-api.js")
    app = (OUT / "js" / "app.js").read_text(encoding="utf-8")
    old = 'async function api(path, body) {\n  const r = await fetch(path'
    assert old in app, "app.js api() changed; update export_static.py"
    app = 'import { staticApi } from "./static-api.js";\n' + app.replace(old, 'async function api(path, body) {\n  return staticApi(path, body);\n  const r = await fetch(path', 1)
    (OUT / "js" / "app.js").write_text(app, encoding="utf-8")
    for f in OUT.rglob("*"):
        if f.suffix in {".html", ".js", ".css"}:
            s = f.read_text(encoding="utf-8")
            s2 = (s.replace('"/static/', '"./').replace("'/static/", "'./").replace("url(/static/", "url(./")
                   .replace('href="/privacy"', 'href="privacy.html"').replace('href="/terms"', 'href="terms.html"')
                   .replace('href="/"', 'href="./"'))
            s2 = s2.replace("{{CONTACT}}", "Contact details will be published here before public launch.")
            if s2 != s:
                f.write_text(s2, encoding="utf-8")
    idx = OUT / "index.html"
    banner = (f'<div style="margin:0 auto 120px;'
              f'font:12px/1.3 system-ui,sans-serif;background:rgba(0,0,0,.72);color:#fff;padding:6px 12px;border-radius:99px;'
              f'pointer-events:none;max-width:92vw;width:max-content;text-align:center">Live demo · Agmarknet data to {store.data_end.date():%d %b %Y} · '
              f'slip photos and WhatsApp/phone run on the server</div>')
    idx.write_text(idx.read_text(encoding="utf-8").replace("</body>", banner + "</body>"), encoding="utf-8")
    (OUT / ".nojekyll").write_text("")
    files = sum(1 for _ in (OUT / "data").rglob("*.json"))
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file()) / 1e6
    print(f"site: {OUT}  ({files} data files, {holds} hold files, {size:.1f} MB)")


if __name__ == "__main__":
    main_export()
