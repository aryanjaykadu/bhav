# What if I wait a week?

The buyer comparison asks what a trip would pay after costs. Price replay asks a different question. If the local district price moved as it did in similar past weeks, how much would the gross value of the unsold crop change?

## How to read the result

Use the [Kannauj potato example](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home). The most recent district median is ₹705 per quintal on 19 December 2026. Select 50% of a 50-quintal load.

One past week in Agra went from ₹526 to ₹501 per quintal. Applying that percentage change to 25 quintals at ₹705 gives about **−₹838**. That is the middle of the nine examples. Lower and Higher are the second and eighth values in sorted order. Open the disclosure to see all nine weeks in order of similarity.

The loss limit uses the worst percentage fall across all nine. For each whole quintal, the worst replayed loss is the current district price multiplied by that fall. Divide the entered rupee limit by this per-quintal loss, round down and cap at the available whole load. If no example fell, all whole quintals fit this historical test. The screen rounds the selected share's worst loss up to the next rupee.

In the example, the largest fall was from ₹752 to ₹621 in Sitapur. At ₹705 that is about ₹122.81 per quintal. A ₹1,000 limit covers eight whole quintals in these examples. It cannot guarantee future proceeds.

## Retrieval method

- [Build the archive](../ml/replay.py) from the checked-in district panel. Aggregate reports to rounded daily medians. Keep only cases with an observed price exactly seven calendar days later and a target before 6 October 2026. Sample up to 16 cases per crop per calendar week with a fixed seed. The archive contains 4,310 cases for wheat, mustard, paddy, potato, onion and tomato.
- [On the phone](../static/js/replay.js), take seven increasing reports spanning at most ten days. The last must be within three days of the snapshot date. Use relative distance from the median, the ratio of the latest three-report median to the earliest three-report median minus one, and range divided by the median.
- Compare within crop by Euclidean distance in thousandths. Require a distance at most 75. Select the nine nearest cases with outcome windows that do not overlap each other or the input window. Omit the tool if fewer qualify. These choices are heuristics.
- Reprice the held quantity under each observed move. The source districts may have different grades, seasons and market conditions. The simulation holds everything except price and quantity fixed. It excludes storage, spoilage, transport, forced selling and fees. It is separate from the district downside classifier.

## Later-period evaluation

Run `python ml/verify_replay.py` from the repository root with the project requirements and Node installed. The verifier runs the shipped JavaScript against eligible queries starting 6 October 2026, with outcomes through 20 November 2026.

| Check | Result |
|---|---:|
| Eligible district and date pairs | 6,623 |
| Queries with nine matches | 5,435 |
| Queries without enough matches | 1,188 |
| Actual price within the displayed lower and higher scenarios | 3,201 of 5,435 |
| Actual price below the worst matched outcome | 462 of 5,435 |
| Median scenario mean absolute error | ₹115.19/q |
| Unchanged price mean absolute error on the same queries | ₹116.04/q |

The difference in average error is small. Neighbouring dates and districts are correlated, and one period cannot establish performance across seasons. The examples are useful for examining exposure. They do not form a calibrated prediction interval.

## Reproduce

```sh
python ml/replay.py
python ml/verify_replay.py
node --test tests/replay.test.mjs
python scripts/jury_demo.py
```

The archive is about 130 KB of uncompressed JavaScript. Its regeneration uses the original training split. Reassess the date split and rerun the checks before changing the history or thresholds.
