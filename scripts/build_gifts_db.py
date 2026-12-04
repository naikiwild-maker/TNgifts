import json
import os
import urllib.parse
from collections import Counter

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

with open(os.path.join(RAW, "portals_collections.json"), encoding="utf-8") as f:
    portals_list = json.load(f)["collections"]

with open(os.path.join(RAW, "id_to_name.json"), encoding="utf-8") as f:
    id_to_name = json.load(f)

with open(os.path.join(RAW, "models_by_gift.json"), encoding="utf-8") as f:
    models_by_gift = json.load(f)


def norm(s):
    return s.lower().replace("\u2019", "'").strip()


def round_ton(val):
    if val >= 100:
        return int(round(val)) if val >= 500 else round(val, 1)
    if val >= 10:
        return round(val, 2)
    return round(val, 2)


def rarity_from_ton(ton_price, is_regular=False):
    if is_regular or ton_price < 7.5:
        return "common"
    if ton_price < 18:
        return "uncommon"
    if ton_price < 50:
        return "rare"
    if ton_price < 150:
        return "epic"
    if ton_price < 500:
        return "legendary"
    return "mythic"


def model_multiplier(rarity_pct):
    if rarity_pct <= 0.12:
        return 5.5
    if rarity_pct <= 0.25:
        return 3.8
    if rarity_pct <= 0.6:
        return 2.4
    if rarity_pct <= 1.2:
        return 1.55
    if rarity_pct <= 1.8:
        return 1.3
    if rarity_pct <= 2.3:
        return 1.15
    return 1.05


def model_cdn_url(base_name, model_name):
    return (
        "https://cdn.changes.tg/gifts/models/"
        + urllib.parse.quote(base_name, safe="")
        + "/png/"
        + urllib.parse.quote(model_name, safe="")
        + ".png"
    )


portals_map = {norm(c["name"]): c for c in portals_list}
models_norm_map = {norm(k): (k, v) for k, v in models_by_gift.items()}

# Realistic secondary / Stars-derived prices for non-Portals limited & promo gifts
NON_PORTALS_REAL_PRICES = {
    "telegram pin": 180.0,
    "durov figurine": 210.0,
    "rip tombstone": 65.0,
    "black compression shirt": 45.0,
    "black sneakers": 45.0,
    "trojan horse": 28.0,
    "black briefcase": 22.0,
    "vampire coffin": 16.0,
    "sand castle": 4.2,
    "rose figure 8": 2.9,
    "dove stamp": 2.2,
    "ice cream sundae": 2.2,
    "coconut cocktail": 2.15,
    "may day flowers": 1.45,
    "red star": 1.45,
    "easter cake": 1.1,
}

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

catalog = []
seen_ids = set()

for g in denzyve:
    gid = str(g["id"])
    info = names_map.get(gid)
    if not info:
        continue
    seen_ids.add(gid)
    canonical_name = id_to_name.get(gid) or info["name"]
    meta = g.get("metadata") or {}
    stars = info.get("stars") or meta.get("stars") or 50
    is_regular = info.get("is_regular", False)
    nkey = norm(canonical_name)
    p_entry = portals_map.get(nkey)

    if p_entry and not is_regular:
        ton_price = round_ton(float(p_entry["floor_price"]))
        supply = p_entry.get("supply") or info.get("supply") or meta.get("availability_total")
        if supply == 0:
            supply = info.get("supply") or meta.get("availability_total")
        limited = True
    elif not is_regular and nkey in NON_PORTALS_REAL_PRICES:
        ton_price = NON_PORTALS_REAL_PRICES[nkey]
        supply = info.get("supply") or meta.get("availability_total")
        limited = True
    else:
        ton_price = round(max(0.21, stars / 70.0), 2)
        supply = None if is_regular else (info.get("supply") or meta.get("availability_total"))
        limited = bool(meta.get("limited")) and not is_regular

    rarity = rarity_from_ton(ton_price, is_regular=is_regular)
    models_pair = models_norm_map.get(nkey)
    model_count = len(models_pair[1]) if models_pair else 0

    catalog.append(
        {
            "id": gid,
            "name": canonical_name,
            "stars": stars,
            "tonPrice": ton_price,
            "supply": supply,
            "drop": info["drop"],
            "limited": limited,
            "soldOut": bool(meta.get("sold_out")),
            "auction": info["auction"],
            "premiumOnly": info["premium_only"],
            "rarity": rarity,
            "isModel": False,
            "modelCount": model_count,
            "image": f"./gifts/png/{os.path.basename(g['png'])}",
            "fallbackImage": f"https://cdn.jsdelivr.net/gh/denzyve/cdn-telegram-gifts@main/{g['png']}",
        }
    )

# Add any new gifts present in id_to_name / Portals that weren't in denzyve snapshot (e.g., Hoarse Horse)
for gid, cname in id_to_name.items():
    if gid in seen_ids:
        continue
    nkey = norm(cname)
    p_entry = portals_map.get(nkey)
    ton_price = round_ton(float(p_entry["floor_price"])) if p_entry else 10.0
    supply = (p_entry.get("supply") if p_entry else None) or None
    models_pair = models_norm_map.get(nkey)
    model_count = len(models_pair[1]) if models_pair else 0
    catalog.append(
        {
            "id": gid,
            "name": cname,
            "stars": 500,
            "tonPrice": ton_price,
            "supply": supply,
            "drop": "limited",
            "limited": True,
            "soldOut": True,
            "auction": False,
            "premiumOnly": False,
            "rarity": rarity_from_ton(ton_price, is_regular=False),
            "isModel": False,
            "modelCount": model_count,
            "image": f"./gifts/png/gift_{gid}.png",
            "fallbackImage": f"https://cdn.changes.tg/gifts/originals/{gid}/Original.png",
        }
    )

