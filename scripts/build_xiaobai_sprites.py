"""Repack XiaoBai's Apache-2.0 APNG animations as lossless WebP sprite sheets.

Upstream: https://github.com/bhunter0921/XiaoBai-Public (bhunter0921, Apache-2.0).
Only six animations are used here. Frame pixels are not edited; each APNG frame
is laid out horizontally and the original per-frame delays are kept verbatim
in manifest.json. XiaoBai is a frame-animated Bichon character, not Live2D.

Usage:
    python scripts/build_xiaobai_sprites.py --source C:\\path\\to\\XiaoBai-Public

Requires Pillow (see scripts/requirements-assets.txt).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "models" / "xiaobai-bichon"
LICENSES = ROOT / "licenses"
UPSTREAM_NAME = "XiaoBai / 小白"
UPSTREAM_AUTHOR = "bhunter0921"
UPSTREAM_REPO = "https://github.com/bhunter0921/XiaoBai-Public"
UPSTREAM_LICENSE = "Apache-2.0"

# key -> (APNG file under themes/xiaobai-bichon/assets, loop)
ANIMATIONS = {
    "idle": ("idle.apng", True),
    "roam": ("roam.apng", True),
    "click-left": ("d02-click-left-v0.1.apng", False),
    "drag": ("d01-drag-v0.1.apng", True),
    "double-jump": ("d06-double-jump-v0.1.apng", False),
    "look-around": ("c01-look-around-v0.1.apng", False),
}


def frames_and_delays(apng: Image.Image) -> tuple[list[Image.Image], list[float]]:
    frames: list[Image.Image] = []
    delays: list[float] = []
    for index in range(apng.n_frames):
        apng.seek(index)
        frames.append(apng.convert("RGBA").copy())
        delays.append(float(apng.info.get("duration", 100)))
    return frames, delays


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, help="Path to a XiaoBai-Public checkout")
    args = parser.parse_args()
    source = Path(args.source).resolve()
    asset_dir = source / "themes" / "xiaobai-bichon" / "assets"
    if not asset_dir.is_dir():
        raise SystemExit(f"找不到 XiaoBai 资源目录：{asset_dir}")
    try:
        commit = subprocess.run(
            ["git", "-C", str(source), "rev-parse", "HEAD"],
            check=True,
            capture_output=True,
            text=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        commit = ""

    OUT.mkdir(parents=True, exist_ok=True)
    animations: dict[str, dict] = {}
    canvas = None
    for key, (filename, loop) in ANIMATIONS.items():
        path = asset_dir / filename
        apng = Image.open(path)
        frames, delays = frames_and_delays(apng)
        width, height = frames[0].size
        canvas = canvas or [width, height]
        if [width, height] != canvas:
            raise SystemExit(f"{filename} 尺寸不一致：{frames[0].size} vs {canvas}")
        # WebP's largest supported edge is 16383px; the 48-frame drag sheet
        # therefore uses a grid (at most 8 columns) instead of a single row.
        columns = min(len(frames), 8)
        rows = (len(frames) + columns - 1) // columns
        sheet = Image.new("RGBA", (width * columns, height * rows), (0, 0, 0, 0))
        for index, frame in enumerate(frames):
            sheet.paste(frame, ((index % columns) * width, (index // columns) * height))
        sheet_path = OUT / f"{key}.webp"
        sheet.save(sheet_path, "WEBP", lossless=True, method=4)
        animations[key] = {
            "sheet": sheet_path.name,
            "frames": len(frames),
            "frameWidth": width,
            "frameHeight": height,
            "columns": columns,
            "rows": rows,
            "durations": delays,
            "loop": loop,
            "sourceFile": filename,
            "sourceSha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
        print(
            f"{key}: {len(frames)} frames, {sum(delays):.0f}ms, "
            f"grid {columns}x{rows}, {sheet_path.stat().st_size:,} bytes"
        )

    manifest = {
        "version": 1,
        "name": UPSTREAM_NAME,
        "source": {
            "repo": UPSTREAM_REPO,
            "author": UPSTREAM_AUTHOR,
            "commit": commit,
            "license": UPSTREAM_LICENSE,
            "modified": "APNG frames repacked into lossless WebP sprite sheets; delays preserved.",
        },
        "canvas": canvas,
        "roles": {
            "idle": "idle",
            "walkRight": "roam",
            "pet": "click-left",
            "reaction": "double-jump",
            "drag": "drag",
            "idleVariety": "look-around",
            "petMirror": True,
        },
        "animations": animations,
    }
    (OUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    LICENSES.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source / "LICENSE", LICENSES / "XiaoBai-Apache-2.0.txt")
    shutil.copyfile(source / "NOTICE", LICENSES / "XiaoBai-NOTICE.txt")
    (OUT / "NOTICE.txt").write_text(
        "\n".join(
            [
                f"{UPSTREAM_NAME} — {UPSTREAM_AUTHOR}",
                f"Source: {UPSTREAM_REPO}",
                f"License: {UPSTREAM_LICENSE}",
                "Animations used: idle, roam, click-left, drag, double-jump, look-around.",
                "Modification: APNG frames repacked as WebP sprite sheets; delays preserved.",
                "The full license and upstream NOTICE are in licenses/XiaoBai-Apache-2.0.txt and",
                "licenses/XiaoBai-NOTICE.txt.",
                "",
            ]
        ),
        encoding="utf-8",
    )
    print(f"manifest written: {OUT / 'manifest.json'} (commit {commit or 'unknown'})")


if __name__ == "__main__":
    main()
