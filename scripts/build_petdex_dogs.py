"""Build built-in sprite-pet skins from selected Petdex community dog packs.

Source: https://petdex.dev/pets/<slug> (Petdex by Crafter Station; sprite artwork
belongs to each creator). These three pets were selected via Petdex's
`commercial=1` catalog filter, meaning the submitters declared a license that
permits commercial use. Petdex's public manifest does not expose the exact
license identifier, so see the source page / verify with the creator before
external redistribution. Authors and pages are recorded in each manifest and
NOTICE.

Petdex Codex sprite sheets use 8 columns × 9/11 rows of 192×208 cells. We trim
the unused rows, keep the authored frames 0..6 (idle, run-right, run-left,
waving, jumping, waiting), repack as lossless WebP sheet.webp, and write our
role-based manifest. Frame pixels are not edited.

Usage:
    python scripts/build_petdex_dogs.py --source-dir C:\\path\\to\\petdex-dogs
    # source-dir/<source>/spritesheet.{png,webp} from each Petdex zip
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
OUT_ROOT = ROOT / "public" / "models"
LICENSES = ROOT / "licenses"
FRAME_W, FRAME_H, COLUMNS = 192, 208, 8

DOGS = [
    {
        "id": "dandelion-samoyed",
        "source": "dandelion",
        "name": "蒲公英 · 萨摩耶",
        "petName": "Dandelion",
        "author": "Jason D.",
        "petdexSlug": "dandelion",
    },
    {
        "id": "cheeto-terrier",
        "source": "cheeto",
        "name": "奇多 · 约克夏",
        "petName": "Cheeto",
        "author": "lydia-kim",
        "petdexSlug": "cheeto-petdex-prototype",
    },
    {
        "id": "rocky-corgi",
        "source": "rocky",
        "name": "洛奇 · 柯基",
        "petName": "Rocky",
        "author": "Ken H.",
        "petdexSlug": "rocky-4",
    },
    {
        "id": "yuanyuan-teddy",
        "source": "yuanyuan",
        "name": "元元 · 泰迪",
        "petName": "元元 · 泰迪",
        "author": "yubin g.",
        "petdexSlug": "yuanyuan-work",
        "description": "奶油白卷毛的小泰迪，带粉色项圈；会坐好、举起前爪小跑、挥爪、跳起和安静等待。",
    },
    {
        "id": "pangqiu-cream",
        "source": "pangqiu",
        "name": "胖球 · 奶油小狗",
        "petName": "胖球",
        "author": "mingke z.",
        "petdexSlug": "pangqiu",
        "description": "奶油色、毛茸茸的中国土松小狗；坐着、小跑、抬爪、跳跃和安静等待都齐全。",
    },
    {
        "id": "dasheng-siamese",
        "source": "dasheng",
        "name": "大圣 · 暹罗小猫",
        "petName": "大圣",
        "author": "Jasmine S.",
        "petdexSlug": "dasheng-2",
        "description": "奶油白、深色重点色的小暹罗猫，蓝眼睛、金铃铛；会坐好、小跑、抬爪、跳跃和等待。",
    },
    {
        "id": "tisha-longhair",
        "source": "tisha",
        "name": "Tisha · 长毛猫",
        "petName": "Tisha",
        "author": "Dmitry I.",
        "petdexSlug": "tisha",
        "description": "灰白相间的蓬松长毛猫，琥珀色眼睛；温柔插画风，坐姿、小跑、抬爪、跳跃都齐全。",
    },
    {
        "id": "milkball-british",
        "source": "milkball2",
        "name": "奶球 · 英短小猫",
        "petName": "奶球",
        "author": "vernal m.",
        "petdexSlug": "milkball-2",
        "description": "圆脸浅灰白小猫、绿眼睛、慵懒软萌；会坐好、迈步、抬爪、小跳和安静等待。",
    },
    {
        "id": "pangfu-tabby",
        "source": "huahua",
        "name": "胖福 · 狸花猫",
        "petName": "胖福",
        "author": "wyii",
        "petdexSlug": "huahua-tabby",
        "description": "灰棕狸花加白胸爪的手绘小猫，绿眼睛、环纹尾巴；坐姿、小跑、抬爪、跳跃、等待。",
    },
]

# Petdex page metadata for the standard 9-state Codex layout. Only rows 0..6
# are kept; later "failed/running/review" rows are coding-agent statuses that
# are not needed by Nuomi Pet. Durations are uniform per frame here.
STATES = {
    "idle": (0, 6, 1100, True),
    "run-right": (1, 8, 1060, True),
    "run-left": (2, 8, 1060, True),
    "wave": (3, 4, 700, False),
    "jump": (4, 5, 840, False),
    "waiting": (6, 6, 1010, False),
}
ROLES = {
    "idle": "idle",
    "walkRight": "run-right",
    "walkLeft": "run-left",
    "pet": "wave",
    "petMirror": False,
    "reaction": "jump",
    "idleVariety": "waiting",
}
ROWS_USED = 7


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-dir", required=True)
    args = parser.parse_args()
    source_root = Path(args.source_dir)
    notices = [
        "# Petdex community dog pets used by Nuomi Pet",
        "",
        "Petdex (https://petdex.dev) is a gallery by Crafter Station. The artwork",
        "belongs to its creators. These pets were found through Petdex's",
        "`commercial=1` filter, meaning the submitter declared a commercial-use-",
        "compatible license (CC0 / CC-BY / CC-BY-SA). The public API does not",
        "expose which of those was chosen; confirm via the source page/creator",
        "before redistribution beyond personal use.",
        "",
    ]
    for dog in DOGS:
        folder = source_root / dog["source"]
        candidates = list(folder.glob("spritesheet.*"))
        if not candidates:
            raise SystemExit(f"missing spritesheet in {folder}")
        source = candidates[0]
        image = Image.open(source).convert("RGBA")
        if image.width != FRAME_W * COLUMNS or image.height < FRAME_H * ROWS_USED:
            raise SystemExit(f"unexpected sheet size for {dog['id']}: {image.size}")
        sheet = image.crop((0, 0, FRAME_W * COLUMNS, FRAME_H * ROWS_USED))
        out = OUT_ROOT / dog["id"]
        out.mkdir(parents=True, exist_ok=True)
        sheet_path = out / "sheet.webp"
        sheet.save(sheet_path, "WEBP", lossless=True, method=4)

        animations = {}
        for key, (row, frames, duration_ms, loop) in STATES.items():
            animations[key] = {
                "sheet": "sheet.webp",
                "frames": frames,
                "frameWidth": FRAME_W,
                "frameHeight": FRAME_H,
                "columns": COLUMNS,
                "rowOffset": row,
                "durations": [duration_ms / frames] * frames,
                "loop": loop,
            }
        page = f"https://petdex.dev/pets/{dog['petdexSlug']}"
        manifest = {
            "version": 2,
            "name": dog["petName"],
            "description": dog.get("description", dog["petName"]),
            "source": {
                "provider": "Petdex",
                "page": page,
                "petdexSlug": dog["petdexSlug"],
                "author": dog["author"],
                "license": "commercial-use-compatible license declared to Petdex; confirm exact license via source page",
                "retrieved": "2026-12-25",
                "sourceAssetSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
                "modified": "trimmed to rows 0..6, repacked as lossless WebP; frame pixels unchanged; durations from Petdex display metadata",
            },
            "canvas": [FRAME_W, FRAME_H],
            "roles": ROLES,
            "animations": animations,
        }
        (out / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        notice = "\n".join(
            [
                f"{dog['petName']} — {dog['author']}",
                f"Source: {page}",
                "License: commercial-use-compatible license declared to Petdex; exact license not exposed by public manifest.",
                "Modification: trimmed to rows 0..6, repacked as lossless WebP, original frame pixels preserved.",
                "",
            ]
        )
        (out / "NOTICE.txt").write_text(notice, encoding="utf-8")
        notices.append(f"- **{dog['name']}** (`{dog['petdexSlug']}`) — by **{dog['author']}**; {page}")
        print(
            f"{dog['id']}: {sheet.size[0]}x{sheet.size[1]} -> {sheet_path.stat().st_size:,} bytes"
        )
    (LICENSES / "Petdex-dogs-NOTICE.txt").write_text("\n".join(notices) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
