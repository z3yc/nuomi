"""Build the layered 2.5D photo-puppet assets for the primary dog.

Input: public/models/photo-primary/dog.png (the 760x1080 alpha cutout produced
by build_photo_cutouts.py). Output: public/models/photo-primary/puppet/ with

  base.png      body, scarf and an underlap band near the neck seam
  head.png      head/ears/scarf-top region with the original eyes erased
  eye-left.png  feathered eye patch cropped from the original photo
  eye-right.png
  puppet.json   pivots and eye-patch boxes consumed by PhotoPuppetStage

At rest the layers reconstruct the original cutout (verified by the script).
This is a 2D cutout puppet, not a Live2D rig.
"""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
DOG = ROOT / "public" / "models" / "photo-primary" / "dog.png"
OUT = DOG.parent / "puppet"
WORK = ROOT / "references" / "work"

CANVAS_W, CANVAS_H = 760, 1080
HEAD_PIVOT = (386.0, 435.0)
NECK_UNDERLAP = 8
# y where the white fur meets the scarf ring, sampled from the front photo.
# Outside the central neck span the boundary drops below the ears (460), because
# the refined fur matte restores the full ear tips out to x~115..652.
BOUNDARY_X = np.array([60, 190, 212, 224, 238, 270, 310, 350, 386, 420, 460, 500, 530, 548, 560, 580, 700])
BOUNDARY_Y = np.array([460, 460, 455, 440, 412, 419, 425, 432, 435, 431, 426, 421, 411, 403, 460, 460, 460])
# The actual neck/scarf seam is the central span; at the outer ear tips we do
# not keep an underlap band (it would leave ghost ear fringes when the head moves).
UNDERLAP_X0, UNDERLAP_X1 = 238, 548

EYES = [
    {
        "id": "left",
        "cx": 314,
        "cy": 283,
        "patch_half_w": 44,
        "patch_half_h": 40,
        "mask_rx": 35,
        "mask_ry": 29,
        "bottom_y": 307,
    },
    {
        "id": "right",
        "cx": 473,
        "cy": 283,
        "patch_half_w": 44,
        "patch_half_h": 40,
        "mask_rx": 35,
        "mask_ry": 29,
        "bottom_y": 307,
    },
]


def ellipse_mask_shape(shape: tuple[int, int], center: tuple[int, int], axes: tuple[int, int]) -> np.ndarray:
    mask = np.zeros(shape, np.uint8)
    cv2.ellipse(mask, center, axes, 0, 0, 360, 255, -1, cv2.LINE_AA)
    return mask


def build_eye_inpaint_mask(rgb: np.ndarray) -> np.ndarray:
    mask = np.zeros(rgb.shape[:2], np.uint8)
    for eye in EYES:
        cv2.ellipse(
            mask,
            (eye["cx"], eye["cy"]),
            (eye["mask_rx"] + 1, eye["mask_ry"] + 1),
            0,
            0,
            360,
            255,
            -1,
            cv2.LINE_AA,
        )
    return (mask > 0).astype(np.uint8) * 255


def make_head_partition() -> tuple[np.ndarray, np.ndarray]:
    """Returns (head_alpha_factor, base_alpha_factor) in [0, 1]."""
    xs = np.arange(CANVAS_W, dtype=np.float32)
    ys = np.arange(CANVAS_H, dtype=np.float32)[:, None]
    boundary = np.interp(xs, BOUNDARY_X, BOUNDARY_Y).astype(np.float32)[None, :]
    above = np.clip(boundary - ys + 0.5, 0.0, 1.0)
    # Smooth transition of the underlap band only in the central neck-span.
    span = np.clip((xs - (UNDERLAP_X0 - 12)) / 24.0, 0.0, 1.0)
    span *= np.clip(((UNDERLAP_X1 + 12) - xs) / 24.0, 0.0, 1.0)
    underlap_band = np.clip((ys - (boundary - NECK_UNDERLAP)) + 0.5, 0.0, 1.0) * span[None, :]
    # head owns `above`; base gets everything except the part more than
    # NECK_UNDERLAP px above the seam. Duplicate the 8px band for overlap.
    base_keep = 1.0 - above * (1.0 - underlap_band)
    return above, base_keep


