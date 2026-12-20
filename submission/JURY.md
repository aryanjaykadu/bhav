# Bhav | What will I take home?

[Open the prepared example](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=en&q=50#home) · [हिंदी](https://aryanjaykadu.github.io/bhav-live/?d=Kannuj&c=Potato&lang=hi&q=50#home) · [Motor demo](https://aryanjaykadu.github.io/bhav-live/?lang=en#motor)

## A 90-second pitch

“Would you drive 118 kilometres to sell potatoes for ₹900 a quintal? What if the buyer calls back and offers ₹760?

Imagine a farmer in Kannauj with 50 quintals ready to go. Before hiring a truck, she wants one number. **कितना हाथ में आएगा?** How much will I actually take home?

Here’s Bhav. Using this December market snapshot, we estimate ₹31,172 locally. At ₹900 in Jalalabad, she’d take home ₹37,562 after freight, labour and fees. That’s ₹6,390 more.

Now you’re the buyer. Change the offer to ₹760.”

*Pause. Let the judge type it.*

“Now she’d come home with ₹400 less. The number she needs on that call is ₹769. That’s the lowest whole-rupee bid that beats her local option.

But she can also sell part of the crop. Say she can absorb a ₹1,000 loss. How much could she have kept back?

Bhav finds nine similar weeks on this phone. Eight quintals would have stayed within ₹1,000 in all nine. Change the limit to ₹1,250 and it becomes ten. Tap to see the actual districts and prices. Future losses could be higher, and storage costs extra.

And there’s another sound she knows well. Her pump. Bhav remembers its usual sound and flags a change for a second check. Here’s a simulated change. The phone keeps the pattern and discards the recording.

Our next step is a pilot with a farmer group and a local mechanic. We’ll compare the estimates with actual sale slips and check which alerts the mechanic confirms.

Before she spends money on a truck, she can call back and say, **सात सौ उनहत्तर से कम में सफ़र का फ़ायदा नहीं है।**”

## Rehearse the handoff

1. For a laptop without Wi-Fi, download the [single-file demo](https://github.com/aryanjaykadu/bhav/releases/download/circle-20261220/Bhav-Offline.html) and open it in a desktop browser. For the full app, start with the prepared web link. Use the default 2% commission, 1% fee and ₹8 labour per quintal. For the native demo select Kannauj, Potato and 50 quintals. Leave Server blank to use the saved data. Test airplane mode on the installed app. GitHub Pages needs a connection to load.
2. Ask for a bid, then use ₹760 to show the reversal. A ₹10 change moves estimated net proceeds by ₹485. This compares two markets, with all other costs fixed. Confirm grade, rates and freight before travel.
3. Open What if I wait a week? Set the loss limit to ₹1,250. Show the ten-quintal result and expand the nine historical weeks. [Review the calculation](../docs/REPLAY.md). Then open District price risk. The example uses Kannauj potato reports through 19 December 2026. The model groups records across crops and districts. Its group had 783 declines in 3,480 training examples. A later snapshot may produce different results.
4. Open Motor check in airplane mode in the Android app. Select Photo and choose synthetic-housing.jpg from the demo pack. Confirm Finned motor case, scan the same image again to show Saved view and tap Try simulated change. Explain that the sample is synthetic, the phone learned a view and the mechanic makes the diagnosis. [Evidence and limitations](../docs/MOTOR.md). Use the labelled simulation in a noisy hall. On the web, steady gives 0 and changed gives 51. These are distances, never probabilities. For a live test use a steady, safely enclosed fan at a fixed distance. Never put a phone on machinery. If the app rejects the signal, explain the refusal. Avoid recording people.
5. If asked about access, show Hindi mode or a spoken response. A basic phone still needs the separately configured phone service. The microphone feature needs a compatible smartphone.

## Optional marketplace demonstration

Open **Farmer circle**. Create a selling post for 22 quintals of potatoes in Kannauj. Enter ₹9,900/q to trigger the unusual price message, then correct it to ₹765/q. In the offline demo, save the draft and show My activity. Make clear that nobody else receives it. With [two connected sessions](../docs/CIRCLE.md), demonstrate a private price reply and shortlist it. No payment is involved.

## Questions to expect

**What if history is wrong?** Among 6,623 later district reports, Bhav found nine matches for 5,435. The actual outcome fell below the worst example 462 times. This is a way to test the consequences of a choice. The farmer decides. We need field trials to measure whether this changes actual take-home pay.

**Did anyone earn ₹6,390?** That is a scenario based on a dated Agmarknet snapshot. The case is illustrative. Nobody has reported that saving. The calculation at ₹760 is ₹38,000 gross less ₹1,140 commission and fees, ₹400 labour and ₹5,688 freight.

**Why trust the ML?** The original seven-day price model had ₹68.3 mean absolute error against ₹68.4 for persistence. We changed the question to whether a district's median report falls at least 5% after exactly seven days. On a later time window, Brier score improved from 0.12911 to 0.11242 versus each crop’s training frequency. The 12.9% relative improvement concerns probability error only. Separate seasons, devices and farmers still need testing.

**What happens offline?** The native pack stores dated market shortlists, history, truck rates and examples. The phone prices the entered load, runs the decision tree, parses simple questions and recognises confirmed part views and compares motor sound and ground vibration locally. A connected backend supplies refreshed data, detailed storage forecasts and slip photo reading. The static demo uses precomputed load sizes of 25, 50, 100 and 200 quintals and default fees.

**Can it identify a bad bearing?** No. Different RPM, phone, background noise or load can all change the score. We would need repeated recordings with mechanic-confirmed labels. Test on unseen machines and phones. Track missed faults, false alerts per machine-week and rejected recordings separately.

**Who pays?** Test a farmer producer organisation subscription for group dispatch and sale reconciliation. Keep the farmer’s individual comparison free during a pilot. Treat willingness to pay as an open question.

## Three experiments after the final

- **Joint truck booking.** Let neighbours commit loads by phone. Recompute each grower’s minimum bid when someone drops out. Measure actual freight per quintal.
- **Sale receipt feedback.** With consent, compare the quoted and paid amounts by grade, then flag the deduction that explained the largest gap. Measure error against voluntary receipts.
- **Repair follow-up.** Compare a pump before and after a mechanic visit. Ask the mechanic which fault, if any, they found. Never infer safety from a sound match.
