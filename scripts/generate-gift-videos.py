#!/usr/bin/env python3
"""
Tạo hàng loạt video hiệu ứng quà tặng 9:16 (có nhân vật rồng chibi 3D/2.5D trên nền đen để ghép blend screen)
bằng Gemini Omni 1.2 Flash (gemini-omni-1.2-flash) và tự động gắn vào config/gifts.json.

Cách dùng:
  1. Đặt GEMINI_API_KEY vào biến môi trường hoặc file .env ở thư mục gốc.
  2. Chạy: python scripts/generate-gift-videos.py
     Hoặc tạo riêng 1 quà: python scripts/generate-gift-videos.py --only galaxy lion
"""

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GIFTS_JSON = ROOT / "config" / "gifts.json"
OUT_DIR = ROOT / "apps" / "game" / "public" / "videos"
OMNI_SCRIPT = Path(
    r"C:\Users\nguyen\.gemini\config\plugins\gemini-api\skills\gemini-omni-flash-api\scripts\video\generate_video.py"
)

GIFT_VIDEO_PROMPTS = {
    "rose": {
        "duration": 4,
        "prompt": (
            "Vertical 9:16 animation on a pure solid pitch black background for screen overlay VFX. "
            "A cute chibi red-orange fire dragon character happily waves its wings and smiles warmly "
            "while glowing pink rose petals swirl around it in soft magical light. Crisp 2.5D fantasy game art style, "
            "centered character in upper-middle frame, no text, no watermark."
        ),
    },
    "finger_heart": {
        "duration": 5,
        "prompt": (
            "Vertical 9:16 animation on a pure solid pitch black background for screen overlay VFX. "
            "A cute chibi cyan ice dragon character makes a heart gesture with glowing ice-blue sparkles "
            "and floating neon pink hearts rising around it. Crisp 2.5D fantasy game art style, "
            "centered character, no text, no watermark."
        ),
    },
    "perfume": {
        "duration": 8,
        "prompt": (
            "Vertical 9:16 animation on a pure solid pitch black background for screen overlay VFX. "
            "An adorable chibi emerald forest dragon spins gracefully through shimmering crystal ribbons "
            "and glowing cyan-emerald magic dust trails. Crisp 2.5D fantasy game art style, "
            "centered character, no text, no watermark."
        ),
    },
    "galaxy": {
        "duration": 10,
        "prompt": (
            "Vertical 9:16 cinematic animation on a pure solid pitch black background for screen overlay VFX. "
            "A majestic chibi cosmic purple dragon emerges from a swirling neon purple and cyan galaxy portal "
            "with shooting stars and orbiting stardust rings across the vertical frame. "
            "High quality 2.5D fantasy game art style, no text, no watermark."
        ),
    },
    "lion": {
        "duration": 12,
        "prompt": (
            "Vertical 9:16 grand cinematic animation on a pure solid pitch black background for screen overlay VFX. "
            "A royal golden-crowned dragon descends in radiant golden light pillars with a shimmering golden aura "
            "and swirling embers across the vertical frame. High quality 2.5D fantasy game art style, "
            "epic yet clean composition, no text, no watermark."
        ),
    },
    "tiktok_universe": {
        "duration": 12,
        "prompt": (
            "Vertical 9:16 grand finale animation on a pure solid pitch black background for screen overlay VFX. "
            "A celestial dragon spirit wearing a glowing crown flies upward through an expanding cosmic nebula gate "
            "with golden and violet light beams and stardust. High quality 2.5D fantasy game art style, "
            "no text, no watermark."
        ),
    },
}


def load_env_file():
    env_path = ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and v and k not in os.environ:
            os.environ[k] = v


def main():
    parser = argparse.ArgumentParser(description="Generate 9:16 gift character videos via Gemini Omni")
    parser.add_argument("--only", nargs="*", help="Only generate specific giftKeys (e.g. rose galaxy lion)")
    parser.add_argument("--resolution", default="1080p", choices=["360p", "720p", "1080p"])
    args = parser.parse_args()

    load_env_file()
    if not os.environ.get("GEMINI_API_KEY"):
        print("[LOI] Thieu GEMINI_API_KEY! Hay them GEMINI_API_KEY=... vao file .env hoac bien moi truong.")
        sys.exit(1)

    if not OMNI_SCRIPT.exists():
        print(f"[LOI] Khong tim thay script Gemini Omni tai: {OMNI_SCRIPT}")
        sys.exit(1)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    targets = args.only if args.only else list(GIFT_VIDEO_PROMPTS.keys())

    gifts_data = json.loads(GIFTS_JSON.read_text(encoding="utf-8"))
    mapping_by_key = {m["giftKey"]: m for m in gifts_data.get("giftMappings", [])}

    for key in targets:
        if key not in GIFT_VIDEO_PROMPTS:
            print(f"[BO QUA] Khong co prompt cho '{key}'")
            continue
        spec = GIFT_VIDEO_PROMPTS[key]
        out_file = OUT_DIR / f"{key}.mp4"
        print(f"=== Dang tao video '{key}' ({spec['duration']}s, 9:16, {args.resolution}) ===")
        cmd = [
            sys.executable,
            str(OMNI_SCRIPT),
            spec["prompt"],
            "--aspect-ratio",
            "9:16",
            "--resolution",
            args.resolution,
            "--duration",
            str(spec["duration"]),
            "--output",
            str(out_file),
        ]
        res = subprocess.run(cmd)
        if res.returncode != 0:
            print(f"[LOI] Tao video '{key}' that bai (exit {res.returncode}).")
            continue

        if key in mapping_by_key:
            mapping_by_key[key]["videoUrl"] = f"/videos/{key}.mp4"
            print(f"[OK] Da luu {out_file} va cap nhat videoUrl trong config/gifts.json")

    GIFTS_JSON.write_text(json.dumps(gifts_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("=== Hoan tat! ===")


if __name__ == "__main__":
    main()
