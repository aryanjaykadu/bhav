"""Crop metadata: names, aliases for parsing, storage economics."""

CROPS: dict[str, dict] = {
    "Potato": {"hi": "आलू", "emoji": "🥔", "aliases": ["aloo", "alu", "potato", "आलू", "आलु"],
               "storage_rs_q_day": 2.2, "shrink_day": 0.0008, "storage": "cold storage", "storage_hi": "कोल्ड स्टोरेज",
               "bag_kg": 50},
    "Wheat": {"hi": "गेहूं", "emoji": "🌾", "aliases": ["gehun", "gehu", "gehoon", "genhu", "wheat", "गेहूं", "गेहूँ", "गेंहू"],
              "storage_rs_q_day": 0.45, "shrink_day": 0.0001, "storage": "warehouse", "storage_hi": "गोदाम", "bag_kg": 50},
    "Paddy": {"hi": "धान", "emoji": "🌾", "aliases": ["dhan", "dhaan", "paddy", "धान"],
              "storage_rs_q_day": 0.45, "shrink_day": 0.0001, "storage": "warehouse", "storage_hi": "गोदाम", "bag_kg": 40},
    "Mustard": {"hi": "सरसों", "emoji": "🌼", "aliases": ["sarson", "sarso", "mustard", "सरसों", "सरसो"],
                "storage_rs_q_day": 0.5, "shrink_day": 0.0001, "storage": "warehouse", "storage_hi": "गोदाम", "bag_kg": 50},
    "Onion": {"hi": "प्याज़", "emoji": "🧅", "aliases": ["pyaz", "pyaaz", "piyaz", "onion", "प्याज", "प्याज़"],
              "storage_rs_q_day": 1.0, "shrink_day": 0.0015, "storage": "ventilated store", "storage_hi": "हवादार भंडार",
              "bag_kg": 50},
    "Tomato": {"hi": "टमाटर", "emoji": "🍅", "aliases": ["tamatar", "tamater", "tomato", "टमाटर"],
               "storage_rs_q_day": 6.0, "shrink_day": 0.02, "storage": "crates (perishable)", "storage_hi": "क्रेट",
               "bag_kg": 25},
}


def find_crop(text: str) -> str | None:
    t = text.lower()
    for name, c in CROPS.items():
        if any(a in t or a in text for a in c["aliases"]):
            return name
    return None
