# Form answers: Bhav

**Project Name:** Bhav (भाव)

**Use Case:** Farmer Market Price Intelligence – Mandi Advisory

**1. How does your solution address the selected use case?** (402/500)

```
A year of real Agmarknet data (161k reports, 258 UP mandis) shows nobody can call tomorrow's price, but the best mandi within 150 km pays a median ₹185/q more for potato and ₹303/q for paddy after freight. A farmer asks on WhatsApp, a phone call or the app, in Hindi: "aloo aaj bechu ya rukun?" Bhav ranks mandis by money in hand, gives a hold/sell range, flags arrival surges and the MSP that applies.
```

**2. What makes your solution unique?** (413/500)

```
Apps show quoted prices and promise forecasts; Bhav shows take-home money and is honest about uncertainty. 1) Parchi: photograph the mandi slip and Bhav audits weight, maths, every deduction and the rate vs the official price, catching short-weighing and illegal cuts. 2) Atlas for government: today it finds common paddy below the new ₹2,441 MSP in 34 UP districts and ranks where procurement centres are needed.
```

**3. How will you build it?** (427/500)

```
Python/FastAPI over a live collector of the public Agmarknet API, plus UPAG MSP data. A quantile gradient-boosting model, calibrated on held-out days, gives price ranges (80% of real outcomes fall inside). An LLM (Claude) parses Hindi/Hinglish, writes spoken replies in Hindi, Bhojpuri or Awadhi and reads slip photos; every rupee is computed in code, never by the AI. WhatsApp and IVR via Twilio, web app and Expo Android app.
```

**4. MVP in 24 hours** (427/500)

```
Working prototype on live data: Hindi Ask with voice; mandi ranking after freight, commission and fees; hold/sell ranges; arrival-surge alerts; slip audit; truck pooling; government Atlas; WhatsApp and IVR webhooks with a simulator; web and Android apps; 22 automated tests. On the day: connect a real WhatsApp number and phone line, field-test slip reading, ship the APK. Fallback: a year of data is cached if the API is down.
```

**5. Why should your idea be shortlisted?** (367/500)

```
Impact is measured, not claimed: on a year of government data the right mandi pays farmers a median ₹66–423/q more, and Atlas already shows where paddy sells below MSP. It is feasible because it already runs end to end on live Agmarknet data. It is trustworthy: maths is code, the AI publishes its own error rate, and it works on any phone through WhatsApp or a call.
```

_Q5 has room for one sentence about your team, e.g. who built the data pipeline, the apps and the field links._
