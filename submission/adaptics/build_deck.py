"""Adaptics 2026 Round 1 deck for Bhav, built on the template's own background art.

Run from bhav/:  python submission/adaptics/build_deck.py
Writes submission/adaptics/Bhav_Adaptics_Round1.pptx
"""
from pathlib import Path

from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR
from pptx.oxml.ns import qn
from pptx.util import Pt, Emu

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
BG = HERE / "template_bg.jpg"
SHOTS = ROOT / "submission" / "screenshots"
OUT = HERE / "Bhav_Adaptics_Round1.pptx"

WHITE = RGBColor(0xFF, 0xFF, 0xFF)
MUTED = RGBColor(0xC9, 0xC2, 0xB8)
GOLD = RGBColor(0xE8, 0xA2, 0x4A)
FONT = "Arial"

prs = Presentation()
prs.slide_width, prs.slide_height = Pt(960), Pt(540)
BLANK = prs.slide_layouts[6]


def text(slide, x, y, w, h, runs, size=12, bold=False, color=WHITE, anchor=MSO_ANCHOR.TOP, name=None):
    """runs: str, or list of paragraphs; a paragraph is str or list of (text, {bold,color,size}) tuples."""
    tb = slide.shapes.add_textbox(Pt(x), Pt(y), Pt(w), Pt(h))
    if name:
        tb.name = name
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    paras = runs if isinstance(runs, list) else [runs]
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        bullet = False
        if isinstance(para, dict):
            bullet = para.get("bullet", False)
            para = para["t"]
        parts = para if isinstance(para, list) else [(para, {})]
        for t, o in parts:
            r = p.add_run()
            r.text = t
            f = r.font
            f.name = FONT
            f.size = Pt(o.get("size", size))
            f.bold = o.get("bold", bold)
            f.color.rgb = o.get("color", color)
        if bullet:
            pPr = p._p.get_or_add_pPr()
            pPr.set("marL", str(Pt(11)))
            pPr.set("indent", str(-Pt(11)))
            for tag in ("a:buNone", "a:buChar", "a:buAutoNum"):
                for el in pPr.findall(qn(tag)):
                    pPr.remove(el)
            bu = etree.SubElement(pPr, qn("a:buChar"))
            bu.set("char", "•")
        p.space_after = Pt(3)
    return tb


def card(slide, x, y, w, h, title, body, size=11.5, name=None):
    shp = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Pt(x), Pt(y), Pt(w), Pt(h))
    shp.name = (name or title) + " card"
    shp.adjustments[0] = min(0.5, 18 / h)
    shp.fill.solid()
    shp.fill.fore_color.rgb = RGBColor(0x16, 0x14, 0x12)
    _alpha(shp, 55)
    shp.line.color.rgb = RGBColor(0xEE, 0xE8, 0xDE)
    shp.line.width = Pt(0.9)
    shp.shadow.inherit = False
    text(slide, x + 14, y + 11, w - 28, 22, title, size=14.5, bold=True, name=(name or title) + " title")
    text(slide, x + 14, y + 33, w - 28, h - 40, body, size=size, name=(name or title) + " body")
    return shp


def _alpha(shape, pct):
    """Fill opacity (pct of 100) on a solid fill; python-pptx has no API for it."""
    sf = shape.fill._xPr.find(qn("a:solidFill"))
    clr = sf[0]
    for a in clr.findall(qn("a:alpha")):
        clr.remove(a)
    a = etree.SubElement(clr, qn("a:alpha"))
    a.set("val", str(pct * 1000))


def frame(title, sub, num):
    s = prs.slides.add_slide(BLANK)
    s.shapes.add_picture(str(BG), 0, 0, prs.slide_width, prs.slide_height).name = "Template background"
    if title:
        text(s, 66, 72, 820, 44, title, size=30, bold=True, name="Title")
    if sub:
        text(s, 68, 125, 820, 20, sub, size=12.5, color=MUTED, name="Subtitle")
    text(s, 68, 492, 400, 14, "Adaptics 2026  |  OPEN INNOVATION HACKATHON", size=8.5, name="Footer")
    if num:
        text(s, 900, 492, 26, 14, str(num), size=9, name="Slide number").text_frame.paragraphs[0].alignment = 3
    return s


