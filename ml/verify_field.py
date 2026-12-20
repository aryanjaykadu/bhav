"""Replay every held-out report through the browser/phone code, including date guards."""
import json
import subprocess
import pandas as pd
from field_risk import ROOT, CUT

JS = """
import {downside} from './static/js/risk.js';
import model from './static/js/risk-model.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const cases=JSON.parse(fs.readFileSync(0,'utf8'));
let loss=0;
for(const [crop, history, event] of cases) {
  const r=downside(crop,history,history.at(-1).date);
  assert.ok(r);
  loss+=(r.drops/r.count-Number(event))**2;
}
assert.equal(cases.length,model.metrics.test);
assert.equal(Number((loss/cases.length).toFixed(5)),model.metrics.brier);
console.log(cases.length, 'held-out examples. JavaScript Brier score',loss/cases.length);
"""


def main():
    panel = pd.read_parquet(ROOT/"data/processed/panel.parquet")
    series = panel.groupby(["commodity", "district", "date"]).price.median().round()
    cases = []
    for (crop, district), group in series.groupby(level=[0, 1]):
        prices = group.droplevel([0, 1]).to_dict()
        history = []
        for day, price in sorted(prices.items()):
            history.append(dict(date=str(day.date()), price=price))
            target = prices.get(day + pd.Timedelta(days=7))
            if day < CUT or target is None or len(history) < 7:
                continue
            if (day - pd.Timestamp(history[-7]["date"])).days <= 10:
                cases.append([crop, history[-7:], target*100 <= price*95])
    subprocess.run(["node", "--input-type=module", "-e", JS],
                   input=json.dumps(cases).encode(), cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
