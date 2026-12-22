# Bhav 3.2 · Nearby Village Mesh and offline roads

## Automatic exchange on Android

On two supported Android devices, open Village hub, allow nearby permissions, enable Bluetooth and enter the same private village phrase of at least 12 characters. Choose Start nearby sharing. Leave the hub open in the foreground. Discovery, connection attempts, authenticated synchronization and forwarding of new records occur automatically. The peer count indicates authenticated connections. Stop sharing or leave the hub to close the session. Airplane mode may disable Bluetooth and Wi-Fi; turn the local radios back on with internet access still disabled.

The local Expo module uses [Nearby Connections](https://developers.google.com/nearby/connections/overview) with the cluster strategy and low-power discovery, advertising and connections. Random endpoint names contain no user identity. Only one endpoint of a discovered pair initiates a request. Before sending any bulletin, each endpoint checks an HMAC-SHA256 proof bound to the raw channel authentication token and the sender name. Use a strong, private shared phrase. The phrase is kept only for the current session. Up to four peers and five packets per board update are permitted, each packet has at most 20 bulletins, and the JavaScript validation, expiry and replay deduplication still apply. Received records are unverified, and financial entries, private credentials and payment details are never transferred. The module uses Google Play services, including its SDK usage analytics. It never opens a web server or sends data via a Bhav cloud endpoint.

The Android module is compiled as an Expo local module under mobile/modules/bhav-mesh. Apple and browser clients can use QR and text exchange. Cross-platform native discovery and actual physical radio interoperability are pending device testing.

## Directed offline road data

The built-in Kannauj pack was compiled from 1,205 OpenStreetMap ways retrieved via Overpass on December 21, 2026. After access filters, the data includes 16,224 nodes and 31,884 directed edges. The JavaScript data is roughly 619 KB. It contains source date, geographic bounds, query and raw snapshot checksum.

Select Route optimizer and load the **Kannauj road example**. Coordinates are actual latitude and longitude. The app snaps each location to a mapped node within 500 m and calculates directed least-distance paths using Dijkstra's algorithm. Road length is accumulated along OSM way geometry. A straight-line access estimate accounts for the distance between a pickup location and its snapped node. The trip sketch shows the selected road geometry. Locations outside the loaded map or disconnected road nodes return an explicit error.

The four-point example yields two 45 q trips, about 6.887 km and 12.561 km, for ₹1,066 compared with ₹1,858 separately. Estimated savings are ₹792. The original estimate-only workflow remains available when a road map is unavailable.

Road access tags and one-way streets are considered. The routing graph does not model every turn restriction, temporary closure, truck dimension, surface condition, traffic or time-based restriction. It is a distance and freight planning tool; confirm the actual route before dispatch.

### Other regions

Generate a small local road map on an internet-connected computer, then import the JSON file into Village hub using **Import local road map**. For example, the following command generates another local OSM excerpt:

```sh
python scripts/build_roads.py --fetch --bounds 26.94 79.78 27.16 80.05 --name Kannauj --output kannauj-road.json
```

The app validates the file, limits its size to 1.5 MB and stores it locally. A custom map opens a plan with an actual road node as depot and blank pickup coordinates. Fill latitude and longitude for each point to calculate without internet. The bundled Kannauj example can be restored separately.

### Data license

© OpenStreetMap contributors. The derived road graph in static/js/road-pack.js and exported JSON maps are distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/), with [source attribution](https://www.openstreetmap.org/copyright). The application source and generated road data are separate.

## Android verification

<p align="center">
  <img src="img/mesh-active-android.png" width="300" alt="Hindi nearby discovery running with zero connected peers">
  <img src="img/road-result-android.png" width="300" alt="Hindi road routing result and OpenStreetMap route geometry">
</p>

The signed ARM Android APK was installed on an API 37 emulator with two virtual CPU cores. The emulator raised its requested 2 GB RAM allotment to 4 GB (4,007,036 KiB guest memory). Mobile data and Wi-Fi were disabled, and Bluetooth was enabled. The app requested and received the Android nearby permissions, successfully started advertising and discovery in low-power mode, and showed zero connected peers. Stopping the session produced the corresponding advertising/discovery shutdown events. The road screen rendered the ₹1,066 cost and ₹792 saving without internet. Proportional process memory measured 202,951 KiB during discovery and 226,768 KiB on the road results screen.

The emulator does not establish two-device radio interoperability. Physical low-end phone tests, real pairing and packet delivery across two phones remain outstanding. The 3.2.1 build corrects the Wi-Fi state permission failure found during the earlier Android startup check.

## Reproduce

```sh
node --test tests/village.test.mjs tests/roads.test.mjs
python scripts/jury_demo.py
python scripts/verify_village.py
```

Android native proof tests can be run after Expo Android prebuild with Gradle task :bhav-mesh:testDebugUnitTest. Browser tests exercise QR transfer, multi-packet deduplication, real road routing, custom map import and ledger integration. The HMAC tests check shared phrase, channel token and endpoint binding. Radio interoperability requires two nearby compatible hardware devices; emulator startup is an additional smoke test.