def make_eye_layer(rgb: np.ndarray, original_alpha: np.ndarray, eye: dict) -> Image.Image:
    cx, cy = eye["cx"], eye["cy"]
    hw, hh = eye["patch_half_w"], eye["patch_half_h"]
    left, top = cx - hw, cy - hh
    width, height = hw * 2, hh * 2
    patch_rgb = rgb[top : top + height, left : left + width].copy()
    # Soft elliptical patch mask: a hard rectangle would show a seam around eyes.
    mask = ellipse_mask_shape((height, width), (hw, hh), (eye["mask_rx"], eye["mask_ry"]))
    mask = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), 3.0)
    patch_alpha = original_alpha[top : top + height, left : left + width].astype(np.float32)
    alpha = np.clip(mask * patch_alpha, 0, 1)
    rgba = np.dstack([patch_rgb, (alpha * 255 + 0.5).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA")


def preview_on_checker(image: Image.Image) -> Image.Image:
    w, h = image.size
    yy, xx = np.indices((h, w))
    cells = ((xx // 24 + yy // 24) % 2) == 0
    background = np.zeros((h, w, 3), np.uint8)
    background[cells] = (219, 213, 205)
    background[~cells] = (170, 164, 158)
    canvas = Image.fromarray(background).convert("RGBA")
    canvas.alpha_composite(image)
    return canvas.convert("RGB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)
    dog = Image.open(DOG).convert("RGBA")
    assert dog.size == (CANVAS_W, CANVAS_H), dog.size
    arr = np.asarray(dog)
    rgb = arr[:, :, :3].copy()
    original_alpha = arr[:, :, 3].astype(np.float32) / 255.0

    # Erase only the eyes in the head source; the eye patches re-draw them.
    hole_mask = build_eye_inpaint_mask(rgb)
    rgb_noeyes = cv2.inpaint(rgb, hole_mask, 5, cv2.INPAINT_TELEA)
    head_factor, base_factor = make_head_partition()

    base = np.dstack(
        [rgb, (np.clip(original_alpha * base_factor, 0, 1) * 255 + 0.5).astype(np.uint8)]
    )
    head = np.dstack(
        [
            rgb_noeyes,
            (np.clip(original_alpha * head_factor, 0, 1) * 255 + 0.5).astype(np.uint8),
        ]
    )
    base_img = Image.fromarray(base, "RGBA")
    head_img = Image.fromarray(head, "RGBA")
    base_img.save(OUT / "base.png")
    head_img.save(OUT / "head.png")

    eye_entries = []
    eye_images: list[Image.Image] = []
    for eye in EYES:
        patch = make_eye_layer(rgb, original_alpha, eye)
        name = f"eye-{eye['id']}.png"
        patch.save(OUT / name)
        eye_images.append(patch)
        eye_entries.append(
            {
                "image": name,
                "left": eye["cx"] - eye["patch_half_w"],
                "top": eye["cy"] - eye["patch_half_h"],
                "width": eye["patch_half_w"] * 2,
                "height": eye["patch_half_h"] * 2,
                "centerX": eye["cx"],
                "centerY": eye["cy"],
                "bottomY": eye["bottom_y"],
            }
        )

    manifest = {
        "version": 1,
        "canvas": [CANVAS_W, CANVAS_H],
        "base": "base.png",
        "head": {"image": "head.png", "pivotX": HEAD_PIVOT[0], "pivotY": HEAD_PIVOT[1]},
        "eyes": eye_entries,
    }
    (OUT / "puppet.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    # ---- Rest-pose reconstruction check + visual previews -----------------
    # Re-draw at rest (zero head motion, eyes open, zero gaze offset). If the
    # partition is correct, it should equal the input cutout almost exactly.
    rest = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    rest.alpha_composite(base_img)
    head_frame = head_img.copy()
    for entry, patch in zip(eye_entries, eye_images):
        layer = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
        layer.alpha_composite(patch, (entry["left"], entry["top"]))
        head_frame.alpha_composite(layer)
    rest.alpha_composite(head_frame)
    rest_arr = np.asarray(rest).astype(np.float32) / 255.0
    reference = arr.astype(np.float32) / 255.0
    # Compare premultiplied RGB to avoid counting invisible RGB differences.
    pm_rest = rest_arr[:, :, :3] * rest_arr[:, :, 3:4]
    pm_ref = reference[:, :, :3] * reference[:, :, 3:4]
    mae = float(np.abs(pm_rest - pm_ref).mean())
    alpha_mae = float(np.abs(rest_arr[:, :, 3] - reference[:, :, 3]).mean())
    print(f"rest-pose reconstruction MAE(premult RGB)={mae:.5f}, alpha_mae={alpha_mae:.5f}")
    rest.save(WORK / "puppet-rest.png")
    preview_on_checker(rest).save(WORK / "puppet-rest-checker.png")
    preview_on_checker(head_img).save(WORK / "puppet-head-checker.png")
    preview_on_checker(base_img).save(WORK / "puppet-base-checker.png")
    print(f"layers written to {OUT}")


if __name__ == "__main__":
    main()
