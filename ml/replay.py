"""Build a compact, deterministic index of one-week price analogues."""
import json
import pandas as pd
from field_risk import CROPS, CUT, ROOT, dataset

def main():
    frame = dataset(pd.read_parquet(ROOT / "data/processed/panel.parquet"))
    frame = frame[(frame.date + pd.Timedelta(days=7) < CUT) & frame.commodity.isin(CROPS)]
    districts = sorted(frame.district.unique().tolist())
    epoch = pd.Timestamp('1970-01-01')
    cases = {}
    for crop in CROPS:
        rows = frame[frame.commodity == crop].sample(frac=1, random_state=19)
        rows = rows.groupby(rows.date.dt.to_period('W')).head(16).sort_values('date')
        cases[crop] = [[(r.date-epoch).days, districts.index(r.district),
                        round(r.spike*1000), round(r.trend*1000), round(r.range*1000),
                        int(r.price), int(r.future)] for r in rows.itertuples()]
    print({k:len(v) for k,v in cases.items()})
    dst = ROOT / 'static/js/replay-data.js'
    dst.write_text('// Generated with ml/replay.py\nexport const archive=' +
                   json.dumps(dict(districts=districts, cases=cases),separators=(',',':'))+';\n', encoding='utf8')

if __name__ == '__main__':
    main()
