"""Run after export_static.py. Pack the union of shortlists across load sizes."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / "build/site/data"
def read(path):
    return json.loads(path.read_text(encoding="utf8"))

meta = read(data / "meta.json")
pack = dict(atlas=read(data/"atlas.json"),model=read(data/"model.json"),
            sample=read(data/"parchi_sample.json"),meta=meta, extra=read(data/"extra.json"), routes={}, markets={}, history={})
for path in sorted((data/"compare").glob("*.json")):
    c = read(path)["compare"]
    assert c["data_end"] == meta["data_end"]
    key = c["home"]+"_"+c["commodity"]
    routes = pack["routes"].setdefault(key, {})
    for r in c["rows"] + [c["baseline"], c["best"]]:
        if not r or r["stale"]:
            continue
        name = c["commodity"]+"_"+r["market"]
        routes[name] = r["km"]
        pack["markets"][name] = {k:r[k] for k in ("market","district","price","price_date","surge","arrival_x","pulse_7","pulse_14","pulse_28") if k in r}
        pack["markets"][name]["level"] = r["gross"]/c["qty"]
for path in sorted((data/"pulse").glob("*.json")):
    p = read(path)
    pack["history"][path.stem] = [[r["date"],r["price"]] for r in p["history"][-30:]]

out = root/"mobile/src/pack.json"
out.write_text(json.dumps(pack,ensure_ascii=False,separators=(",",":")),encoding="utf8")
print(len(pack["routes"]),len(pack["markets"]),out.stat().st_size)

