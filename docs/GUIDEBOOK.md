# Bhav — Build Guidebook

Nov 21, 2026 · @Aryan Kadu

## 1. What Bhav is

Bhav (भाव) tells a farmer in Uttar Pradesh which mandi puts the most money in hand today, whether to sell or hold, and which MSP applies, in Hindi, over WhatsApp, a phone call, the web or an Android app. It was built for the hackathon use case "Farmer Market Price Intelligence – Mandi Advisory" and runs on live government data.

The product changed shape once the real data came in. Two findings from a year of Agmarknet reports (161,090 reports, 258 mandis, 6 crops, Nov 2025 to Nov 2026) drove every later decision:

- **Nobody can call tomorrow's price.** A trained forecasting model did not beat "today's price stays" on 45 held-out days, so Bhav shows a calibrated range instead of a prediction.
- **Where you sell matters far more than when.** The best mandi within 150 km paid a median ₹303/q more for paddy, ₹185/q for potato and ₹66/q even for wheat, after freight.

So the core of Bhav is a money engine that ranks mandis by take-home cash, wrapped in an honest range for timing, a slip auditor, and a government view (Atlas). The project folder is `gaymaster/bhav/`; the hackathon attachment is `submission/Bhav_submission.zip`.

![Bhav architecture](../submission/architecture.png)

Data flows top to bottom: three government sources feed the pipeline and models, the engine computes every rupee, and the language layer only reads questions and words the answers.

## 2. Tech stack at a glance

Everything runs on one Windows laptop: Python for data, models and the API; vanilla JavaScript for the web; Expo (React Native) for Android.

| Layer | Tool | Used for |
| --- | --- | --- |
| Language (backend) | Python 3.14 | Data pipeline, model training, API |
| Web server | FastAPI + Uvicorn | REST API, static web app, WhatsApp/IVR webhooks |
| Data | pandas, NumPy, PyArrow (Parquet) | Cleaning, merging, feature engineering, storage |
| Machine learning | scikit-learn `HistGradientBoostingRegressor` (quantile loss), joblib | Pulse price-range model, saved as `models/pulse.joblib` |
| AI language | Anthropic Python SDK, model `claude-opus-5-5` | Parse Hindi/Hinglish questions, write answers, read slip photos (optional; rules + templates without a key) |
| Data sources | Agmarknet 2.0 public API, UPAG, data.gov.in, two GitHub open-data extracts | Daily mandi prices and arrivals, MSP history, monthly state prices |
| Web front end | HTML, CSS, vanilla ES modules (no build step) | The web app, liquid-glass navigation, charts in hand-written SVG |
| Mobile | Expo SDK 58, React Native 0.88, TypeScript | Android app (tested in Expo Go on a Pixel 10 emulator) |
| Mobile libraries | Reanimated 4, expo-blur, expo-linear-gradient, react-native-svg, expo-speech, expo-image-picker, AsyncStorage, Inter font | UI-thread animation, glass, gradients, charts, voice, camera, saved settings |
| Channels | Twilio-compatible TwiML (WhatsApp + Voice) | WhatsApp bot and Hindi phone line |
| Design | JSON tokens/icons/strings + a Python generator; Pillow for the logo | One design system feeding web and Android |
| Testing | pytest + FastAPI TestClient | 22 automated tests |
| Tooling | Android SDK + emulator, adb, Microsoft Edge (headless), ffmpeg, Git Bash, PowerShell | Emulator testing, screenshots, PDF, demo video |

## 3. Step-by-step build log

Bhav was built in eight phases over 20–21 November 2026, each one reacting to what the previous phase showed.

