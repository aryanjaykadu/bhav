# Bhav evaluation guide

[Open in English](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home) · [हिंदी में खोलें](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=hi&q=50#home) · [Offline demo](https://github.com/aryanjaykadu/bhav/releases/download/bhav-3.2.1/Bhav-Offline.html) · [Source](../README.md)

**Bhav 3.2 village demo** · [Open Village hub](https://aryanjaykadu.github.io/bhav-live/?lang=en&d=Kannuj&c=Potato#village). Create a bulletin and show its QR. Another device can import the QR while offline, forward it, and add the quantity to a collection plan. Load the Kannauj road example to show ₹792 estimated freight savings on mapped roads and open the Financial Copilot with the calculated cost. [Village hub details](../docs/VILLAGE.md).

**Bhav 3.0 opening demo** · [Open Group in Farm Autopilot](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en#farm), select **Group** and lower ₹830 to ₹810. The group gains ₹350 but B loses ₹175. Bhav suggests ₹815 so every member covers their local alternative. [See the assumptions and other tools](../docs/FARM.md).

**The question**

A farmer in Kannauj has 50 quintals of potatoes. A buyer in Jalalabad quotes ₹900 per quintal. How much of that price survives the trip, and how low can the buyer go before the farmer would earn more locally?

The prepared example uses the **20 December 2026 snapshot** and default costs. In a browser with previously saved custom fees, use a private window. The numbers below are estimates for this example.

## A 90-second walkthrough

| Time | Action | Expected result |
|---|---|---|
| 0–20 s | Open the prepared example. Compare the estimated take-home amounts. | Jalalabad pays ₹37,562 after costs. Local sale pays ₹31,172. |
| 20–35 s | Change **Buyer’s bid** from ₹900 to ₹760. | Take-home falls to ₹30,772. The trip now costs ₹400 more than it earns over the local option. |
| 35–55 s | In **What if I wait a week?**, select 50%. Raise the loss limit from ₹1,000 to ₹1,250. | The maximum quantity that fit the limit in all nine examples moves from 8 to 10 whole quintals. |
| 55–70 s | Expand **See all nine weeks**. | Each row gives an actual district, date and price pair seven days apart. |
| 70–90 s | Open **Farmer circle** → **New listing**. Choose Potato and Kannauj. Enter ₹9,900/q. | Bhav displays the ₹675 district median and asks you to check units and grade. The public demo saves drafts locally. |

[![Bhav desktop dashboard with net proceeds, bid editor and nine-week replay](../docs/img/dashboard.png)](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home)

### Check the arithmetic

At the lower bid, 50 × ₹760 gives ₹38,000 gross. Subtract ₹1,140 in commission and fees, ₹400 for labour and ₹5,688 in transport. The result is ₹30,772.

The minimum whole-rupee bid is the ceiling of (₹31,172 + ₹5,688 + ₹400) ÷ (50 × 0.97), or **₹769/q**. The [calculation](../static/js/field.js) uses the local net estimate as the comparison point.

Three numbers in this example answer different questions. **₹900** is the destination buyer’s offer. **₹705** is the latest district price used for the replay. **₹675** is the median of recent district reports used to flag an unusual listing.

## What to evaluate

| Capability | Inspect | Check |
|---|---|---|
| Net proceeds | [Market engine](../app/engine.py) · [Field calculator](../static/js/field.js) | Compare net proceeds before and after freight, fees and labour. |
| Seven-day downside risk | [Training](../ml/field_risk.py) · [Inference](../static/js/risk.js) · [Evaluation](../docs/FIELD.md) | The grouped frequency is historical. Insufficient recent reports suppress the signal. |
| Historical comparisons | [Retrieval](../static/js/replay.js) · [Later-period test](../docs/REPLAY.md) | Check coverage and outcomes worse than the worst neighbour. |
| Farmer circle | [API](../app/circle.py) · [Two-browser steps](../docs/CIRCLE.md) | Verify replies are private to the two participants, then withdraw a bid or close the post. |
| Motor check | [Part classifier](../static/js/parts.js) · [Motion analysis](../static/js/condition.js) · [Limitations](../docs/MOTOR.md) | Use the labelled simulation. No running machine is needed. |

### Offline and connected modes

Download the HTML file and open it locally for an English presentation without Wi-Fi. The [Android preview](https://github.com/aryanjaykadu/bhav/releases/download/bhav-3.2.1/Bhav-3.apk) also works in airplane mode. The [iOS package](https://github.com/aryanjaykadu/bhav/releases/download/bhav-3.2.1/Bhav-3-iOS.zip) is for Apple Silicon **iOS Simulator**. Physical iPhones need a signed build.

The browser demo uses precomputed comparisons for 25, 50, 100 and 200 quintals. The native app calculates estimates from its bundled data. Shared marketplace activity, slip photo processing and live data updates need the corresponding server configuration. A shortlist indicates interest only. No money changes hands.

## Reproduce the checks

From the repository root, or the extracted kit’s `source` folder, use Python 3.14 and Node 24.

```sh
python -m pip install -r requirements.txt pytest
python -m pytest -q
node --test tests/field.test.mjs tests/motor.test.mjs tests/replay.test.mjs tests/circle.test.mjs
python ml/verify_field.py
python ml/verify_replay.py
```

[Automated checks](https://github.com/aryanjaykadu/bhav/actions/workflows/server.yml) · [Simulator check](https://github.com/aryanjaykadu/bhav/actions/workflows/field-preview.yml) · [Build and deployment](../docs/DEVELOPMENT.md) · [Presentation notes](JURY.md)

## Mentorship

**Finance Mentor** — Ajay Gangadhar Kadu, CVO, PNB

## Earlier materials

The [Round 1 deck](https://github.com/aryanjaykadu/bhav/blob/main/submission/adaptics/Bhav_Adaptics_Round1.pdf), [overview](https://github.com/aryanjaykadu/bhav/blob/main/submission/Bhav_onepager.pdf) and [Android recording](https://github.com/aryanjaykadu/bhav/blob/main/submission/Bhav_android_demo_720.mp4) document an earlier version. The interactive walkthrough above reflects the current field preview.
