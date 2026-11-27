# Bhav — Commercial Plan

Nov 27, 2026 · Aryan Kadu

Farmers use Bhav free, and no mandi or trader can pay for a better rank; money comes from FPO subscriptions, government Atlas licences, and disclosed fees on storage, warehouse loans and pooled trucks that farmers choose to book.

## Who pays

![Who pays](img/who-pays.png)

The farmer's answer is the product everyone else pays to reach: FPOs pay for it across their members, governments for the district picture it builds, and partners for the bookings it brings, while the ranking itself stays out of reach of anyone's money.

## Revenue lines and launch pricing

Four paying customers, none of them the farmer. Prices below are proposed launch prices to test with the first buyers, not validated ones.

| Line | Who pays | What they get | Proposed price | When it earns |
| --- | --- | --- | --- | --- |
| Bhav for FPOs | Farmer Producer Organisations | Members' stock in one view, pooled trucks, group sell plans and alerts, slip audits, season report | ₹2,499 / month up to 500 members | Month 3 of the pilot |
| Bhav Atlas | District and state agriculture or marketing departments | Live map of below-MSP selling and arrival surges, farmer demand by crop, ranked procurement actions, weekly report | District licence, priced per tender | After one district proves the weekly report is used |
| Storage and warehouse loans | WDRA warehouses, cold stores, banks and NBFCs lending against warehouse receipts | Qualified farmers who were advised to hold, with crop, quantity and district | Fee per completed booking or sanctioned loan, shown to the farmer | Once one warehouse and one lender sign |
| Pooled transport | Transporters | Full loads planned by Saath, booked in advance | Fee per completed trip, shown to the farmer | Once transporters sign in the pilot district |

Aggregated, anonymised price and net-realisation data (never farmer records) can later be sold as an API to agri-fintech and insurers; it is left out of the plan until the core lines work.

## What is already built

Every revenue line already has a working entry point in the product; what is missing is the partner on the other end.

| Line | Built and tested | Still needed |
| --- | --- | --- |
| Free farmer product | Money-in-hand ranking, Sell Planner, slip audit, WhatsApp with a forwardable price card, missed-call line that calls back in Hindi, Android and iPhone apps, 28 automated tests | A live server, a WhatsApp number and a phone number |
| FPO plan | Sales page at `/business` with plans and a lead form; Saath truck pooling | A member dashboard for FPO managers (the main build for the pilot) |
| Atlas | District map and ranked actions at `/api/atlas`, in the web app and on iPhone | A weekly PDF report for the district officer |
| Storage and loans | iPhone Planner shows a storage-and-loan offer only when holding is the advice, with consent and fee disclosure; requests go to `/api/leads` | A signed warehouse and lender, and an export to them |
| Pooled transport | "Book this vehicle" in Saath, sent to `/api/leads` | Signed transporters and a booking confirmation flow |

Leads are stored on the server's private disk and exported with an admin token (`GET /api/leads`).

## Go-to-market

![Go-to-market](img/go-to-market.png)

Each phase starts only when the gate before it is met: the pilot must show farmers gaining money per sale and an FPO willing to pay before Bhav charges anyone. Distribution runs through FPOs, Krishi Vigyan Kendras and village WhatsApp groups (the forwardable price card), not app-store advertising.

## Launch checklist

The code is ready to deploy; these steps need your accounts, payment details or signature, so only you can do them.

- [ ] **Server:** create a Render account, then New → Blueprint → the `bhav` repo (`render.yaml` sets up a Docker web service in Singapore with a 1 GB disk for farmer profiles). Set `PUBLIC_URL` to the service URL.
- [ ] **Claude:** create an Anthropic API key and set `ANTHROPIC_API_KEY`; then run `python scripts/claude_check.py` once against the live server.
- [ ] **WhatsApp:** in Twilio, connect a WhatsApp sender (sandbox first, then a business number) and point incoming messages to `PUBLIC_URL/whatsapp`.
- [ ] **Phone and missed-call line:** buy a Twilio number that can receive and place calls in India; set its voice webhook to `PUBLIC_URL/ivr/voice` (talk) or `PUBLIC_URL/missed` (missed-call line). Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_NUMBER`.
- [ ] **Contact and admin:** set `BHAV_CONTACT_EMAIL` (shown on privacy, terms and business pages) and a long random `BHAV_ADMIN_TOKEN` for lead exports.
- [ ] **Apps point at the server:** put the server URL into the iPhone and Android apps' default server setting.
- [ ] **iPhone:** Apple Developer Program, an App Group `group.in.bhav.app`, then TestFlight; App Store listing with the privacy page URL.
- [ ] **Android:** Google Play Console, then build the APK or bundle with EAS (the local Windows build is blocked by the long-path limit).
- [ ] **Business:** a legal entity or sole proprietorship, a bank account, and GST registration once revenue crosses the threshold that applies.
- [ ] **Pilot partners:** one FPO in Kannauj, one WDRA warehouse, one lender and two transporters willing to try it for a season.

## Costs and the metrics that prove it

The fixed cost of running Bhav is small; the cost that grows with farmers is messages and call minutes, so the missed-call line has a per-number daily cap (`BHAV_CALLBACKS_PER_DAY`, default 5).

| Cost | Driver | How to keep it down |
| --- | --- | --- |
| Server | One Render Docker service with 2 GB memory and a 1 GB disk | One instance serves the whole state; prices are cached between data refreshes |
| WhatsApp | Conversations through Twilio and Meta | Answers fit one reply with one image; confirm current India rates before launch |
| Calls | Minutes of the call-back and the IVR | Answers are about 30 seconds; daily cap per number |
| Claude | Free-text questions and slip photos | Rules answer the common questions without Claude; a per-client rate limit protects the budget |
| App stores | Apple Developer Program yearly fee, Google Play one-time fee | Fixed |

All prices to be confirmed on each provider's current price page before launch.

**What success looks like after one season in the pilot district:**

1. Rupees gained per sale over the home-mandi price, logged for every answer (the year of data says the median is ₹66–423 per quintal depending on crop).
2. Weekly active farmers on WhatsApp and the call line.
3. Price-card image views per answer (each view of a forwarded card loads it again): the measure of whether village groups spread it.
4. Paying FPOs, and storage, loan and truck bookings completed.
5. Pulse ranges still cover about 80% of outcomes on new data.

## Risks and the rules that protect trust

Bhav only earns if farmers trust its numbers, so the rules that protect that trust come before revenue.

| Risk | Rule in the product |
| --- | --- |
| Partners buying influence | Rankings are computed in code from government reports; partner offers sit beside the ranking, never inside it, and any fee is shown to the farmer (terms page) |
| Advice that pushes storage to earn fees | The storage and loan offer appears only when the planner's own range says holding pays or the range crosses zero |
| Stale or wrong mandi reports | Reports older than 4 days are never ranked; variety outliers are removed; every number shows its mandi and date |
| Farmers' phone numbers | Only crop, quantity, district and language are kept; one WhatsApp word deletes them; leads need explicit consent and go only to that partner |
| Webhook abuse or call-cost attacks | Twilio signature checks on every webhook, a daily call-back cap per number, a per-client API rate limit |
| Slip audit read as an accusation | Worded as evidence to discuss with the mandi, not a legal finding; no public naming of traders |
| Agmarknet changes or goes down | The collector is resumable and the server keeps serving the last good data with its date |
