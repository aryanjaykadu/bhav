# Bhav field build

The shared Android and iOS app is under `mobile/`. The separate Swift project under `ios/` remains a different client. The field app uses Expo Router and React Native. The Motor check screen hosts an Expo UI native button backed by SwiftUI or Jetpack Compose Material 3. Most interface elements use the project's existing design system.

## Reproduce it

Run from the repository root with Node 24 and the project Python requirements.

```sh
python ml/field_risk.py
python ml/verify_field.py
python ml/verify_replay.py
node --test tests/field.test.mjs tests/motor.test.mjs tests/replay.test.mjs tests/circle.test.mjs
python -m pytest -q
cd mobile
npm ci
npx expo lint
npx tsc --noEmit
npx expo export --platform ios
```

Build from a fresh checkout with `npx expo run:android --variant release` or on macOS with `npx expo run:ios --configuration Release`. Native microphone streaming requires a native build. The GitHub Actions workflow **Bhav mobile simulator** also builds the Expo app on macOS. It does not sign for physical iPhones. For Android on Windows use a short checkout path and a recent Ninja. The local demo build used short CMake staging directories for Reanimated and React Native Audio API and a shortened Gesture Handler CMake output path to avoid MAX_PATH. A Linux build avoids these Windows path constraints. Keep the whole checkout because Metro also reads `static/js` and `scripts`.

With Server blank, the app uses a dated pack. To connect the full backend, enter its trusted HTTPS URL in Settings. A slip photo goes to that server only after choosing the camera or library. The web and mobile motor check never post audio to the server. Web microphone permission requires a secure context such as HTTPS or localhost.

## What runs on the phone

- **Market arithmetic** uses the union of the saved market shortlists for 25, 50, 100 and 200 quintals. The native app recomputes trip counts and costs for the exact entered quantity. It can miss a market outside these shortlists. Rounded source levels may move estimates by a few rupees. The static website still uses the nearest preset quantity and default costs. Use the API for a full live comparison.
- **Break-even bid** solves for the first whole rupee per quintal where destination proceeds match or beat the local or nearest comparison. It divides the baseline net plus destination freight and labour by the quantity remaining after percentage fees. It hides when both markets are the same or the denominator is invalid. Grade, route and cost assumptions need confirmation.
- **Seven-day downside model** is a depth-limited decision tree with at least 300 cases per leaf. It uses crop indicators and the spike, trend and range of seven recent district medians. It requires seven reports in ten elapsed days and a latest report within three days of the data snapshot. A stale snapshot is historical even if these tests pass. The ratio shown is the training event frequency in the selected leaf. It may pool crops and districts.
- **Motor check** records up to four seconds in memory. It averages samples into an 8 kHz stream and computes a Hann-windowed FFT over 1,024 samples. It summarises energy across 14 bands from about 39 Hz to 3.1 kHz. The median pattern and within-recording variation form a local reference. A Hellinger distance measures change. Silence, excessive clipping, a lack of distinct tones or inconsistent frames can cause rejection. Thresholds are heuristic. A different load, phone or noisy environment can look like a change. A steady unrelated tone can pass. The score is neither a fault probability nor an engineering safety check. Save one reference per category, delete before changing machines, and repeat under comparable conditions. [Motor check](MOTOR.md) adds an offline camera suggestion and non-contact floor vibration comparison. The phone must stay off the machine.
- **Offline access** includes simple typed questions, truck pooling, a sample slip, market estimates and price history. Detailed storage recommendations, live updates, slip photo processing and remote channels need the server. Device voices depend on installed language support.

## Evaluation

The [nine-week comparison and loss-limit calculator](REPLAY.md) have a separate historical evaluation.

The event is a decline of at least 5% in the rounded daily district median on exactly day seven. We exclude pairs without that date. The training labels end before 6 October 2026. The later test period ends with targets on 20 November 2026. There are 53,051 training examples and 6,623 test examples. Brier score is mean squared probability error, where lower is better. The model achieved 0.11242 versus 0.12911 for the training frequency per crop. ROC AUC was 0.7812. These are correlated district-day observations from one historical period. They cannot establish field outcomes or generalisation to new seasons. The model file includes the metrics. Predictions run directly in JavaScript. The original Pulse price model stays on the backend.

To refresh the native data, first run `python scripts/export_static.py`, then `python scripts/field_pack.py` and rebuild the mobile app. The checked-in snapshot is dated 20 December 2026. The native pack is about 508 KB. The 1,031-byte model size refers to the generated JavaScript file on this build, excluding inference code, dependencies and the app itself.

For field validation, use a phone and machine split, hold out entire sites and compare predictions with independently recorded mechanic findings. Include healthy runs, load changes and wind. Report missed faults, false alarms and rejection rates separately. Benchmark startup, recording latency, memory and battery on a real low-memory handset before promising compatibility.
