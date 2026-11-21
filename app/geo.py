"""Uttar Pradesh districts as named by Agmarknet: display name, Hindi, approximate HQ lat/lon."""
from __future__ import annotations

import math

# agmarknet_name: (display, hindi, lat, lon)
DISTRICTS: dict[str, tuple[str, str, float, float]] = {
    "Agra": ("Agra", "आगरा", 27.18, 78.01),
    "Aligarh": ("Aligarh", "अलीगढ़", 27.88, 78.08),
    "Ambedkarnagar": ("Ambedkar Nagar", "अम्बेडकर नगर", 26.43, 82.54),
    "Amethi": ("Amethi", "अमेठी", 26.21, 81.69),
    "Amroha": ("Amroha", "अमरोहा", 28.90, 78.47),
    "Auraiya": ("Auraiya", "औरैया", 26.47, 79.51),
    "Ayodhya": ("Ayodhya", "अयोध्या", 26.79, 82.20),
    "Azamgarh": ("Azamgarh", "आज़मगढ़", 26.07, 83.18),
    "Badaun": ("Budaun", "बदायूँ", 28.03, 79.12),
    "Baghpat": ("Baghpat", "बागपत", 28.94, 77.22),
    "Bahraich": ("Bahraich", "बहराइच", 27.57, 81.60),
    "Ballia": ("Ballia", "बलिया", 25.76, 84.15),
    "Balrampur": ("Balrampur", "बलरामपुर", 27.43, 82.18),
    "Banda": ("Banda", "बाँदा", 25.48, 80.33),
    "Barabanki": ("Barabanki", "बाराबंकी", 26.93, 81.19),
    "Bareilly": ("Bareilly", "बरेली", 28.37, 79.43),
    "Basti": ("Basti", "बस्ती", 26.80, 82.73),
    "Bhadohi(Sant Ravi Nagar)": ("Bhadohi", "भदोही", 25.39, 82.57),
    "Bijnor": ("Bijnor", "बिजनौर", 29.37, 78.14),
    "Bulandshahar": ("Bulandshahr", "बुलंदशहर", 28.41, 77.85),
    "Chandauli": ("Chandauli", "चंदौली", 25.26, 83.27),
    "Chitrakut": ("Chitrakoot", "चित्रकूट", 25.20, 80.90),
    "Deoria": ("Deoria", "देवरिया", 26.50, 83.78),
    "Etah": ("Etah", "एटा", 27.56, 78.66),
    "Etawah": ("Etawah", "इटावा", 26.78, 79.02),
    "Farukhabad": ("Farrukhabad", "फ़र्रुख़ाबाद", 27.39, 79.58),
    "Fatehpur": ("Fatehpur", "फ़तेहपुर", 25.93, 80.81),
    "Firozabad": ("Firozabad", "फ़िरोज़ाबाद", 27.15, 78.40),
    "Gautam Budh Nagar": ("Gautam Buddh Nagar", "गौतम बुद्ध नगर", 28.47, 77.51),
    "Ghaziabad": ("Ghaziabad", "ग़ाज़ियाबाद", 28.67, 77.45),
    "Ghazipur": ("Ghazipur", "ग़ाज़ीपुर", 25.58, 83.58),
    "Gonda": ("Gonda", "गोंडा", 27.13, 81.96),
    "Gorakhpur": ("Gorakhpur", "गोरखपुर", 26.76, 83.37),
    "Hamirpur": ("Hamirpur", "हमीरपुर", 25.95, 80.15),
    "Hardoi": ("Hardoi", "हरदोई", 27.40, 80.13),
    "Hathras": ("Hathras", "हाथरस", 27.60, 78.05),
    "Jalaun (Orai)": ("Jalaun", "जालौन", 25.99, 79.45),
    "Jaunpur": ("Jaunpur", "जौनपुर", 25.75, 82.69),
    "Jhansi": ("Jhansi", "झाँसी", 25.45, 78.57),
    "Kannuj": ("Kannauj", "कन्नौज", 27.06, 79.92),
    "Kanpur": ("Kanpur", "कानपुर", 26.45, 80.33),
    "Kanpur Dehat": ("Kanpur Dehat", "कानपुर देहात", 26.41, 79.99),
    "Kasganj": ("Kasganj", "कासगंज", 27.81, 78.65),
    "Kaushambi": ("Kaushambi", "कौशाम्बी", 25.53, 81.38),
    "Khiri (Lakhimpur)": ("Lakhimpur Kheri", "लखीमपुर खीरी", 27.95, 80.78),
    "Kushinagar": ("Kushinagar", "कुशीनगर", 26.90, 83.98),
    "Lakhimpur": ("Lakhimpur", "लखीमपुर", 27.95, 80.78),
    "Lalitpur": ("Lalitpur", "ललितपुर", 24.69, 78.42),
    "Lucknow": ("Lucknow", "लखनऊ", 26.85, 80.95),
    "Maharajganj": ("Maharajganj", "महराजगंज", 27.14, 83.56),
    "Mahoba": ("Mahoba", "महोबा", 25.29, 79.87),
    "Mainpuri": ("Mainpuri", "मैनपुरी", 27.23, 79.02),
    "Mathura": ("Mathura", "मथुरा", 27.49, 77.67),
    "Mau(Maunathbhanjan)": ("Mau", "मऊ", 25.94, 83.56),
    "Meerut": ("Meerut", "मेरठ", 28.98, 77.71),
    "Mirzapur": ("Mirzapur", "मिर्ज़ापुर", 25.15, 82.57),
    "Muzaffarnagar": ("Muzaffarnagar", "मुज़फ़्फ़रनगर", 29.47, 77.70),
    "Pillibhit": ("Pilibhit", "पीलीभीत", 28.63, 79.80),
    "Pratapgarh": ("Pratapgarh", "प्रतापगढ़", 25.90, 81.94),
    "Prayagraj": ("Prayagraj", "प्रयागराज", 25.44, 81.85),
    "Raebarelli": ("Raebareli", "रायबरेली", 26.23, 81.23),
    "Rampur": ("Rampur", "रामपुर", 28.81, 79.03),
    "Saharanpur": ("Saharanpur", "सहारनपुर", 29.96, 77.55),
    "Sambhal": ("Sambhal", "संभल", 28.58, 78.57),
    "Sant Kabir Nagar": ("Sant Kabir Nagar", "संत कबीर नगर", 26.77, 83.03),
    "Shahjahanpur": ("Shahjahanpur", "शाहजहाँपुर", 27.88, 79.91),
    "Shamli": ("Shamli", "शामली", 29.45, 77.31),
    "Shravasti": ("Shravasti", "श्रावस्ती", 27.51, 82.05),
    "Siddharth Nagar": ("Siddharthnagar", "सिद्धार्थनगर", 27.29, 83.10),
    "Sitapur": ("Sitapur", "सीतापुर", 27.57, 80.68),
    "Sonbhadra": ("Sonbhadra", "सोनभद्र", 24.69, 83.07),
    "Unnao": ("Unnao", "उन्नाव", 26.55, 80.49),
    "Varanasi": ("Varanasi", "वाराणसी", 25.32, 82.97),
}

INTRA_DISTRICT_KM = 15.0
ROAD_FACTOR = 1.3


def info(d: str) -> dict:
    disp, hi, lat, lon = DISTRICTS.get(d, (d, d, 26.85, 80.95))
    return {"key": d, "name": disp, "hi": hi, "lat": lat, "lon": lon}


def road_km(a: str, b: str) -> float:
    if a == b:
        return INTRA_DISTRICT_KM
    _, _, la1, lo1 = DISTRICTS[a]
    _, _, la2, lo2 = DISTRICTS[b]
    p1, p2, dl, dg = map(math.radians, (la1, la2, la2 - la1, lo2 - lo1))
    h = math.sin(dl / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dg / 2) ** 2
    return round(6371 * 2 * math.asin(math.sqrt(h)) * ROAD_FACTOR, 1)


def find(text: str) -> str | None:
    """Match an Agmarknet district key from English/Hindi free text."""
    t = text.lower()
    best = None
    for key, (disp, hi, _, _) in DISTRICTS.items():
        for cand in {key.lower().split("(")[0].strip(), disp.lower(), hi}:
            if cand and cand in (text if cand == hi else t):
                if best is None or len(cand) > best[1]:
                    best = (key, len(cand))
    return best[0] if best else None
