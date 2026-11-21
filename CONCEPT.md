# Bhav · भाव

**Sahi bhav. Sahi samay.** The right price, at the right time, in the farmer's own words.

Bhav is market intelligence for India's small farmers. It runs on the government's own mandi data and is honest about what nobody can know.

---

## The insight that changes the product

We pulled **a full year of real Agmarknet data**: 161,000 daily reports from 258 Uttar Pradesh mandis, six crops, with arrivals. Then we asked two questions.

**1. Can AI predict tomorrow's mandi price?**
Not usefully. We trained a gradient-boosted quantile model with 18 features and tested it on 45 days it never saw. Its point forecast did **not** beat "the price stays where it is". Every app that promises "sell next Tuesday" is selling noise.

**2. Is there money farmers can be sure of today?**
Yes, a lot of it. For every district, crop and day, we compared the home-district price with the best mandi within 150 km, *after paying freight*. Median extra money per quintal:

| Crop | Median extra ₹/q | Days the home mandi was already best |
|---|---|---|
| Paddy | ₹303 | 17% |
| Tomato | ₹423 | 18% |
| Onion | ₹242 | 25% |
| Potato | ₹185 | 14% |
| Mustard | ₹156 | 31% |
| Wheat (most uniform crop) | ₹66 | 21% |

These are upper bounds, since part of the gap is variety and grade differences. Still, the conclusion is clear: **where you sell matters far more than when.** So Bhav is built around *where*, and uses AI for what it is good at: understanding the farmer, reading documents, and putting an honest range on the future.

---

## The products

One brand, one-word features, Apple-style.

| | What it does | Built on |
|---|---|---|
| **Bhav** | Ask by voice or text in Hindi, Hinglish, Awadhi or Bhojpuri. Get a spoken Hindi answer. | Claude (language), deterministic engine (₹) |
| **Bhav Net** | Ranks every mandi within 160 km by **money in hand** after freight (cheapest vehicle mix), commission, mandi fee and labour. Flags the "quote trap". | Live Agmarknet prices, 10-day level per mandi |
| **Bhav Pulse** | Calibrated P10–P90 price range for 7/14/28 days, plus best month to sell. Proves its own honesty: 80% of unseen outcomes land inside the band. | Quantile GBM trained on a year of real data, conformal calibration |
| **Bhav Hold** | Sell, hold or **split**? Weighs the Pulse range against cold-storage rent and shrinkage. Abstains when data is thin. | Pulse + crop storage economics |
| **Bhav Tide** | Live arrival-surge alerts. On surge days tomato trades ~8% below other mandis; onion and mustard ~1–2%. | Agmarknet arrivals, measured over 5,000+ surge days |
| **Bhav Parchi** | **Photograph the mandi slip.** Bhav reads the handwriting and audits weight vs bags, arithmetic, every deduction, and your rate vs the official price. It tells you in rupees what you were short-changed. | Claude vision + deterministic audit |
| **Bhav Saath** | Neighbours share one truck to the same mandi, so freight per quintal drops for everyone. | Vehicle-mix optimiser |
| **Bhav Atlas** | For government: a live district map of distress. **Today it shows common paddy trading 14–23% below MSP across most UP districts**, ranked into procurement-centre priorities. | Real mandi data + farmers' questions |
| **Bhav Shield** | Trust rules everywhere: dated prices, stale mandis excluded, variety outliers removed, "no MSP" said plainly, AI never does arithmetic. | Design principle |

---

## Why this is new

1. **Honest AI.** Bhav publishes its own model card and refuses to fake certainty. In agri-tech, where advice moves a family's income, that is the differentiator.
2. **Parchi creates data that doesn't exist.** Agmarknet records what mandis *report*. Every audited slip records what a farmer was *actually paid*, the ground truth that exposes under-weighing and illegal cuts at scale.
3. **Farmers become the state's sensor network.** Atlas fuses mandi reports with farmers' questions, so procurement can move to where distress is happening this week.
4. **It runs on public infrastructure.** Agmarknet 2.0 public API, UPAG and data.gov.in, under the Government Open Data License. Any state can deploy it.

---

## What's real today

- Live collector for the Agmarknet 2.0 public API: one year back-filled, refreshed on every server start (including **today's** reports).
- Trained, calibrated Pulse model with a published held-out evaluation.
- FastAPI backend, liquid-glass web app, and a native Android app (Expo / React Native) with a release APK.

## Honest limits

- Market-level prices carry variety and grade noise. Bhav uses 10-day levels and excludes outliers, but a farmer's own lot may differ.
- District distances are straight-line × 1.3 between district HQs, not road routing.
- Parchi needs Claude (an API key). Without one, the demo uses a clearly labelled sample slip.
- MSP for paddy is KMS 2025-26 (₹2,369), the latest in the UPAG extract. Verify the current season.