1. **Idea and form answers.** Started from the "KisanSetu AI" proposal PDF. Drafted the five 500-character answers, then renamed the product **Bhav** (the word farmers already use: "aaj aloo ka bhav kya hai?").
2. **First prototype on demo data.** A FastAPI backend with a net-realisation engine (price − freight − commission − fee − labour), a hold/sell calculator, truck pooling (Saath) and a government view (Atlas). Synthetic prices only, a vanilla-JS web page.
3. **Real data.** Found open Agmarknet extracts on GitHub, then discovered the public Agmarknet 2.0 API needs no key. Wrote a resumable collector and pulled 365 days of daily market-level prices and arrivals for six UP crops.
4. **Model and honest evaluation.** Trained a quantile gradient-boosting model. It could not beat "price stays" on held-out days, so it was re-framed: calibrated ranges for timing, plus an analysis proving the money is in choosing the mandi.
5. **Backend v2.** Store with live daily top-up, Pulse inference, slip audit (Parchi), real Atlas on MSP gaps, outlier and stale-data guards (Shield), Claude language layer with offline fallback.
6. **Design system and apps.** Replaced the first "AI-looking" UI with an Apple-style design system shared by a rebuilt web app and a new Expo Android app; then added colour and life: crop identity colours, time-of-day sky, logo, a Wallet-style pass.
7. **Closing the brief.** Updated paddy MSP to ₹2,441 (KMS 2026-27), added WhatsApp and IVR webhooks with a simulator, wrote 22 tests, fixed Hindi text bugs on Android and a mustard price outlier.
8. **Submission pack.** Screenshots via headless Edge, a 100-second Android demo via adb screen recording, a two-page PDF, an architecture diagram, and a 12.5 MB zip verified by running the tests from the unpacked copy.

Dead ends worth knowing: the local Android APK build failed on Windows' 260-character path limit (tried a `subst` drive, a short `C:\b` copy, a CMake object-path setting and ninja 1.13.2), so the app is demoed through Expo Go.

## 4. Data: where it comes from and how it is cleaned

All data is Government of India open data (Government Open Data License – India), merged into one Uttar Pradesh panel of 161,090 daily mandi reports.

