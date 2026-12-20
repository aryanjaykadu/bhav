# Development guide

[Back to Bhav](../README.md) · [Evaluation steps](../submission/README.md) · [Native build](FIELD.md) · [Two-browser test](CIRCLE.md)

## How the pieces connect

```mermaid
flowchart LR
    A[Agmarknet reports] --> P[District and market histories]
    P --> M[Training and historical index]
    P --> S[FastAPI market engine]
    P --> D[Bundled field snapshot]
    M --> J[Shared JavaScript inference]
    J --> W[Browser]
    J --> N[Android and iOS]
    D --> N
    D --> H[Offline HTML demo]
    J --> H
    S --> W
    S -->|Optional connection| N
    S --> C[Private marketplace replies]
    S --> T[Configured phone channels]
```

The field preview uses the **20 December 2026** snapshot. A locally started backend may show different prices because it loads the processed panel and attempts a refresh on startup. For a reproducible walkthrough use [the prepared example](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home) or run `python scripts/jury_demo.py` and open `build/Bhav-Offline.html`.

| Area | Entry point |
|---|---|
| Market comparisons | [FastAPI routes](../app/main.py) and [net proceeds](../app/engine.py) |
| Price history | [District risk](../static/js/risk.js) and [nearest weeks](../static/js/replay.js) |
| Mobile | [Home](../mobile/src/screens/Home.tsx), [marketplace](../mobile/src/app/circle.tsx), [motor](../mobile/src/app/motor.tsx) |
| Marketplace | [Listings and replies](../app/circle.py) and [local price check](../static/js/circle.js) |
| Motor | [Audio features](../static/js/field.js), [motion](../static/js/condition.js), [camera](../static/js/parts.js) |

## Repository map

```
bhav/
  app/            FastAPI backend (money engine, Pulse inference, slip audit, Atlas, WhatsApp/IVR channels, Claude language layer)
  static/         Web app (vanilla JS on the shared design system; liquid glass on navigation only)
  mobile/         Native Android/iOS app (Expo SDK 58, React Native)
  design/         Single-source design system: tokens, icons, strings, logo generator
  collectors/     Agmarknet 2.0 public-API collector (daily, resumable)
  ml/             build_dataset.py -> train.py -> opportunity.py
  tests/          Python and Node tests (money maths, slip audit, parsing, channels, API, webhooks, cards)
  submission/     one-pager PDF, screenshots, demo video, architecture, make_zip.py
  data/           raw extracts + processed parquet (rebuildable)
  models/         pulse.joblib, metrics.json, tide.json, season.json, opportunity.json
```

**Shareable demo links** `http://localhost:8000/?d=Kannuj&c=Potato&n=Ramu&lang=hi&q=50#home` pre-fills district, crop, name, language and quantity (`theme=dark`, `still=1` for screenshots).

**Tests** `python -m pytest -q`

## WhatsApp and phone (IVR)

Farmers can use Bhav without the app. Both channels use the same handler (`app/channels.py`) and remember each phone number's crop, quantity and district, so the next day one word, *भाव*, is enough.

| Channel | Webhook | Notes |
|---|---|---|
| WhatsApp | `POST /whatsapp` | Twilio WhatsApp format (`From`, `Body`), replies in TwiML |
| Phone call | `POST /ivr/voice`, `POST /ivr/answer` | Twilio Voice: listens in Hindi (`hi-IN` speech), answers aloud |
| Simulator | `POST /api/chat`, web app → **व्हाट्सऐप** tab | Test both flows without any account. The phone button speaks the answer |
| Missed-call line | `POST /missed`, `POST /missed/answer` | Rejects the call (free for the farmer) and calls back within seconds with today's price for the saved crop; capped per number per day |

Every WhatsApp price answer carries a 1080×1080 **Bhav Card** image (`GET /card/{district}/{crop}.png`) made to be forwarded to village groups. Sending **हटाओ** or **delete** removes a farmer's profile. With `TWILIO_AUTH_TOKEN` set, every webhook must carry a valid Twilio signature.

## Server deployment

`Dockerfile` + `render.yaml` deploy the server as one Docker service (Render → New → Blueprint → this repo). The image includes libraqm so Hindi on price cards is shaped correctly; `.github/workflows/server.yml` runs the tests, builds the image, starts it and uploads sample cards on matching pushes.

| Setting | Purpose |
|---|---|
| `PUBLIC_URL` | HTTPS address Twilio reaches the server at (used for card links and signature checks) |
| `ANTHROPIC_API_KEY` | Claude for free-text questions and slip photos (rules work without it) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_NUMBER` | WhatsApp, IVR, missed-call call-backs, signature checks |
| `BHAV_STATE_DIR` | Persistent folder for farmer profiles and leads (`/var/bhav` on the Render disk) |
| `BHAV_CONTACT_EMAIL` | Contact shown on `/privacy`, `/terms` and `/business` |
| `BHAV_ADMIN_TOKEN` | Bearer token for `GET /api/leads` |
| `BHAV_REFRESH_HOURS`, `BHAV_RATE_PER_MIN`, `BHAV_CALLBACKS_PER_DAY` | Data refresh interval (3), API rate limit per client (120/min), call-backs per number per day (5) |

Check `GET /healthz`. In the field app, set Server in Settings to a trusted HTTPS backend. Use `BhavServer` in `ios/project.yml` for the separate Swift client.

## Business

Farmers never pay, and no mandi or trader can pay for a better rank. `/business` is the sales page for FPOs (proposed ₹2,499/month), government Atlas licences and service partners; its form and the iPhone app's storage-loan and truck-booking buttons send consented requests to `POST /api/leads`.

Run `python submission/make_zip.py` from a Git checkout to produce `build/Bhav-Evaluation.zip`. The script checks the 20 MB limit.

## 1 · Run the backend + web app

```powershell
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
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

From a fresh checkout, see [native build steps](FIELD.md). For iPhone Simulator use the **Bhav mobile simulator** GitHub Actions workflow. The **Refresh and test Bhav simulator** workflow reuses a matching native build and launches the latest screens on the simulator. A physical iPhone needs a signed build.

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
cd ios && xcodegen && open Bhav.xcodeproj
```

Pick your team under Signing, run on an iPhone or simulator, then set the server address in Settings. `.github/workflows/ios.yml` compiles it on GitHub's macOS runners on every push that touches `ios/`, runs it in an iPhone simulator with sample data, and uploads screenshots of every screen (light and dark) as the `bhav-ios` artifact.

## Design system (one source, both apps)

```
design/tokens.json   colours (light + dark), type scale, spacing, radii, motion
design/icons.json    45 line icons (24×24, 1.75 stroke)
design/strings.json  shared हिन्दी and English strings (191 keys)
design/build.py      generates static/css/tokens.css, static/js/{icons,strings}.js,
                     mobile/src/design/{tokens,icons,strings}.ts
```

Edit the JSON, then run `python design/build.py`. Components live in `static/js/ui.js` (web) and `mobile/src/kit.tsx` (Android). Both apps show shared controls on **Settings → Design system**.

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

- The server calculates market proceeds in `app/engine.py`. The phone and web demo also compute local price scenarios. Language services handle parsing, explanation and slip reading.
- Mandi reports older than 4 days are excluded from advice and from distress alerts.
- Mandis far from the state's typical price for a crop are treated as a different variety, not a real option.
- Pulse publishes its held-out error, and shrinks its median to "price stays" when it can't beat it.