def grid4(s, cards, top=152, h=158, gap=10, size=11.5):
    L, W, G = 66, 431, 14
    for i, (t, b) in enumerate(cards):
        x = L + (i % 2) * (W + G)
        y = top + (i // 2) * (h + gap)
        card(s, x, y, W, h, t, b, size=size)


B = lambda t: {"t": t, "bullet": True}

# ---------------------------------------------------------------- 1 Cover
s = prs.slides.add_slide(BLANK)
s.shapes.add_picture(str(BG), 0, 0, prs.slide_width, prs.slide_height).name = "Template background"
text(s, 61, 64, 400, 16, "PPT SUBMISSION  •  ROUND 1", size=10.5, bold=True)
text(s, 64, 104, 600, 50, [[("Bhav ", {}), ("· भाव", {"color": GOLD})]], size=40, bold=True, name="Project name")
text(s, 67, 162, 820, 30, "Sahi bhav. Sahi samay. — the right price, at the right time, in the farmer's own words.", size=17)
text(s, 67, 196, 820, 22, "Mandi price intelligence for Uttar Pradesh farmers, built on a year of real government data.", size=13, color=MUTED)
box = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Pt(66), Pt(268), Pt(832), Pt(84))
box.fill.background()
box.line.color.rgb = WHITE
box.line.width = Pt(0.9)
box.name = "Event box"
text(s, 82, 284, 240, 14, "PARTICIPATION", size=9, bold=True)
text(s, 82, 304, 240, 22, "Individual / Solo", size=15, bold=True)
text(s, 354, 284, 240, 14, "EVENT WINDOW", size=9, bold=True)
text(s, 354, 304, 240, 22, "9–11 December 2026", size=15, bold=True)
text(s, 626, 284, 260, 14, "BUILT WITH", size=9, bold=True)
text(s, 626, 304, 260, 22, "Python · Claude · SwiftUI", size=15, bold=True)
text(s, 69, 386, 840, 30, [[("Participant name: ", {}), ("Aryan Kadu", {"bold": True}), ("     |     Project title: ", {}),
                          ("Bhav — Mandi Advisory", {"bold": True})]], size=19)

# ---------------------------------------------------------------- 2 Overview
s = frame("01  |  Participant & Project Overview", "Individual participation · Open Innovation", 2)
grid4(s, [
    ("Participant name", "Aryan Kadu"),
    ("Project title", "Bhav (भाव) — mandi price intelligence that tells a farmer where and when to sell for the most money in hand"),
], top=152, h=86, size=13)
grid4(s, [
    ("Email address", "aryanajaykadu123@gmail.com"),
    ("LinkedIn profile (optional at Round 1)", "Not included at Round 1"),
], top=250, h=86, size=13)
grid4(s, [
    ("Selected problem domain", "Agriculture and rural livelihoods (Open Innovation): fair prices for smallholder farmers"),
    ("Project category / technology area", "AI + data (forecast ranges, language AI), mobile (Android and iPhone), WhatsApp and voice"),
], top=348, h=86, size=13)

# ---------------------------------------------------------------- 3 Problem
s = frame("02  |  The Problem", "Farmers sell where the agent says, not where they earn most", 3)
grid4(s, [
    ("Problem statement",
     "An Uttar Pradesh farmer usually sells at the nearest mandi on the commission agent's word. "
     "Government prices are public on Agmarknet, but they are scattered, in English, and shown as raw quotes, "
     "not as money in hand after freight and fees. The sale slip the agent writes is almost never checked."),
    ("Who is affected?",
     [B("Smallholders selling potato, wheat, paddy, mustard, onion and tomato across 258 UP mandis"),
      B("Farmers with feature phones and low literacy, who can't use English price portals"),
      B("District officials who learn too late where crops sell below MSP")]),
    ("Why does this problem matter?",
     [[("A year of real Agmarknet data (161,090 reports) shows the best mandi within 150 km paid a median ", {}),
       ("₹303/q more for paddy, ₹185/q for potato, ₹423/q for tomato", {"bold": True, "color": GOLD}),
       (" — after freight. For potato, home was the best mandi on only 14% of days.", {})],
      "In Nov 2026, common paddy traded below the new ₹2,441 MSP in 34 UP districts."]),
    ("Existing gaps or limitations",
     [B("Portals (Agmarknet, e-NAM) list prices, not take-home money after transport and cuts"),
      B("Forecast apps promise tomorrow's price; we measured that models don't beat \"price stays\""),
      B("Apps assume smartphones and English; nobody audits the slip")]),
], size=12.5)

