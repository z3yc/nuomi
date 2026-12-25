#!/usr/bin/env python3
"""Build the explicitly licensed cats used by Nuomi Pet.

Sources (downloaded manually; no network access here):
  --codex-dir: folder with one subfolder per entry in CODEX_CATS below.
               Each subfolder contains spritesheet.webp/png and the upstream
               license files named in that entry (LICENSE, or for Maodie
               LICENSE-ASSETS + LICENSE + NOTICE.md).

Outputs public/models/<id>/ and the license/notice files under licenses/.
All five sheets use the standard Codex 8-column, 192x208 cell layout with
nine authored state rows (rows 0..8).
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "public" / "models"
LICENSES = ROOT / "licenses"

# Standard 8-column Codex pet atlas, rows 0..8.
FRAME_W, FRAME_H, COLUMNS, ROWS_USED = 192, 208, 8, 9
STATES = {
    "idle": (0, 6, 1100, True),
    "run-right": (1, 8, 1060, True),
    "run-left": (2, 8, 1060, True),
    "wave": (3, 4, 700, False),
    "jump": (4, 5, 840, False),
    "failed": (5, 8, 1220, False),
    "waiting": (6, 6, 1010, False),
    "running": (7, 6, 820, False),
    "review": (8, 6, 1030, False),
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
EXTRAS = [
    {"animation": "failed", "label": "委屈一下"},
    {"animation": "running", "label": "忙起来"},
    {"animation": "review", "label": "检查一下"},
]

CODEX_CATS = [
    {
        "id": "tuantuan-kitten",
        "source": "tuantuan",
        "petName": "团团",
        "author": "JbBom",
        "sourceRepo": "https://github.com/JbBom/tuantuan-codex-pet",
        "licenseFile": "Tuantuan-MIT.txt",
        "license": "MIT License",
        "description": "橘白短毛小猫，奶呼呼的圆脸：会坐好、小跑、抬爪、小跳和安静等待。",
    },
    {
        "id": "tianhuahua-calico",
        "source": "tianhua",
        "petName": "天花花",
        "author": "D1a0y1bb",
        "sourceRepo": "https://github.com/D1a0y1bb/Tian-Hua-Hua-Codex-Pet",
        "licenseFile": "TianHuaHua-MIT.txt",
        "license": "MIT License",
        "description": "圆滚滚的三花小猫，困困的眼神；像素风，会小跑、抬爪、跳起和安静等待。",
    },
    {
        "id": "diandian-tabby",
        "source": "diandian",
        "petName": "点点",
        "author": "LLLucasXU",
        "sourceRepo": "https://github.com/LLLucasXU/diandian-codex-pet",
        "licenseFile": "Diandian-MIT.txt",
        "license": "MIT License",
        "description": "棕灰虎斑加白的小猫，安静温和，眯眼休息的样子；会小跑、抬爪、小跳和等待。",
    },
    {
        "id": "mimi-silver-tabby",
        "source": "mimi",
        "petName": "Mimi",
        "author": "Jerry (Spacebody)",
        "sourceRepo": "https://github.com/Spacebody/mimi-codex-pet",
        "licenseFile": "Mimi-MIT.txt",
        "license": "MIT License",
        "description": "银虎斑美国短毛小猫，亮绿色眼睛；会坐好、小跑、抬爪、跳起和等待。",
    },
    {
        "id": "maodie-orange",
        "source": "maodie",
        "petName": "耄耋",
        "author": "Octane0411",
        "sourceRepo": "https://github.com/Octane0411/maodie-codex-pet",
        "licenseFile": "Maodie-CC-BY-4.0.txt",
        "licenseSource": "LICENSE-ASSETS",
        "license": "Artwork CC BY 4.0; upstream code MIT",
        "codeLicenseSource": "LICENSE",
        "codeLicenseFile": "Maodie-code-MIT.txt",
        "upstreamNoticeSource": "NOTICE.md",
        "description": "圆头飞机耳、粉鼻眯眼的橘白猫，凶萌又倔强；会小跑、抬爪、跳起和等待。",
    },
]


def write_manifest(out: Path, manifest: dict) -> None:
    (out / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def copy_license(source: Path, central_name: str, model_out: Path, model_name: str) -> None:
    text = source.read_text(encoding="utf-8")
    (LICENSES / central_name).write_text(text, encoding="utf-8")
    (model_out / model_name).write_text(text, encoding="utf-8")


def build_codex_cat(source_root: Path, cat: dict) -> str:
    folder = source_root / cat["source"]
    sheets = list(folder.glob("spritesheet.*"))
    if not sheets:
        raise SystemExit(f"missing spritesheet in {folder}")
    source = sheets[0]
    image = Image.open(source).convert("RGBA")
    if image.width != FRAME_W * COLUMNS or image.height < FRAME_H * ROWS_USED:
        raise SystemExit(f"unexpected sheet size for {cat['id']}: {image.size}")
    cropped = image.crop((0, 0, FRAME_W * COLUMNS, FRAME_H * ROWS_USED))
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
            "license": cat["license"],
            "retrieved": "2026-12-25",
            "sourceAssetSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "modified": "trimmed to rows 0..8, repacked as lossless WebP; frame pixels unchanged; durations from Codex Pet standard rows",
        },
        "canvas": [FRAME_W, FRAME_H],
        "roles": ROLES,
        "extras": EXTRAS,
        "animations": animations,
    }
    write_manifest(out, manifest)

    license_source = folder / cat.get("licenseSource", "LICENSE")
    license_text = license_source.read_text(encoding="utf-8")
    (LICENSES / cat["licenseFile"]).write_text(license_text, encoding="utf-8")
    (out / "LICENSE.txt").write_text(license_text, encoding="utf-8")
    notice_lines = [
        f"{cat['petName']} — {cat['author']}",
        f"Source: {cat['sourceRepo']}",
        f"License: {cat['license']} (see LICENSE.txt and licenses/{cat['licenseFile']}).",
        "Modification: trimmed to rows 0..8, repacked as lossless WebP; frame pixels preserved.",
    ]
    if cat.get("codeLicenseSource"):
        code_source = folder / cat["codeLicenseSource"]
        copy_license(code_source, cat["codeLicenseFile"], out, "CODE-LICENSE.txt")
        notice_lines.append(
            f"Upstream code: MIT (CODE-LICENSE.txt, licenses/{cat['codeLicenseFile']})."
        )
    if cat.get("upstreamNoticeSource"):
        upstream_notice = (folder / cat["upstreamNoticeSource"]).read_text(encoding="utf-8")
        (out / "UPSTREAM-NOTICE.md").write_text(upstream_notice, encoding="utf-8")
        notice_lines.append("Upstream provenance/notice: UPSTREAM-NOTICE.md (copied unchanged).")
    notice_lines.append("")
    (out / "NOTICE.txt").write_text("\n".join(notice_lines), encoding="utf-8")
    return f"{cat['id']}: 1536x{FRAME_H * ROWS_USED} lossless WebP"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--codex-dir", required=True)
    args = parser.parse_args()
    codex_root = Path(args.codex_dir)
    LICENSES.mkdir(parents=True, exist_ok=True)
    results = [build_codex_cat(codex_root, cat) for cat in CODEX_CATS]
    notice = [
        "# Explicitly licensed cats used by Nuomi Pet",
        "",
        "These five cats have explicit licenses from their original authors'",
        "repositories (not just a marketplace commercial-use declaration).",
        "Four are MIT; Maodie's artwork is CC BY 4.0 (and its upstream code is MIT).",
        "Artwork was repacked without redrawing frame pixels; full license texts",
        "are reproduced under licenses/ and in each model folder.",
        "",
    ]
    for cat in CODEX_CATS:
        notice.append(
            f"- {cat['petName']} — {cat['author']}: {cat['sourceRepo']} ({cat['license']}; rows 0..8)"
        )
    notice.append("")
    (LICENSES / "MIT-cats-NOTICE.txt").write_text("\n".join(notice), encoding="utf-8")
    print("\n".join(results))


if __name__ == "__main__":
    main()