base_by_norm = {norm(item["name"]): item for item in catalog}

# Build full models-catalog.json (all 8,059 models for on-demand inspection in База)
full_models_catalog = {}
for base_name, mlist in models_by_gift.items():
    base_item = base_by_norm.get(norm(base_name))
    base_floor = base_item["tonPrice"] if base_item else 6.0
    sorted_models = sorted(
        mlist,
        key=lambda m: (float(m.get("rarity") or m.get("rarityPermille", 20) / 10.0), m["name"]),
    )
    compact = []
    for m in sorted_models:
        r_pct = float(m.get("rarity") if m.get("rarity") is not None else (m.get("rarityPermille", 20) / 10.0))
        m_price = round_ton(base_floor * model_multiplier(r_pct))
        compact.append(
            {
                "name": m["name"],
                "rarityPct": r_pct,
                "tonPrice": m_price,
                "tier": rarity_from_ton(m_price),
            }
        )
    # Key by catalog base item name so lookup from DB card matches 100%
    key_name = base_item["name"] if base_item else base_name
    full_models_catalog[key_name] = {
        "apiName": base_name,
        "models": compact,
    }

# Also add playable standalone model items to gifts-db.json:
# 1) ALL 50 Happy Brownie poop models (so Какулька & Upgrade have every poop model!)
# 2) Top 3 distinct models across every other collectible gift (rarest, mid-rare, popular)
added_models = 0
for base_name, mlist in models_by_gift.items():
    base_item = base_by_norm.get(norm(base_name))
    if not base_item or not mlist:
        continue
    base_floor = base_item["tonPrice"]

    # Deduplicate by model name
    unique_models = []
    seen_mnames = set()
    for m in mlist:
        if m["name"] in seen_mnames:
            continue
        seen_mnames.add(m["name"])
        unique_models.append(m)

    sorted_m = sorted(
        unique_models,
        key=lambda m: (float(m.get("rarity") if m.get("rarity") is not None else (m.get("rarityPermille", 20) / 10.0)), m["name"]),
    )

    if norm(base_name) in ("happy brownie", "restless jar"):
        chosen = sorted_m
    else:
        n = len(sorted_m)
        picks_idx = sorted(set([0, max(0, n // 5), max(0, (n * 2) // 5), max(0, (n * 3) // 5), max(0, (n * 4) // 5)]))
        chosen = [sorted_m[i] for i in picks_idx]

    for m in chosen:
        r_pct = float(m.get("rarity") if m.get("rarity") is not None else (m.get("rarityPermille", 20) / 10.0))
        m_price = round_ton(base_floor * model_multiplier(r_pct))
        doc_id = str(m.get("documentId") or f"{base_item['id']}_{m['name']}")
        catalog.append(
            {
                "id": f"m_{base_item['id']}_{doc_id}",
                "name": f"{base_item['name']} · {m['name']}",
                "baseName": base_item["name"],
                "apiBaseName": base_name,
                "modelName": m["name"],
                "modelRarity": r_pct,
                "stars": base_item["stars"],
                "tonPrice": m_price,
                "supply": base_item["supply"],
                "drop": base_item["drop"],
                "limited": True,
                "soldOut": True,
                "auction": base_item["auction"],
                "premiumOnly": base_item["premiumOnly"],
                "rarity": rarity_from_ton(m_price),
                "isModel": True,
                "image": model_cdn_url(base_name, m["name"]),
                "fallbackImage": base_item["image"],
            }
        )
        added_models += 1

catalog.sort(key=lambda x: (-x["tonPrice"], x["name"]))

with open(os.path.join(OUT_SRC, "gifts.json"), "w", encoding="utf-8") as f:
    json.dump(catalog, f, ensure_ascii=False, indent=2)

with open(os.path.join(OUT_PUB, "gifts-db.json"), "w", encoding="utf-8") as f:
    json.dump(catalog, f, ensure_ascii=False)

with open(os.path.join(OUT_PUB, "models-catalog.json"), "w", encoding="utf-8") as f:
    json.dump(full_models_catalog, f, ensure_ascii=False)

base_count = sum(1 for x in catalog if not x.get("isModel"))
total_all_models = sum(len(v["models"]) for v in full_models_catalog.values())
print(f"Built gifts-db.json: {len(catalog)} total playable items ({base_count} base gifts + {added_models} curated models)")
print(f"Built models-catalog.json: {total_all_models} total official models across {len(full_models_catalog)} collections")
print("Rarity breakdown:", dict(Counter(x["rarity"] for x in catalog)))
print("Top 10:", [(x["name"], x["rarity"], x["tonPrice"]) for x in catalog[:10]])
print("Bottom 10:", [(x["name"], x["rarity"], x["tonPrice"]) for x in catalog[-10:]])
