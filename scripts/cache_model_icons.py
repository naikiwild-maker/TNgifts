import json
import os
import re
import subprocess
import tempfile
import urllib.parse
from PIL import Image

ROOT = r"C:\Users\Naiki\.gemini\antigravity\scratch\tngifts"
DB_PATH = os.path.join(ROOT, "public", "data", "gifts-db.json")
OUT_DIR = os.path.join(ROOT, "public", "gifts", "models")
os.makedirs(OUT_DIR, exist_ok=True)

with open(DB_PATH, encoding="utf-8") as f:
    db = json.load(f)


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


targets = [g for g in db if g.get("isModel")]
# Prioritize Happy Brownie (poop models) first, then the rest
targets.sort(key=lambda g: (0 if g.get("baseName") == "Happy Brownie" else 1, g["name"]))
print(f"Preparing {len(targets)} curated model icons...", flush=True)

tmp_dir = tempfile.mkdtemp(prefix="tng_models_")
cfg_lines = []
pending = []

for g in targets:
    base_slug = slugify(g.get("apiBaseName") or g.get("baseName") or "gift")
    model_slug = slugify(g.get("modelName") or g["id"])
    sub_dir = os.path.join(OUT_DIR, base_slug)
    os.makedirs(sub_dir, exist_ok=True)
    webp_path = os.path.join(sub_dir, f"{model_slug}.webp")
    rel_url = f"./gifts/models/{base_slug}/{model_slug}.webp"

    if os.path.exists(webp_path) and os.path.getsize(webp_path) > 300:
        g["image"] = rel_url
        continue

    cdn_url = (
        "https://cdn.changes.tg/gifts/models/"
        + urllib.parse.quote(g.get("apiBaseName") or g.get("baseName"), safe="")
        + "/png/"
        + urllib.parse.quote(g.get("modelName"), safe="")
        + ".png"
    )
    png_tmp = os.path.join(tmp_dir, f"{g['id']}.png")
    pending.append((g, png_tmp, webp_path, rel_url))
    cfg_lines.append(f'url = "{cdn_url}"')
    cfg_lines.append(f'output = "{png_tmp.replace(chr(92), "/")}"')

if cfg_lines:
    # Run in batches of 150 to keep HTTP/2 streams crisp and show progress
    batch_size = 150
    for i in range(0, len(pending), batch_size):
        chunk = pending[i : i + batch_size]
        chunk_cfg = os.path.join(tmp_dir, f"curl_{i}.cfg")
        with open(chunk_cfg, "w", encoding="utf-8") as cf:
            for item, png_tmp, _, _ in chunk:
                cdn_url = (
                    "https://cdn.changes.tg/gifts/models/"
                    + urllib.parse.quote(item.get("apiBaseName") or item.get("baseName"), safe="")
                    + "/png/"
                    + urllib.parse.quote(item.get("modelName"), safe="")
                    + ".png"
                )
                cf.write(f'url = "{cdn_url}"\n')
                cf.write(f'output = "{png_tmp.replace(chr(92), "/")}"\n')
        subprocess.run(
            ["curl.exe", "-sS", "-f", "--parallel", "--parallel-max", "24", "-m", "25", "-K", chunk_cfg],
            capture_output=True,
        )
        print(f"Downloaded batch {min(i + batch_size, len(pending))}/{len(pending)}", flush=True)

ok = 0
fail = 0
total_bytes = 0
for g, png_tmp, webp_path, rel_url in pending:
    if os.path.exists(png_tmp) and os.path.getsize(png_tmp) > 300:
        try:
            im = Image.open(png_tmp).convert("RGBA")
            im.thumbnail((160, 160), Image.Resampling.LANCZOS)
            im.save(webp_path, format="WEBP", quality=84, method=6)
            g["image"] = rel_url
            ok += 1
            total_bytes += os.path.getsize(webp_path)
            continue
        except Exception:
            pass
    fail += 1

# Cleanup temp dir
import shutil
shutil.rmtree(tmp_dir, ignore_errors=True)

with open(DB_PATH, "w", encoding="utf-8") as f:
    json.dump(db, f, ensure_ascii=False)

with open(os.path.join(ROOT, "src", "data", "gifts.json"), "w", encoding="utf-8") as f:
    json.dump(db, f, ensure_ascii=False, indent=2)

hb_cached = sum(1 for g in db if g.get("baseName") == "Happy Brownie" and g["image"].endswith(".webp"))
print(f"DONE: compressed {ok} WebPs ({total_bytes/1024/1024:.2f} MB total, avg {total_bytes/max(1,ok)/1024:.1f} KB/icon), fail={fail}, HappyBrownie={hb_cached}/50", flush=True)