| Source | What it gives | How it was fetched |
| --- | --- | --- |
| Agmarknet 2.0 public API (`api.agmarknet.gov.in/v1/dashboard-data/`, dashboard `market_details_sp`, UP state id 34) | Market × crop × day modal price and arrivals | `collectors/agmarknet_daily.py`: one POST per day for 6 crops, paged, 1.8 s between calls, retries on 429, one CSV per day (resumable) |
| [herrrickshaw/india-mandi-arrivals](https://github.com/herrrickshaw/india-mandi-arrivals) | Market daily sample, state monthly prices 2019–2026, MSP history, crop calendar | Raw CSV.gz downloaded into `data/raw/` |
| [herrrickshaw/agri-commodity-tracker](https://github.com/herrrickshaw/agri-commodity-tracker) | data.gov.in AGMARKNET daily snapshot (Jul–Aug 2026) | Raw CSV into `data/raw/` |
| Union Cabinet decision, 13 May 2026 | Common paddy MSP ₹2,441/q for KMS 2026-27 | Hand override in `ml/build_dataset.py` (the UPAG extract stopped at 2025-26) |

**Cleaning steps** (`ml/build_dataset.py`):

1. Map Agmarknet crop names to six Bhav crops (Potato, Wheat, Paddy, Mustard, Onion, Tomato).
2. Average multiple varieties per market-day; drop prices outside ₹50–₹1,00,000/q.
3. De-duplicate by source priority: live API, then data.gov.in, then the sample.
4. Drop data-entry errors more than 4× a market's own median.
5. Write `data/processed/panel.parquet`, `monthly.parquet` and `msp.json`.

**Live freshness.** On every server start, `app/store.py` re-pulls today and any missing recent days in a background thread, then rebuilds features. District coordinates and Hindi names for all 73 UP districts live in `app/geo.py`; distances are straight-line × 1.3 between district headquarters.

## 5. AI and machine learning

The ML gives honest ranges, not point predictions: on 45 days it never saw, about 80% of real outcomes fell inside its band, and its median adds nothing over "price stays", which Bhav says openly.

**Pulse model** (`ml/train.py`, features in `app/features.py`)

- **Target:** change in a mandi's 10-day median price *level* (not the single-day print, which jumps with variety mix) at 7, 14 and 28 days.
- **Features (18):** crop, log level, returns over 7/14/28 days, 28-day volatility, premium vs the state median, arrival ratio vs the mandi's 60-day norm, state arrivals, state momentum, seasonal drift from 2019–2026 monthly prices, price-to-MSP ratio, day-of-year sine/cosine, reports in the last 60 days.
- **Model:** scikit-learn `HistGradientBoostingRegressor` with quantile loss, one model each for P10, P50 and P90 per horizon.
- **Strict evaluation:** time split into fit → 45-day calibration window → 45-day test window, with an embargo gap so no target leaks.
- **Calibration:** on the calibration window, pick how much of the median to trust (shrinkage α, which came out ≈ 0) and widen the band until 80% of outcomes fall inside (conformalised quantile regression).

| Horizon | Error if "price stays" | Band coverage (target 80%) | Direction right on big moves |
| --- | --- | --- | --- |
| 7 days | ₹68/q | 78% | 54% |
| 14 days | ₹120/q | 82% | 48% |
| 28 days | ₹180/q | 77% | 72% |

**Hold, sell or split.** For each horizon, expected value = level × (1 − shrinkage) − storage rent, compared with selling now. If even the pessimistic end gains, hold; if even the optimistic end loses, sell; if the band crosses zero, split the sale.

**Other analyses**

- **Opportunity** (`ml/opportunity.py`): for every district, crop and day, the best mandi within 150 km after freight (₹26 per km per 40 q trolley) vs the home-district price, using 10-day levels and regularly reporting mandis only. Gives the ₹66–₹423/q medians.
- **Tide:** how prices behave on arrival-surge days (2× a mandi's norm). Tomato trades about 8% lower than other mandis on surge days; onion and mustard 1–2%.
- **Season:** a seasonal index per crop (each month vs the 12-month moving average) gives the best and weakest month to sell.

**Claude** is the language layer only: it turns free text into crop, quantity and district, writes the answer from computed numbers, and reads slip photos. It never computes a rupee (section 7).

## 6. Backend: the FastAPI engine

The backend is one FastAPI app (`app/main.py`) where every rupee is computed by plain Python, so answers are reproducible and testable.

| Module | Job |
| --- | --- |
| `store.py` | Loads the panel, live top-up from Agmarknet, latest row per mandi with features and Pulse ranges |
| `engine.py` | Money engine: cheapest vehicle mix (pickup 15 q, trolley 40 q, truck 100 q), net in hand, hold/sell, Saath pooling, MSP info |
| `pulse.py` | Applies the trained quantile models and calibration to each mandi |
| `parchi.py` | Slip audit: weight vs bags, arithmetic, deduction % vs limits, rate vs the official modal price |
| `advisor.py` | Language layer: rule parser, Hindi and English answer templates, Claude calls |
| `channels.py` | WhatsApp and IVR conversations with per-phone memory |
| `crops.py`, `geo.py`, `features.py` | Crop metadata and storage costs, 73 districts, feature engineering |

**Shield rules (trust by design)**

- Reports older than 4 days are never used for advice or distress alerts.
- Variety outliers are removed before ranking: outside 0.6–1.4× the state median (1.25× for paddy) or outside the Tukey fences (Q1 − 1.5 IQR, Q3 + 1.5 IQR). This caught a ₹10,346/q mustard report.
- Rankings use the 10-day price level; the last single print is shown but not ranked on.
- Crops without MSP (potato, onion, tomato) say "no MSP" plainly.

**Atlas** scores each district from below-MSP mandis (share × gap), 7-day price slides, arrival surges and live farmer questions, and turns the worst into Hindi and English procurement actions.

**API endpoints**

| Endpoint | Purpose |
| --- | --- |
| `GET /api/meta` | Districts, crops, data date, model summary |
| `POST /api/ask` | Free-text question → parsed fields + answer in hi/en/bho/awa |
| `POST /api/compare` | Ranked mandis with full cost breakdown |
| `GET /api/hold` | Hold/sell/split with ranges |
| `GET /api/pulse` | District history, per-mandi ranges, season, tide |
| `POST /api/saath` | Shared-truck savings |
| `POST /api/parchi`, `GET /api/parchi/sample` | Slip photo audit, sample audit |
| `GET /api/atlas` | District distress map and actions |
| `GET /api/model` | Model card, opportunity, tide, season |
| `POST /api/chat`, `/whatsapp`, `/ivr/voice`, `/ivr/answer` | Channels (section 7) |

## 7. Language layer and channels

Bhav talks to farmers in their words through four doors — WhatsApp, a phone call, the web and Android — all sharing one brain, and it still works with no AI key at all.

**Language layer** (`app/advisor.py`)

- **Without a key:** a rule parser reads crop names (aloo, आलू, dhan…), quantities (quintal, क्विंटल, bori = 50 kg, ton, Devanagari digits) and 73 district names, and fixed Hindi or English templates write the answer.
- **With `ANTHROPIC_API_KEY`:** Claude (`claude-opus-5-5`, low effort, structured JSON output) parses the question and writes a short spoken-style answer in Hindi, English, Bhojpuri or Awadhi from the computed numbers only. Slip photos are read with Claude vision into a strict JSON schema, then audited in code.
- **Safety:** answers are told to use only numbers in the given JSON, no emoji, no mention of AI; refusals and API errors fall back to the templates; a server-side fallback model is enabled.
- **Status:** the Claude path is implemented but untested here because no API key was available. `scripts/claude_check.py` tests it once a key is added to `bhav/.env`.

**WhatsApp and IVR** (`app/channels.py`)

1. Twilio sends a WhatsApp message (`From`, `Body`) to `POST /whatsapp`; Bhav replies in TwiML `<Message>`.
2. Each phone number gets a small profile (crop, quantity, district, language) in `data/channel_users.json`, so the next day just "भाव" repeats the answer.
3. A call hits `POST /ivr/voice`: Bhav greets in Hindi and opens a speech `<Gather>` in `hi-IN`; Twilio sends the transcript to `/ivr/answer`; Bhav speaks the answer back and listens again.
4. The web app's **व्हाट्सऐप** tab is a simulator using `POST /api/chat`; its phone button uses the browser's speech recognition and text-to-speech to mimic the call.

Going live needs a Twilio (or Meta/Exotel) account and a public HTTPS URL, e.g. `ngrok http 8000`.

## 8. Design and front ends

One design system, written once as JSON, drives both apps, so the web and Android look and read the same in Hindi and English.

**Design system** (`design/`)

- `tokens.json`: light and dark colours, iOS-style type scale (34/28/22/20/17…), spacing, radii, motion; six crop identity colours (potato terracotta, wheat gold, paddy green, sarson yellow, onion rose, tomato red); time-of-day sky gradients; quick-action colours.
- `icons.json`: 45 hand-drawn 24×24 line icons (no emoji anywhere).
- `strings.json`: 191 UI strings in हिन्दी and English.
- `build.py` generates `static/css/tokens.css`, `static/js/{tokens,icons,strings}.js` and `mobile/src/design/*.ts`. `logo.py` renders the app icon set with Pillow.

**Logo.** A sunrise over a sown field, furrows leading to the sun, with भ standing on the horizon; rendered as the squircle icon, Android adaptive icon (background + foreground + monochrome), splash and favicon, plus an SVG for the web.

**Web app** (`static/`): vanilla ES modules, no build step. Sidebar on desktop, floating glass tab bar on phones, iOS-style grouped lists, segmented controls, steppers, switches and sheets. Pages: Today (sky header, name greeting, crop-coloured "today's deal" pass with a self-drawing sparkline, quick actions), Markets, Prices (Stocks-style chart with range band), Slip, WhatsApp simulator, Atlas, Settings, About, and a Design System page showing every component.

**Android app** (`mobile/`): Expo SDK 58 with the same screens and settings saved in AsyncStorage; glass via `expo-blur` `BlurView` targeting a `BlurTargetView`.

**Performance choices**

- Liquid glass only on the navigation layer. The SVG displacement-map refraction runs on the tab bar alone, and Settings offers Full, Reduced or Off.
- Web animations move only transform and opacity; no background animation.
- Android count-up and sparkline drawing run on the UI thread with Reanimated (`useAnimatedProps`), not the JS thread.

**Hindi on Android — the fixes that mattered**

1. Inter has no Devanagari, so Android mis-measured Hindi: Hindi text now uses the system font.
2. Noto Sans Devanagari has only Regular and Bold, so weights snap to those two; this stopped "…" truncation.
3. Short centred labels take the full row width, and button labels are one line that never shrinks.

## 9. Testing and verification

All 22 automated tests pass, including when run from the unpacked submission zip, and every screen was checked visually on the web and the Android emulator.

**Automated tests** (`tests/test_bhav.py`, run with `python -m pytest -q`, about 10 s)

| Area | What is checked |
| --- | --- |
| Money engine | Cheapest vehicle; net = gross − every cost; best = highest net; stale reports never recommended; pooling never costs more |
| Hold/sell | Verdict consistent with the range |
| MSP | No MSP for potato; paddy = ₹2,441, KMS 2026-27 |
| Slip audit | Sample slip flags weight, commission and rate; a fair slip passes |
| Parsing | Hindi, Hinglish, bori, ton and Devanagari digits |
| Answers | Contain the real rupee figure; no emoji |
| Channels | WhatsApp remembers the farmer; webhook returns TwiML; IVR greets and answers |
| API | Every GET endpoint returns 200 |

**Manual checks**

- Web in the in-app browser: desktop and 375 px phone width, light and dark, no horizontal overflow.
- Screenshots rendered with headless Microsoft Edge from shareable links such as `?d=Kannuj&c=Potato&n=Ramu&lang=hi#home`.
- Android: Expo Go on a Pixel 10 emulator through `adb reverse`; first-run setup, Ask, Markets, breakdown, Prices, Slip, Atlas, light and dark; screenshots with `adb exec-out screencap`.
- Demo video: `adb shell screenrecord` while a script tapped through the app, re-encoded to 720p with ffmpeg (3 MB).

Not verified: the Claude features (no API key), a live WhatsApp/phone number, and a standalone APK.

## 10. How to run, rebuild and submit

From the `bhav` folder, four commands cover everything: run, refresh data, retrain, package.

**Run the backend and web app**

1. `python -m pip install -r requirements.txt`
2. `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000` (about 15 s to start; it also pulls today's Agmarknet reports)
3. Open `http://localhost:8000`. Optional `bhav/.env`: `ANTHROPIC_API_KEY=…` to turn on Claude, `BHAV_DISABLE_LLM=1` to force offline mode.

**Run the Android app (Expo Go)**

1. Install Expo Go from the Play Store.
2. In `bhav/mobile`: `npx expo start`, then scan the QR code with the phone on the same Wi-Fi.
3. In the app, Settings → सर्वर का पता (server address) → `http://<your PC's IP>:8000`. On an emulator, `adb reverse tcp:8081 tcp:8081` and `adb reverse tcp:8000 tcp:8000` make `localhost` work.

**Refresh data and retrain**

1. `python collectors/agmarknet_daily.py --days 365` (resumable)
2. `python ml/build_dataset.py`
3. `python ml/train.py` (about 90 s)
4. `python ml/opportunity.py`

**Change the look:** edit `design/*.json`, run `python design/build.py`; for the icon, `python design/logo.py`.

**Build the submission:** `python submission/make_zip.py` writes `submission/Bhav_submission.zip` (12.5 MB, limit 20 MB): one-pager PDF, demo video, architecture image, 16 screenshots as JPEG, form answers, and the source with model and processed data. It leaves out `node_modules`, raw downloads, logs and stored phone numbers.

## 11. Known limits and next steps

Three things are built but not yet proven live; each has a clear next step.

| Limit | Why | Next step |
| --- | --- | --- |
| No standalone APK | React Native's native build makes paths over Windows' 260-character limit; `LongPathsEnabled` still reads 0 | Enable long paths as administrator and reboot, or build in Expo's cloud (EAS) |
| Claude features untested | No API key on this PC | Add the key to `bhav/.env`, run `python scripts/claude_check.py` |
| WhatsApp and IVR not on a real number | Needs a Twilio/Meta/Exotel account | Point a Twilio sandbox and number at `/whatsapp` and `/ivr/voice` |
| Paddy prices mix varieties | Agmarknet's "Paddy (Common)" includes fine grades | Variety guard + Tukey fences in place; per-variety data later |
| Distances are straight-line × 1.3 | No road routing yet | Use a routing service (e.g. OSRM) |
| Forecast only gives ranges | Prices behave close to a random walk | Keep it honest; add arrivals forecasts if data allows |

Also planned: voice input inside the Android app (needs a native build) and price alerts ("tell me when Sitapur crosses ₹900").

**Sources:** [Agmarknet](https://agmarknet.gov.in/) · [UPAG](https://upag.gov.in/) · [data.gov.in](https://data.gov.in/) · [india-mandi-arrivals](https://github.com/herrrickshaw/india-mandi-arrivals) · [agri-commodity-tracker](https://github.com/herrrickshaw/agri-commodity-tracker) · [KMS 2026-27 paddy MSP, The Pioneer](https://dailypioneer.com/news/govt-hikes-paddy-msp-by-rs-72-to-rs-2441-qtl-sunflower-seed-sees-steepest-rise-at-rs-622)