# ---------------------------------------------------------------- 4 Solution
s = frame("03  |  Proposed Solution", "One question, answered in Hindi: where and when do I sell to take home the most?", 4)
grid4(s, [
    ("Solution overview",
     "Bhav ranks every mandi within 160 km by money in hand — after the cheapest vehicle, commission, market fee and "
     "labour — says whether to hold, sell or split with an honest price range, and audits the mandi slip. "
     "It answers on WhatsApp, a phone call, Android and a premium iPhone app."),
    ("How it works",
     [[("1 ", {"bold": True, "color": GOLD}), ("Farmer asks: \"50 क्विंटल आलू कहां बेचूं?\" — typed, spoken or on a call", {})],
      [("2 ", {"bold": True, "color": GOLD}), ("Language layer reads crop, quantity and district", {})],
      [("3 ", {"bold": True, "color": GOLD}), ("Engine takes today's Agmarknet reports, drops stale and outlier quotes, computes every rupee in code", {})],
      [("4 ", {"bold": True, "color": GOLD}), ("Answer in Hindi, Bhojpuri or Awadhi, read aloud; officials see the same signals on the Atlas map", {})]]),
    ("Target users / beneficiaries",
     [B("Smallholder farmers — feature phones via WhatsApp and voice; smartphones via the apps"),
      B("FPOs and neighbours pooling one truck to cut freight"),
      B("District agriculture officials planning procurement centres")]),
    ("Key features",
     [B("Markets: net-in-hand ranking, \"highest quote isn't best\" warning"),
      B("Sell Planner: slide today vs later, see the money band"),
      B("Parchi: live camera slip check, then a full audit"),
      B("WhatsApp + IVR that remember you: next day one word, \"भाव\""),
      B("Mandi-day Live Activity; Bhav Card for village groups")]),
], size=12.5)

# ---------------------------------------------------------------- 5 Innovation
s = frame("04  |  Innovation & Differentiation", "Optimise money in hand, be honest about uncertainty, speak the farmer's language", 5)
grid4(s, [
    ("What is innovative?",
     [B("Ranks mandis by take-home money, not quoted price — freight, commission, fee and labour included"),
      B("Honest AI: calibrated ranges (~80% of real outcomes land inside), published error, abstains on thin data"),
      B("AI only handles language; every rupee is deterministic, tested code"),
      B("Sell Planner: a slider shows the money range for every today-vs-later split")]),
    ("How is it different?",
     "Price portals show numbers; forecast apps sell predictions. Bhav measured first — a year of data showed "
     "tomorrow's price can't be called, but choosing the mandi is worth ₹66–423/q — and built around that. "
     "It also reaches farmers without a smartphone, by WhatsApp or a simple phone call."),
    ("Why would people adopt it?",
     [B("Answers in rupees in hand, in Hindi or dialect, read aloud"),
      B("Every number shows its mandi and date — easy to trust and check"),
      B("Free public data; no new hardware; one word next morning"),
      B("iPhone: Siri, widgets, a Lock Screen Live Activity on mandi day")]),
    ("Assumptions and dependencies",
     [B("Agmarknet keeps publishing daily (public API, no key needed)"),
      B("Claude API for free-text questions and slip photos; offline rules otherwise"),
      B("A Twilio or Exotel number for WhatsApp and calls"),
      B("Server distance is straight-line × 1.3; iPhone uses Apple Maps road routes")]),
], size=12.5)

# ---------------------------------------------------------------- 6 Implementation
s = frame("05  |  Implementation Plan & Feasibility", "Most of it already runs on live data; the rest is connecting real numbers and shipping builds", 6)
grid4(s, [
    ("Technology / tools",
     [B("Python 3.14, FastAPI, pandas; scikit-learn quantile boosting + conformal calibration"),
      B("Claude (claude-opus-5-5) for Hindi parsing, answers and slip reading"),
      B("Android: Expo SDK 58 / React Native"),
      B("iPhone: SwiftUI on iOS 26 — Liquid Glass, Swift Charts, MapKit, VisionKit, ActivityKit, SwiftData"),
      B("Twilio TwiML webhooks for WhatsApp and IVR")]),
    ("Implementation approach",
     [[("Built: ", {"bold": True, "color": GOLD}),
       ("Agmarknet collector (163,568 reports, daily top-up), Pulse model, money engine, slip audit, Atlas, "
        "web and Android apps, iPhone app code, WhatsApp/IVR webhooks, 22 automated tests.", {})],
      [("Next: ", {"bold": True, "color": GOLD}),
       ("cloud server, a live WhatsApp/phone number, Android APK and iPhone TestFlight, field test with farmers in Kannauj.", {})]]),
    ("Feasibility and constraints",
     [B("Mandis skip days → reports older than 4 days are excluded; Bhav abstains"),
      B("Variety mix distorts prices → outlier fences before ranking"),
      B("Low literacy and weak data → voice, WhatsApp, offline rules"),
      B("iPhone builds need a Mac → built and screenshotted on GitHub's macOS runners")]),
    ("Future scope",
     [B("SMS price alerts for feature phones (iPhone already has them)"),
      B("All UP crops, then other states (Agmarknet covers India)"),
      B("FPO truck pooling, e-NAM integration"),
      B("On-device Hindi models; Apple Watch glance")]),
], size=12.5)

