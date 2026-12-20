# Bhav 3.0 · A fair deal for every member

[Open the scenario](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en#farm) · [Calculation code](../static/js/farm.js) · [Tests](../tests/farm.test.mjs)

<img src="img/farm-android.png" width="310" alt="Hindi Farm Autopilot on an Android emulator with airplane mode enabled">

The app uses the selected district and crop, with Kannauj potatoes as a fallback. Enter your own numbers in place of the illustrative figures. Save explicitly to keep one plan and its sample on this device per crop and district. Use **Clear saved plan & reset** to remove them.

| Tool | What to try | What it means |
|---|---|---|
| Today | Review the first card and historical risk | Rules flag an order shortage first, then a low offer. The existing [downside model](FIELD.md) separately estimates how often similar historical prices fell. |
| Group | Enter up to three farm quantities and net local alternatives. Set B or C to zero to remove them. | All included produce travels together. The merchant must accept the full quantity above the minimum. Freight is split by weight, rounding cumulative shares to whole rupees. |
| Negotiator | Lower ₹830 to ₹810 and inspect the shareable counteroffer | The floor is the maximum individual break-even rate rounded up. A short order suppresses the draft. Nothing is sent automatically. |
| Buyer | Try a ₹16,000 budget for 100 q | Under identical grade and divisible whole quintals, 20 q from A and 1 q from C cost ₹15,760. This separate scenario uses the local values as asks, excluding transport. |
| Farm twin | Change acres, cost per acre, yield loss or price decline | Scenario profit for A equals adjusted quantity times adjusted price less total costs. Include transport in costs. This is a sensitivity analysis with user assumptions. |
| Camera screen | Fill the centre with a single sample in even light | A 64 × 64 crop measures pixels darker than 58% of median brightness. Below 5%, 5–15% and at least 15% trigger different review bands. Samples with insufficient contrast or extreme exposure may be rejected. |
| Passport | Save the lot and preview, then share the text | Contains crop, district, quantity, local rate and optional visual screen with analysis date. A self-reported description. No certification, geolocation proof or image transfer. |
| Motor profiles | Pick a category, unit and part | Three slots per category isolate measurements. Read [capture guidance](MOTOR.md). |

## Where the limits are

Offline scenarios use manually entered terms. The [shared marketplace](CIRCLE.md) needs a server for other people to see posts. The planner assumes equal grade and excludes unentered charges. It cannot reserve stock or verify payment. Camera screening includes a real-data potato research model. See [the training and validation report](PRODUCTION.md). Shadows and backgrounds influence the result. Phone-camera grading and food safety require independent validation.

## Reproduce the checks

Run from the checkout with Node 24 and the project Python environment. The browser check also requires Playwright with Chromium and WebKit.

```sh
node --test tests/farm.test.mjs
python scripts/jury_demo.py
python scripts/verify_farm.py
```

The browser test disables networking for the standalone file. It exercises a synthetic contrast fixture, saved plan reload, reset and motor simulation. The Android preview launched in airplane mode with the Hindi dashboard and four planning tabs. The latest emulator increased the requested 2 GB memory to 4 GB. See the [device measurements](PRODUCTION.md#device-verification). Physical camera, machinery, battery and low-end device benchmarks still need field trials.
