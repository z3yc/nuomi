"""Build the side-view walking cutout from the middle dog of the first JPG.

This is a static side-view still (not a frame-by-frame walk cycle). The photo
puppet rocks/bobs this still while the desktop window moves sideways; the front
puppet handles idle, petting and gaze. Output: puppet/walk-side.png + manifest
field `walkSide`.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "references" / "source" / "maltese-primary.jpg"
PUPPET = ROOT / "public" / "models" / "photo-primary" / "puppet"
WORK = ROOT / "references" / "work"
CANVAS = (760, 1080)
# Generous crop around the middle (side-view) dog, keeping the back dog's ear out.
SIDE_CROP = (490, 160, 1430, 1180)  # 940 x 1020

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_photo_cutouts import nearest_core_decontaminate  # noqa: E402


def main() -> None:
    WORK.mkdir(parents=True, exist_ok=True)
    source = Image.open(SOURCE).convert("RGB")
    crop = source.crop(SIDE_CROP)
    crop.save(WORK / "photo-walk-crop.png")
    session = new_session("u2net")
    matte = remove(crop, session=session, alpha_matting=False)
    rgba = np.asarray(matte.convert("RGBA"))
    rgb = rgba[:, :, :3].copy()
    alpha = rgba[:, :, 3].astype(np.float32) / 255.0
    alpha[alpha < 0.02] = 0.0
    clean = nearest_core_decontaminate(rgb, alpha)
    cut = Image.fromarray(
        np.dstack([clean, (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)]), "RGBA"
    )
    cut.save(WORK / "photo-walk-cutout.png")

    # Fit the side dog to the portrait puppet canvas, paws near the bottom.
    target_w = 720
    target_h = round(cut.height * target_w / cut.width)
    scaled = cut.resize((target_w, target_h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    canvas.alpha_composite(scaled, ((CANVAS[0] - target_w) // 2, 1005 - target_h))
    canvas.save(PUPPET / "walk-side.png")

    manifest_path = PUPPET / "puppet.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["walkSide"] = "walk-side.png"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    # Checker preview.
    w, h = canvas.size
    yy, xx = np.indices((h, w))
    cells = ((xx // 24 + yy // 24) % 2) == 0
    bg = np.zeros((h, w, 3), np.uint8)
    bg[cells] = (219, 213, 205)
    bg[~cells] = (170, 164, 158)
    preview = Image.fromarray(bg).convert("RGBA")
    preview.alpha_composite(canvas)
    preview.convert("RGB").save(WORK / "photo-walk-checker.png")
    print(f"walk-side: crop={crop.size} canvas={canvas.size} bbox={canvas.getchannel('A').getbbox()}")


if __name__ == "__main__":
    main()

