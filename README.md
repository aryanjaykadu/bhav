![Bhav · भाव — What will I take home?](docs/img/bhav.svg)

<p align="center">
  <a href="https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home"><b>Try in English</b></a>　·　
  <a href="https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=hi&q=50#home"><b>हिंदी में देखें</b></a>　·　
  <a href="https://github.com/aryanjaykadu/bhav/releases/tag/circle-20261220"><b>Download the apps</b></a>　·　
  <a href="submission/JURY.md">Demo script</a>
</p>

<p align="center">
  <a href="https://github.com/aryanjaykadu/bhav/actions/workflows/server.yml"><img alt="Server and model checks" src="https://github.com/aryanjaykadu/bhav/actions/workflows/server.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/aryanjaykadu/bhav/actions/workflows/field-preview.yml"><img alt="iOS Simulator" src="https://github.com/aryanjaykadu/bhav/actions/workflows/field-preview.yml/badge.svg?branch=main"></a>
</p>

## Would you drive 118 km for a better price?

A potato farmer in Kannauj has 50 quintals ready to sell. A buyer in Jalalabad offers ₹900 per quintal. Before she books a truck, she needs to know how much of that offer will reach her pocket.

**Bhav compares what she keeps after transport, labour and fees.** Change the buyer’s offer in the [working example](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home) and watch the trip go from profitable to costly.

| Buyer’s offer | Estimated take-home | Difference from selling locally |
|---|---:|---:|
| ₹900/q | ₹37,562 | +₹6,390 |
| **₹769/q** | **₹31,209** | **+₹37** |
| ₹760/q | ₹30,772 | −₹400 |

The local estimate is ₹31,172. This example uses the **20 December 2026** snapshot. These are estimated outcomes. Confirm the actual bid, crop grade and truck rate before travelling.

<p align="center">
  <img src="docs/img/android-deal.png" width="30%" alt="Bhav in Hindi on Android in airplane mode">
  <img src="docs/img/android-circle.png" width="30%" alt="Farmer circle with example crop listings">
  <img src="docs/img/android-watch.png" width="30%" alt="Unusual price warning in a new potato listing">
</p>

## What if she waits a week?

1. **Choose a share to hold back.** At 50%, Bhav replays nine similar historical weeks against 25 quintals. The middle change in gross sales is −₹838.
2. **Test a loss limit.** At ₹1,000, eight whole quintals would have stayed within that limit in all nine examples. Raise it to ₹1,250 and the figure becomes ten.
3. **Inspect the evidence.** Expand the card to see each district, date, starting price and price seven days later.

The phone searches 4,310 archived cases without calling a server. In a later test period, 462 of 5,435 matched outcomes were worse than all nine examples. Future losses can exceed the limit. [See the method, coverage and limitations](docs/REPLAY.md).

## Farmer circle

