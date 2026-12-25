#!/usr/bin/env python3
"""Build the genuinely MIT-licensed cats used by Nuomi Pet.

Sources (downloaded manually; no network access here):
  --codex-dir: folder with tuantuan/ and tianhua/ each containing spritesheet.webp
               and the upstream LICENSE from JbBom/tuantuan-codex-pet and
               D1a0y1bb/Tian-Hua-Hua-Codex-Pet.

Outputs public/models/{tuantuan-kitten,tianhuahua-calico}/ and the MIT notices under licenses/.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "public" / "models"
LICENSES = ROOT / "licenses"

# Standard 8-column Codex pet atlas (MIT authors' sheets): rows 0..6.
FRAME_W, FRAME_H, COLUMNS = 192, 208, 8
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

CODEX_CATS = [
    {
        "id": "tuantuan-kitten",
        "source": "tuantuan",
        "petName": "团团",
        "author": "JbBom",
        "sourceRepo": "https://github.com/JbBom/tuantuan-codex-pet",
        "licenseFile": "Tuantuan-MIT.txt",
        "description": "橘白短毛小猫，奶呼呼的圆脸：会坐好、小跑、抬爪、小跳和安静等待。",
    },
    {
        "id": "tianhuahua-calico",
        "source": "tianhua",
        "petName": "天花花",
        "author": "D1a0y1bb",
        "sourceRepo": "https://github.com/D1a0y1bb/Tian-Hua-Hua-Codex-Pet",
        "licenseFile": "TianHuaHua-MIT.txt",
        "description": "圆滚滚的三花小猫，困困的眼神；像素风，会小跑、抬爪、跳起和安静等待。",
    },
]

def write_manifest(out: Path, manifest: dict) -> None:
    (out / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def build_codex_cat(source_root: Path, cat: dict) -> str:
    folder = source_root / cat["source"]
    sheets = list(folder.glob("spritesheet.*"))
    if not sheets:
        raise SystemExit(f"missing spritesheet in {folder}")
    source = sheets[0]
    image = Image.open(source).convert("RGBA")
    if image.width != FRAME_W * COLUMNS or image.height < FRAME_H * 7:
        raise SystemExit(f"unexpected sheet size for {cat['id']}: {image.size}")
    cropped = image.crop((0, 0, FRAME_W * COLUMNS, FRAME_H * 7))
    out = MODELS / cat["id"]
    out.mkdir(parents=True, exist_ok=True)
    cropped.save(out / "sheet.webp", "WEBP", lossless=True, method=4)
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
    manifest = {
        "version": 2,
        "name": cat["petName"],
        "description": cat["description"],
        "source": {
            "provider": "Codex Pet community / author GitHub",
            "repo": cat["sourceRepo"],
            "author": cat["author"],
            "license": "MIT",
            "retrieved": "2026-12-25",
            "sourceAssetSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "modified": "trimmed to rows 0..6, repacked as lossless WebP; frame pixels unchanged; durations from Codex Pet standard rows",
        },
        "canvas": [FRAME_W, FRAME_H],
        "roles": ROLES,
        "animations": animations,
    }
    write_manifest(out, manifest)
    license_text = (folder / "LICENSE").read_text(encoding="utf-8")
    (LICENSES / cat["licenseFile"]).write_text(license_text, encoding="utf-8")
    (out / "LICENSE.txt").write_text(license_text, encoding="utf-8")
    notice = "\n".join(
        [
            f"{cat['petName']} — {cat['author']}",
            f"Source: {cat['sourceRepo']}",
            "License: MIT License (full text in LICENSE.txt and licenses/" + cat["licenseFile"] + ").",
            "Modification: trimmed to rows 0..6, repacked as lossless WebP; frame pixels preserved.",
            "",
        ]
    )
    (out / "NOTICE.txt").write_text(notice, encoding="utf-8")
    return f"{cat['id']}: 1536x1456 lossless WebP"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--codex-dir", required=True)
    args = parser.parse_args()
    codex_root = Path(args.codex_dir)
    LICENSES.mkdir(parents=True, exist_ok=True)
    results = [build_codex_cat(codex_root, cat) for cat in CODEX_CATS]
    notice = [
        "# MIT-licensed cats used by Nuomi Pet",
        "",
        "These two cats have explicit MIT licenses from their original authors'",
        "repositories (not just a marketplace commercial-use declaration).",
        "Artwork was repacked without redrawing frame pixels; full license texts",
        "are reproduced under licenses/ and in each model folder.",
        "",
    ]
    for cat in CODEX_CATS:
        notice.append(f"- {cat['petName']} — {cat['author']}: {cat['sourceRepo']} (MIT; trims rows 0..6)")
    notice.append("")
    (LICENSES / "MIT-cats-NOTICE.txt").write_text("\n".join(notice), encoding="utf-8")
    print("\n".join(results))


if __name__ == "__main__":
    main()
