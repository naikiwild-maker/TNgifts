import json
import os

ROOT = r"C:\Users\Naiki\.gemini\antigravity\scratch\tngifts"
RAW = os.path.join(ROOT, "raw_data")
OUT_SRC = os.path.join(ROOT, "src", "data")
OUT_PUB = os.path.join(ROOT, "public", "data")
os.makedirs(OUT_SRC, exist_ok=True)
os.makedirs(OUT_PUB, exist_ok=True)

with open(os.path.join(RAW, "denzyve_gifts.json"), encoding="utf-8") as f:
    denzyve = json.load(f)["gifts"]

with open(os.path.join(RAW, "limited-gifts.json"), encoding="utf-8") as f:
    limited_list = json.load(f)

with open(os.path.join(RAW, "regular-gifts.json"), encoding="utf-8") as f:
    regular_list = json.load(f)

with open(os.path.join(RAW, "gift-collections.json"), encoding="utf-8") as f:
    collections_list = json.load(f)

names_map = {}
for item in regular_list:
    names_map[str(item["id"])] = {
        "name": item["name"],
        "stars": item.get("stars", 15),
        "drop": "regular",
        "supply": None,
        "premium_only": False,
        "auction": False,
        "is_regular": True,
    }

for item in limited_list:
    gid = str(item["id"])
    names_map[gid] = {
        "name": item["name"],
        "stars": item.get("stars"),
        "drop": item.get("drop") or "limited",
        "supply": item.get("supply"),
        "premium_only": bool(item.get("premium_only")),
        "auction": bool(item.get("auction")),
        "is_regular": False,
    }

collections_by_name = {}
for c in collections_list:
    # e.g., "Plush Pepes" -> match loosely if needed
    collections_by_name[c["name"].lower()] = c


def compute_rarity_and_price(gid, info, meta):
    is_regular = info.get("is_regular", False)
    limited = bool(meta.get("limited")) and not is_regular
    supply = info.get("supply") or meta.get("availability_total")
    stars = info.get("stars") or meta.get("stars") or 50
    auction = info.get("auction", False)

    if not limited or is_regular:
        rarity = "common"
        ton_price = round(max(0.2, stars * 0.015), 2)
        return rarity, ton_price

    # Limited gifts pricing & rarity based on supply + stars + auction
    if supply is not None and supply <= 4200:
        rarity = "mythic"
        base = 550 + (4500 - supply) * 0.35 + stars * 0.025
    elif supply is not None and supply <= 10500:
        rarity = "legendary"
        base = 95 + (11000 - supply) * 0.025 + stars * 0.015
    elif supply is not None and supply <= 35000:
        rarity = "epic"
        base = 24 + (36000 - supply) * 0.002 + stars * 0.01
    elif supply is not None and supply <= 120000:
        rarity = "rare"
        base = 6 + (125000 - supply) * 0.00015 + stars * 0.008
    elif supply is not None and supply <= 300000:
        rarity = "uncommon"
        base = 2.0 + stars * 0.006
    else:
        rarity = "common"
        base = 0.8 + stars * 0.005

    if auction:
        base *= 1.45

    # Round nicely
    if base >= 100:
        ton_price = round(base, 0)
    elif base >= 10:
        ton_price = round(base, 1)
    else:
        ton_price = round(base, 2)

    return rarity, ton_price


catalog = []
for g in denzyve:
    gid = str(g["id"])
    info = names_map.get(gid)
    if not info:
        continue
    meta = g.get("metadata") or {}
    stars = info.get("stars") or meta.get("stars") or 50
    supply = info.get("supply") or meta.get("availability_total")
    limited = bool(meta.get("limited")) and not info.get("is_regular", False)
    sold_out = bool(meta.get("sold_out"))
    rarity, ton_price = compute_rarity_and_price(gid, info, meta)

    catalog.append({
        "id": gid,
        "name": info["name"],
        "stars": stars,
        "tonPrice": ton_price,
        "supply": supply,
        "drop": info["drop"],
        "limited": limited,
        "soldOut": sold_out,
        "auction": info["auction"],
        "premiumOnly": info["premium_only"],
        "rarity": rarity,
        "image": f"./gifts/png/{os.path.basename(g['png'])}",
        "fallbackImage": f"https://cdn.jsdelivr.net/gh/denzyve/cdn-telegram-gifts@main/{g['png']}",
    })

# Sort by tonPrice desc for convenience
catalog.sort(key=lambda x: (-x["tonPrice"], x["name"]))

with open(os.path.join(OUT_SRC, "gifts.json"), "w", encoding="utf-8") as f:
    json.dump(catalog, f, ensure_ascii=False, indent=2)

with open(os.path.join(OUT_PUB, "gifts-db.json"), "w", encoding="utf-8") as f:
    json.dump(catalog, f, ensure_ascii=False, indent=2)

from collections import Counter
print(f"Built unified gifts catalog: {len(catalog)} gifts")
print("Rarity breakdown:", dict(Counter(x["rarity"] for x in catalog)))
print("Top 10:", [(x["name"], x["rarity"], x["tonPrice"], x["supply"]) for x in catalog[:10]])
print("Bottom 10:", [(x["name"], x["rarity"], x["tonPrice"], x["supply"]) for x in catalog[-10:]])