[Browse the marketplace](https://aryanjaykadu.github.io/bhav-live/?lang=en#circle) or [try a two-person negotiation](docs/CIRCLE.md). Post a crop, price and quantity. Filter by district. A seller can shortlist a private bid and a buyer can withdraw it. Listings expire after seven days.

The public demo shows examples and saves personal drafts. A shared board needs a connected Bhav server. There is no payment or fulfilment service.

**Try a price typo.** Start a potato listing for Kannauj and type ₹9,900 per quintal. The saved district median is ₹675. Bhav flags the difference and asks you to check the units and grade. On Home, changing the buyer’s bid to ₹760 replaces the historical alert with a trip warning.

## Try it in airplane mode

| Tool | What to try | How it works |
|---|---|---|
| [Market comparison](docs/FIELD.md) | Change the buyer’s bid | Recalculate the break-even price and net proceeds |
| [Price replay](docs/REPLAY.md) | Change the quantity held and the loss limit | Find historical neighbours and replay actual percentage changes |
| [Farmer circle](docs/CIRCLE.md) | Draft a listing and check the price | Compare with recent district medians and share text when ready |
| [Motor check](docs/MOTOR.md) | Confirm a part photo and try a simulated change | Match a saved view, then compare audio and floor vibration with a reference |

Motor check is experimental. First-time shape suggestions use synthetic training data. Confirm the part yourself. A comparison cannot identify a failed component or certify safety.

[Download the field preview](https://github.com/aryanjaykadu/bhav/releases/tag/circle-20261220). The Android APK uses a development signature. The iOS package needs Apple Silicon and iOS Simulator. The HTML demo runs from a local file. The connected server adds updated data, slip reading and configured phone channels.

## Run locally

```sh
python -m pip install -r requirements.txt pytest
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open [localhost](http://127.0.0.1:8000). For the native project, see [build instructions](docs/FIELD.md).

```sh
python -m pytest -q
node --test tests/*.test.mjs
python ml/verify_replay.py
```

## Explore the project

[Concept](CONCEPT.md) · [Engineering guide](docs/GUIDEBOOK.md) · [Field evaluation](docs/FIELD.md) · [Pilot economics](docs/COMMERCIAL_PLAN.md) · [Demo script](submission/JURY.md)

The field app uses React Native and Expo. The browser and mobile clients share signal processing, price comparison and historical retrieval code. Agmarknet supplies the underlying market reports. Development included AI-assisted implementation, testing and documentation.

<details>
<summary><b>Repository map, integrations, deployment and training</b></summary>

```
bhav/
  app/            FastAPI backend (money engine, Pulse inference, slip audit, Atlas, WhatsApp/IVR channels, Claude language layer)
  static/         Web app (vanilla JS on the shared design system; liquid glass on navigation only)
  mobile/         Native Android/iOS app (Expo SDK 58, React Native)
  design/         Single-source design system: tokens, icons, strings, logo generator
  collectors/     Agmarknet 2.0 public-API collector (daily, resumable)
  ml/             build_dataset.py -> train.py -> opportunity.py
  tests/          28 pytest tests (money maths, slip audit, parsing, channels, API, webhooks, cards)
  submission/     one-pager PDF, screenshots, demo video, architecture, make_zip.py
  data/           raw extracts + processed parquet (rebuildable)
  models/         pulse.joblib, metrics.json, tide.json, season.json, opportunity.json
```

**Shareable demo links:** `http://localhost:8000/?d=Kannuj&c=Potato&n=Ramu&lang=hi&q=50#home` pre-fills district, crop, name, language and quantity (`theme=dark`, `still=1` for screenshots).

**Tests:** `python -m pytest -q`

## WhatsApp and phone (IVR)

Farmers can use Bhav without the app. Both channels share one brain (`app/channels.py`) and remember each phone number's crop, quantity and district, so the next day one word, *भाव*, is enough.

| Channel | Webhook | Notes |
|---|---|---|
| WhatsApp | `POST /whatsapp` | Twilio WhatsApp format (`From`, `Body`), replies in TwiML |
| Phone call | `POST /ivr/voice`, `POST /ivr/answer` | Twilio Voice: listens in Hindi (`hi-IN` speech), answers aloud |
| Simulator | `POST /api/chat`, web app → **व्हाट्सऐप** tab | Test both flows without any account; the phone button speaks the answer |

| Missed-call line | `POST /missed`, `POST /missed/answer` | Rejects the call (free for the farmer) and calls back within seconds with today's price for the saved crop; capped per number per day |

Every WhatsApp price answer carries a 1080×1080 **Bhav Card** image (`GET /card/{district}/{crop}.png`) made to be forwarded to village groups. Sending **हटाओ** or **delete** removes a farmer's profile. With `TWILIO_AUTH_TOKEN` set, every webhook must carry a valid Twilio signature.

## Deploy (production)

`Dockerfile` + `render.yaml` deploy the server as one Docker service (Render → New → Blueprint → this repo). The image includes libraqm so Hindi on price cards is shaped correctly; `.github/workflows/server.yml` runs the tests, builds the image, starts it and uploads sample cards on every push.

| Setting | Purpose |
|---|---|
| `PUBLIC_URL` | HTTPS address Twilio reaches the server at (used for card links and signature checks) |
| `ANTHROPIC_API_KEY` | Claude for free-text questions and slip photos (rules work without it) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_NUMBER` | WhatsApp, IVR, missed-call call-backs, signature checks |
| `BHAV_STATE_DIR` | Persistent folder for farmer profiles and leads (`/var/bhav` on the Render disk) |
| `BHAV_CONTACT_EMAIL` | Contact shown on `/privacy`, `/terms` and `/business` |
| `BHAV_ADMIN_TOKEN` | Bearer token for `GET /api/leads` |
| `BHAV_REFRESH_HOURS`, `BHAV_RATE_PER_MIN`, `BHAV_CALLBACKS_PER_DAY` | Data refresh interval (3), API rate limit per client (120/min), call-backs per number per day (5) |

Health: `GET /healthz`. Point the apps at the deployed URL: `BhavServer` in `ios/project.yml`, `extra.apiUrl` in `mobile/app.json`.

## Business

Farmers never pay, and no mandi or trader can pay for a better rank. `/business` is the sales page for FPOs (proposed ₹2,499/month), government Atlas licences and service partners; its form and the iPhone app's storage-loan and truck-booking buttons send consented requests to `POST /api/leads`.

**Submission pack:** `python submission/make_zip.py` builds `submission/Bhav_submission.zip` (under 20 MB).

## 1 · Run the backend + web app

```powershell
cd bhav
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Open http://localhost:8000. Startup takes about 15 seconds; it also pulls any missing recent days from Agmarknet.
For real liquid-glass refraction use Chrome or Edge; other browsers get frosted glass.

Optional `bhav/.env`:

```
ANTHROPIC_API_KEY=...      # Claude: free-text Hindi parsing, spoken-style answers, Parchi slip reading
BHAV_DISABLE_LLM=1         # force offline rules (bad venue Wi-Fi)
```

## 2 · Field app for Android and iOS

[Download the Android preview and offline laptop demo](https://github.com/aryanjaykadu/bhav/releases/tag/circle-20261220). The APK is a development-signed hackathon preview for ARM Android devices. The laptop demo runs as one local HTML file. Both use the 20 December 2026 snapshot.

Keep the server setting blank for offline use. Enter a trusted HTTPS backend in Settings for fresh market data and slip photos. The field app requires a native build because Expo Go lacks its audio module.

From a fresh checkout, see [native build steps](docs/FIELD.md). For iPhone Simulator use the **Bhav mobile simulator** GitHub Actions workflow. The **Refresh and test Bhav simulator** workflow reuses a matching native build and launches the latest screens on the simulator. A physical iPhone needs a signed build.

## 2b · iPhone app (SwiftUI, iOS 26 Liquid Glass)

`ios/` is a native iPhone app on the same backend. Liquid Glass sits only on the navigation layer (tab bar that shrinks on scroll, toolbars, floating controls); content uses plain grouped surfaces. The Today hero is a slowly moving MeshGradient in the crop's colours, rupee figures roll as they change, and mandi rows zoom open into their detail.

- **Sell Planner** — a slider splits the harvest between selling today and holding 7/14/28 days; a fan chart shows the calibrated money range for every split.
- **Live slip scanner** — VisionKit reads numbers off the parchi; the phone checks bags vs weight and rate × weight vs paid on the spot, then the server runs the full audit.
- **Mandi-day Live Activity** — "Going here" puts the mandi's rate, money in hand and crowding on the Lock Screen and Dynamic Island.
- **Drag-to-set price alerts** — drag a line on the price chart; a background refresh sends a notification when a nearby mandi reaches it.
- **Bhav Card** — a shareable image of today's top 3 mandis for the village WhatsApp group.
- **Kamai** — log sales (SwiftData) and see how much more you earned than at your home mandi this season.
- **Saath** — add neighbours with steppers and watch your freight per quintal fall.
- Also: Apple Maps road distance, Hindi speech on the phone, answers read aloud, Siri shortcut, Home and Lock Screen widgets, Atlas map, and a **sample-data mode** (real responses captured 27 Nov 2026) for demos without a server.

Needs a Mac with Xcode 26:

```bash
brew install xcodegen
cd bhav/ios && xcodegen && open Bhav.xcodeproj
```

Pick your team under Signing, run on an iPhone or simulator, then set the server address in Settings. `.github/workflows/ios.yml` compiles it on GitHub's macOS runners on every push that touches `ios/`, runs it in an iPhone simulator with sample data, and uploads screenshots of every screen (light and dark) as the `bhav-ios` artifact.

## Design system (one source, both apps)

```
design/tokens.json   colours (light + dark), type scale, spacing, radii, motion
design/icons.json    43 line icons (24×24, 1.75 stroke)
design/strings.json  every UI string in हिन्दी and English (168 keys)
design/build.py      generates static/css/tokens.css, static/js/{icons,strings}.js,
                     mobile/src/design/{tokens,icons,strings}.ts
```

Edit the JSON, then run `python design/build.py`. Components live in `static/js/ui.js` (web) and `mobile/src/kit.tsx` (Android). Both apps show every element on **Settings → Design system**.

Settings in both apps: district, main crop, usual quantity, units (quintal or bori), commission, market fee, labour, app language, answer language (हिन्दी, English, भोजपुरी, अवधी — the last two need Claude), read aloud, theme (system, light or dark), Liquid Glass (full, reduced or off), text size, and reduce motion.

## 3 · Refresh data and retrain

```powershell
python collectors/agmarknet_daily.py --days 365   # resumable, ~1 request / 2 s
python ml/build_dataset.py
python ml/train.py
python ml/opportunity.py
```

## Data sources

Agmarknet 2.0 public API (Directorate of Marketing & Inspection), data.gov.in AGMARKNET daily feed, UPAG (DA&FW) state-monthly prices and MSP. All re-used under the [Government Open Data License – India](https://www.data.gov.in/Godl). Historical extracts via [herrrickshaw/india-mandi-arrivals](https://github.com/herrrickshaw/india-mandi-arrivals) and [herrrickshaw/agri-commodity-tracker](https://github.com/herrrickshaw/agri-commodity-tracker).

## Design rules

- The LLM never does arithmetic. `engine.py` computes every rupee; Claude only parses, explains and reads slips.
- Mandi reports older than 4 days are excluded from advice and from distress alerts.
- Mandis far from the state's typical price for a crop are treated as a different variety, not a real option.
- Pulse publishes its held-out error, and shrinks its median to "price stays" when it can't beat it.

</details>
