[![Bhav · भाव — What will I take home?](docs/img/bhav.svg)](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home)

<p align="center">
  <a href="https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home"><img alt="Launch demo in English" width="176" src="docs/img/launch.svg"></a>
  <a href="https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=hi&q=50#home"><img alt="हिंदी में देखें" width="148" src="docs/img/hindi.svg"></a>
  <a href="submission/README.md"><img alt="90-second walkthrough" width="192" src="docs/img/guide.svg"></a>
  <a href="https://github.com/aryanjaykadu/bhav/releases/download/bhav-3.2.1/Bhav-Evaluation.zip"><img alt="Download evaluation ZIP" width="166" src="docs/img/kit.svg"></a>
</p>

**Bhav helps farmers in Uttar Pradesh decide where to sell and what price to accept.** It compares take-home pay after transport, labour and market fees. The Hindi and English field app works offline using saved reports.

## New in Bhav 3.2 · Nearby mesh and real roads

[Try the Village hub](https://aryanjaykadu.github.io/bhav-live/?lang=en&d=Kannuj&c=Potato#village) · [गाँव साथी](https://aryanjaykadu.github.io/bhav-live/?lang=hi&d=Kannuj&c=Potato#village) · [How the tools work](docs/VILLAGE.md)

- **Village Mesh** discovers nearby supported Android phones using Bluetooth and Wi-Fi. Enter the same shared village phrase once per session and the app automatically exchanges public bulletins. QR and text transfer remain available on all clients.
- **Collection optimizer** uses a bundled, directed OpenStreetMap road graph for Kannauj and can import local road packs for other areas. The road example estimates ₹792 savings versus separate trips. It draws the selected routes and allocates freight by weight.
- **Financial Copilot** converts short Hindi and English transaction phrases into records for review and calculates cash, expected funding gaps and per-quintal costs. Bring a mesh sale into the collection planner and send the calculated freight to the ledger for confirmation.

## Bhav 3.0 · Would you accept a profitable deal that costs one farmer money?

[Open Farm Autopilot](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en#farm) · [खेत साथी](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=hi#farm) · [How it works](docs/FARM.md)

Three farmers pool 100 quintals. At **₹830/q** they gain **₹2,350** after freight compared with selling separately. In **Group**, lower the bid to **₹810**. The group still gains ₹350, yet farmer B loses ₹175. Bhav proposes **₹815/q**, the lowest whole-rupee price that protects each member.

The connected marketplace now records bilateral agreements and offers optional private contact exchange. The offline potato screen includes a lightweight model trained on real annotated images, with measurable accuracy limitations. [Production validation and datasets](docs/PRODUCTION.md).

The offline planner also compares procurement budgets and harvest scenarios. Save a lot description with a small photo or switch between individual motor references. All example quantities and prices are editable.

## Would you drive 118 km for a better price?

A farmer in Kannauj has **50 quintals of potatoes**. A buyer in Jalalabad offers ₹900 per quintal. The farmer could earn ₹31,172 locally. How far can the buyer lower the offer before the trip stops paying?

[Open the example](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home) and change **Buyer’s bid** to **₹760**.

| Bid per quintal | Take-home after costs | Compared with selling locally |
|---|---:|---:|
| ₹900 | ₹37,562 | **+₹6,390** |
| ₹769 · minimum whole-rupee bid | ₹31,209 | +₹37 |
| ₹760 | ₹30,772 | **−₹400** |

The farmer can now call back with a figure she can explain. **“₹769 से कम में सफ़र का फ़ायदा नहीं है।”** Below ₹769, the trip is no longer worth it.

<sub>Illustrative estimates from the 20 December 2026 snapshot. Confirm grade, current offers and freight before travelling. [Check the arithmetic](submission/README.md#check-the-arithmetic)</sub>

<p align="center">
  <img src="docs/img/android-deal.png" width="31%" alt="Hindi market comparison on Android in airplane mode">
  <img src="docs/img/android-circle.png" width="31%" alt="Farmer circle with buying and selling filters">
  <img src="docs/img/android-watch.png" width="31%" alt="An unusual potato price triggers a unit and grade check">
</p>

## Three decisions to try

| Question | Try it | What Bhav shows |
|---|---|---|
| **What if I wait?** | [Hold back half the load](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home) and change the loss limit from ₹1,000 to ₹1,250. | The quantity that would have fit the limit across nine similar weeks rises from **8 to 10 quintals**. |
| **Can I split a sale?** | [Open Farmer circle](https://aryanjaykadu.github.io/bhav-live/?lang=en&d=Kannuj&c=Potato#circle) → New listing → Selling → 50 q at ₹800/q. | Two example buyers cover 40 q for **₹32,575** before costs. Raise the minimum to ₹810 to see why the second buyer drops out. |
| **Does this price look right?** | [Draft a listing](https://aryanjaykadu.github.io/bhav-live/?lang=en&d=Kannuj&c=Potato#circle) for Kannauj potatoes at ₹9,900/q. | A comparison with recent district prices prompts a unit and grade check. [Private offers](docs/CIRCLE.md) require a shared server. |
| **Has my pump changed?** | [Open Motor check](https://aryanjaykadu.github.io/bhav-live/?lang=en#motor) and choose **Demo · changed**. | A simulated change in sound and vibration shows what to raise with a mechanic. [Part recognition is experimental](docs/MOTOR.md). |

## Evidence behind the estimates

The field snapshot covers **258 markets across 73 districts** and six crops. The app keeps rupee arithmetic separate from the two models used to explore price risk.

| Method | Later-period results | Interpretation |
|---|---|---|
| [Seven-day downside model](docs/FIELD.md#evaluation) | Brier score **0.11242** vs **0.12911** for a crop-frequency baseline, across 6,623 cases. Lower is better. | Estimates how often comparable cases saw a drop of at least 5%. |
| [Historical replay](docs/REPLAY.md) | Nine matches for **5,435 of 6,623** cases. In **462** of those, the actual price was worse than all nine examples. | A stress test for the amount held back. Future losses can exceed the chosen limit. |

These tests cover one historical period. They do not establish farmer income gains or performance across seasons.

## Run Bhav

**No installation needed** · [Download the offline HTML](https://github.com/aryanjaykadu/bhav/releases/download/bhav-3.2.1/Bhav-Offline.html) and open it in a browser. The [Android and iOS previews](https://github.com/aryanjaykadu/bhav/releases/tag/bhav-3.2.1) include a development-signed APK and an Apple Silicon iOS Simulator build.

**Local server** · From the repository root, run the following commands and open [localhost](http://127.0.0.1:8000).

```sh
python -m pip install -r requirements.txt pytest
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

[![Server checks](https://github.com/aryanjaykadu/bhav/actions/workflows/server.yml/badge.svg?branch=main)](https://github.com/aryanjaykadu/bhav/actions/workflows/server.yml) [![iOS Simulator checks](https://github.com/aryanjaykadu/bhav/actions/workflows/field-preview.yml/badge.svg?branch=main)](https://github.com/aryanjaykadu/bhav/actions/workflows/field-preview.yml)

[Reproduce the checks](submission/README.md#reproduce-the-checks) · [Architecture and setup](docs/DEVELOPMENT.md) · [Model code](ml/) · [Data sources](docs/DEVELOPMENT.md#data-sources) · [Pilot economics](docs/COMMERCIAL_PLAN.md)

## Mentorship

**Finance Mentor** — Ajay Gangadhar Kadu, CVO, PNB

<sub>Built with React Native, Expo, FastAPI and Agmarknet data. Development included AI-assisted implementation, testing and documentation.</sub>
