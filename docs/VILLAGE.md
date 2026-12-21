# Bhav 3.1 · Village hub

For Bluetooth discovery, authenticated nearby exchange and real road routing in 3.2, see [Nearby Mesh and offline roads](NEARBY_ROADS.md).

[Open the English demo](https://aryanjaykadu.github.io/bhav-live/?lang=en&d=Kannuj&c=Potato#village) · [हिन्दी](https://aryanjaykadu.github.io/bhav-live/?lang=hi&d=Kannuj&c=Potato#village)

## Village Mesh

Create a bulletin on one phone while offline, select Show bulletin QR, then use Scan a bulletin QR on another phone and photograph the first screen. A saved QR image also works. The browser version uses a camera or image input. Importing the same ID again is idempotent. A recipient can forward the record to a third device.

The QR carries one record. Text packets carry up to 20, and the local board retains at most 100 active records. Records expire seven days after original creation. Inputs, packet lengths, timestamps and quantities are validated. Conflicts on the same identifier are rejected. The text packet can be shared through the operating system and imported by pasting it. A bulletin includes crop, district, side, quantity, rate, random identifier and timestamp. Contact information, accounting records and private credentials are excluded.

This is explicit store-and-forward by QR or packet. Availability of an operating-system nearby transport depends on the phone. The app has no background Bluetooth discovery or automatic propagation. Imported listings are unverified, and receiving a bulletin creates no online listing or agreement. Removing a local bulletin cannot revoke a forwarded copy.

The QR libraries are vendored from qrcode-generator 2.0.4 (MIT) and jsQR 1.4.0 (Apache-2.0). Their licenses are in static/js/vendor.

## Supply chain optimizer

Add a sell bulletin directly to the collection plan, then enter its position relative to the depot. Up to six collection points can be active. Every point must fit into a truck without splitting its load. Negative coordinates represent west or south. The road factor scales straight-line distance to estimate road distance. Each route starts and returns to the depot.

For each nonempty subset of points whose combined weight fits truck capacity, enumerate all visit orders and keep the shortest route. Dynamic programming over point subsets finds a partition that minimizes integer cost per trip (rounded distance times rate plus dispatch fee). Compare against one trip per point. Allocate total freight proportionally to weight using cumulative rounding so every rupee is accounted for. No live GPS, road routing, congestion or loading constraints are assumed. Confirm the real route and costs before booking.

With the default four points, capacity 60 q, ₹24/km, ₹300 dispatch and 120% road factor, the solution uses two 45 q trips for ₹1,309. Separate trips cost ₹2,308. Estimated savings are ₹999.

## Financial Copilot

Enter one short transaction at a time, such as diesel 850, डीज़ल ८५०, or sold 12000. The local language rules recognize six categories and Devanagari digits. Review the amount and category before confirmation. Ambiguous or multiple amounts are rejected. Use keyboard dictation if the operating system provides an offline voice pack. The native app can read the cash summary through the phone's speech service.

Starting cash plus received income less paid expenses gives cash balance. Expected receipts and future expense assumptions project cash and any funding gap. Paid and planned expenses divided by expected harvest give a whole-rupee break-even cost per quintal. From the logistics plan, Review freight in ledger prefills a proposed cost for confirmation. No payment is sent and no entry is recorded automatically.

The ledger is capped at 500 local rows. It is a cash planning tool and does not provide a formal audited account, lending decision, tax calculation or bank connection. The text parser and route optimizer are deterministic. They do not need a trained model or cloud service.

## Android offline check

<img src="img/village-finance-android.png" width="300" alt="Hindi financial copilot showing saved freight, remaining cash and funding gap in airplane mode">

The signed ARM Android APK launched in airplane mode in 2.386 seconds on the available API 37 emulator. The emulator increased the requested 2 GB memory allocation to 4 GB (4,005,308 KiB reported by the guest). A QR captured from the browser was successfully imported through the Android photo picker. The Hindi route calculation showed ₹999 savings and transferred ₹1,309 freight into the ledger for review. Confirming changed cash to ₹3,691, projected a ₹309 funding gap and persisted after a force-stop and relaunch. Proportional process memory was 216,454 KiB after QR import and 236,890 KiB after the finance operation. Physical low-end device and actual phone-to-phone optical capture testing remain necessary.

## Reproduce the checks

```sh
node --test tests/village.test.mjs
python scripts/jury_demo.py
python scripts/verify_village.py
```

The browser check exchanges an actual QR image between isolated contexts with networking disabled, verifies replay deduplication and persistence, exercises the collection plan and confirms Hindi/English ledger entries. The public demo can be passed as an optional URL. This tests the software path rather than camera focus and physical proximity across different device models.
