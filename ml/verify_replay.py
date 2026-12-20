"""Evaluate the nine historical examples against later district reports."""
import json
import subprocess
import pandas as pd
from field_risk import ROOT, CUT, CROPS

JS = """
import {replay} from './static/js/replay.js';
import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync(0,'utf8'));
let n=0, inside=0, worse=0, error=0, base=0;
for(const [crop,history,actual] of rows){
  const r=replay(crop,history,history.at(-1).date);
  if(!r)continue;
  n++;
  const prices=r.matches.map(x=>r.price*x.end/x.start).sort((a,b)=>a-b);
  inside+=Number(actual>=prices[1]&&actual<=prices[7]);
  worse+=Number(actual<prices[0]);
  error+=Math.abs(actual-prices[4]);
  base+=Math.abs(actual-r.price);
}
console.log({eligible:rows.length,matched:n,inside,worse,medianMAE:error/n,unchangedMAE:base/n});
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
            if crop not in CROPS or day < CUT or target is None or len(history) < 7:
                continue
            if (day - pd.Timestamp(history[-7]["date"])).days <= 10:
                cases.append([crop, history[-7:], target])
    subprocess.run(["node", "--input-type=module", "-e", JS],
                   input=json.dumps(cases).encode(), cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
