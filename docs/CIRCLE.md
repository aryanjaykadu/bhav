# Farmer circle

[Open the demo](https://aryanjaykadu.github.io/bhav-live/?lang=en#circle) · [हिंदी](https://aryanjaykadu.github.io/bhav-live/?lang=hi#circle)

A farmer can list a crop for sale or describe a load they want to buy. Each listing contains a crop, district, whole quintals and rupees per quintal. Filter by district, crop or direction. **My activity** collects your own listings and posts you have answered.

## Pick a mode

| | Offline app, local HTML and GitHub Pages | Connected Bhav server |
|---|---|---|
| Browse | Clearly labelled examples and your drafts | Shared board, newest listings first after your own activity |
| Create | Save on this device | Explicitly publish for seven days |
| Respond | Share your own draft as text | Send or change a private price reply for the listed quantity |
| Manage | Remove a draft | Shortlist, withdraw, accept, cancel, or close |

The native app uses local mode while Server is blank. Drafts stay local when connecting. GitHub Pages needs an initial internet connection. Use the installed app or downloaded HTML for airplane mode. Browser storage settings may prevent local saving.

## Try a two-person negotiation

1. Run the backend from the repository root with the dependencies in `requirements.txt`. For a reproducible local demo on a laptop, set `BHAV_AS_OF=data` and `BHAV_REFRESH_HOURS=0` before starting `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`.
2. Open [Farmer circle](http://127.0.0.1:8000/?lang=en#circle) in a normal window and a private window. They must use different browser storage. On two phones, set the same trusted HTTPS server in Settings.
3. In the first window post 22 quintals of potatoes in Kannauj for ₹765/q. In the second, refresh the board and reply at ₹710/q.
4. Refresh the first window and shortlist the reply. Refresh the second to see the status. Withdraw the reply to reopen the listing or close the post as its owner.

Shortlisting is an expression of interest. The selected respondent can accept the exact posted quantity and selected price, creating a persistent agreement visible only to both participants. Either may cancel it. Both can optionally share or remove their phone number within seven days of agreement. Agreement records expire after 90 days. Numbers are visible only to the counterpart, who may copy them. Cancellation clears the stored numbers. Parties arrange inspection, delivery and payment independently. The board uses private device keys, and identity, payment and delivery verification require external services.

## What triggers warnings?

- **Price drop watch** appears when at least 20% of the historical cases in the district model's leaf experienced a decline of at least 5% over seven days. The display uses the rounded group frequency. The 20% threshold is a product choice. [Evaluation](FIELD.md).
- **Trip warning** takes priority if a buyer offers less than the whole-rupee break-even price. Change the offer on Home to see it immediately.
- **Listing check** compares the draft price with the median of up to 15 recent district reports. It flags a difference greater than both 15% of the median and three scaled median absolute deviations. The scale factor is 1.4826. Unit mistakes, crop grades and local conditions can all explain an unusual price.

The listing check requires at least seven ordered reports within 25 days. It drops observations before gaps longer than four days. The latest report must fall within four days of the **snapshot**. Check its printed date. Historical data does not establish today's fair price. The prompts appear within the app and do not run in the background.

## Storage and scope

The API stores listings and bids in SQLite under `BHAV_STATE_DIR` or `~/.bhav`. Use a persistent directory on one server. The owner key stays in local device storage and is sent to the server when accessing the board. The database stores a digest. Clearing storage loses access to previous posts. Closing a listing deletes its replies. Expired rows are removed on the next board request. Shared text copies cannot be revoked.

The board returns up to 150 posts, with ten open posts per device key and 40 replies per post. Structured fields avoid publishing free-form personal information. A new device key is easy to obtain, so these limits do not establish identity. A public rollout would need moderation, abuse controls and an account recovery process.

## Checks

```sh
python -m pytest tests/test_circle.py -q
node --test tests/circle.test.mjs
```

For an end-to-end test, install Playwright for Python and Chromium, then run `python scripts/verify_circle.py`. The script starts a temporary local server with isolated storage and checks a full negotiation in two browser contexts.

To rebuild the icon set, install Playwright for Python and its Chromium browser and run `python design/logo.py`. Edit the colour source in `design/tokens.json` and run `python design/build.py` to regenerate the native and web theme files.

## Planning a split trade

<p align="center">
  <img src="img/trade-en.png" width="44%" alt="Example split sale for two bids in English">
  <img src="img/trade-hi.png" width="44%" alt="दो खरीदारों के लिए बिक्री की उदाहरण योजना">
</p>

Open **New listing** and enter quantity and price. For a seller the price is a minimum, for a buyer it is a maximum. The planner uses the last loaded board, independent of display filters. Refresh before negotiating. In the browser demo and offline app, the counterparties are examples. Server mode uses the connected board.

For the same crop and district, Bhav excludes your own and reserved lots, then takes the best available price first until the requested quantity or price limit is reached. A partially filled last lot is allowed. At ₹800/q, a 50 q Kannauj potato sale matches 25 q at ₹820 and 15 q at ₹805, leaving 10 q. At ₹810 only 25 q qualifies, with the next bid ₹5/q short.

The calculation assumes divisible loads and equal grade. Transport, fees, minimum lots and counterparty reliability can change the outcome. The model separately shows how often similar historical district prices fell. Planning sends no offers and reserves no stock.

To check settings and demo trades after exporting the web app, install Playwright with Chromium and WebKit and run `python scripts/verify_settings.py build/site`.