# ---------------------------------------------------------------- 7 Impact
s = frame("06  |  Expected Impact", "Money a farmer can count, measured against the price at home", 7)
grid4(s, [
    ("Expected benefits",
     [[("A farmer selling 50 q of potato at the best nearby mandi gains a median ", {}),
       ("~₹9,250 per sale", {"bold": True, "color": GOLD}), (" (₹185/q × 50 q); paddy ₹303/q.", {})],
      "Fewer distress sales below MSP, fairer slips, and officials who see trouble the same week."]),
    ("How will you measure success?",
     [B("₹ gained per sale vs the home-mandi price, logged per question"),
      B("Share of sales below MSP in districts using Bhav"),
      B("Slip shortfalls found and recovered"),
      B("Weekly active farmers on WhatsApp and calls"),
      B("Range coverage stays near 80% on new data")]),
    ("Scale and accessibility",
     [B("Agmarknet covers every state and hundreds of crops — a new state is data, not code"),
      B("Works on any phone through WhatsApp or a voice call"),
      B("Hindi, English, Bhojpuri and Awadhi; text size and voice options")]),
    ("Risks and safeguards",
     [B("Stale or wrong data → every price shows mandi and date; stale reports excluded"),
      B("Over-trust in forecasts → ranges, never point predictions; error published"),
      B("Privacy → only phone number, crop and district stored"),
      B("Fairness → no paid placement for mandis or traders")]),
], size=12.5)

# ---------------------------------------------------------------- 8 Summary
s = frame("07  |  Summary & References", "Fair prices, honestly measured, in the farmer's own language", 8)
card(s, 66, 152, 876, 82, "Your solution in one sentence",
     "Bhav tells Uttar Pradesh farmers — in Hindi, over WhatsApp, a phone call, Android or iPhone — which mandi puts the most "
     "money in their hand today, using a year of real government data, so they stop leaving ₹66–423 per quintal on the table.",
     size=12)
card(s, 66, 246, 431, 178, "Key takeaway",
     "We measured before we built. Nobody can predict tomorrow's price — Bhav says so openly — but choosing the right mandi "
     "is worth a median ₹185/q for potato and ₹303/q for paddy. Bhav turns that into one Hindi answer, with every rupee "
     "computed in code and every number traceable to its mandi and date.", size=11.5)
card(s, 511, 246, 431, 178, "References / sources",
     [B("Agmarknet 2.0, DMI — agmarknet.gov.in (daily prices and arrivals)"),
      B("UPAG, DA&FW — upag.gov.in (MSP, state prices)"),
      B("data.gov.in AGMARKNET feed (GODL-India)"),
      B("github.com/herrrickshaw/india-mandi-arrivals"),
      B("Union Cabinet, 13 May 2026: paddy MSP ₹2,441/q, KMS 2026-27"),
      B("Apple developer docs: Liquid Glass, SwiftUI; Twilio TwiML")], size=10.5)
text(s, 80, 444, 700, 24, "Thank you.  |  Adaptics — Open Innovation Hackathon", size=17, bold=True)

# ---------------------------------------------------------------- 9 Appendix: it already runs
s = frame("Appendix  |  It already runs", "Live Agmarknet data · web app and Android app", 9)
shots = [("web-1-home.png", 66, 152, 352), ("android-3-markets.png", 432, 152, 132), ("android-6-slip.png", 578, 152, 132)]
for f, x, y, w in shots:
    p = SHOTS / f
    if p.exists():
        from PIL import Image
        im = Image.open(p)
        h = min(310, w * im.height / im.width)
        pic = s.shapes.add_picture(str(p), Pt(x), Pt(y), Pt(w), Pt(h))
        pic.name = f
        if pic.height < Pt(310) and im.height / im.width * w > 310:
            pass
        # crop tall phone shots from the bottom to fit 310 pt
        full_h = w * im.height / im.width
        if full_h > 310:
            pic.crop_bottom = 1 - 310 / full_h
            pic.height = Pt(310)
text(s, 724, 160, 218, 300,
     [B("FastAPI engine: every rupee in code"),
      B("Pulse model: calibrated ranges"),
      B("Claude: language only"),
      B("Channels: WhatsApp, IVR, web, Android, iPhone"),
      B("22 automated tests")], size=12.5)
text(s, 66, 470, 860, 16, "Screens: web app (desktop) · Android app on a Pixel emulator — Markets ranking and Parchi slip audit.",
     size=9.5, color=MUTED)

prs.save(OUT)
print("wrote", OUT)
