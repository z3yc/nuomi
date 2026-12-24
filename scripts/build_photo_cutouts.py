"""Build the static photo-test skins from the user's two turnaround JPGs.

The primary dog (white coat on a cream studio background) uses U2Net's soft
alpha, which keeps the full ear, crown and paw fluff. The cozy puppy (white coat
on dark gray sofa fabric) combines a luminance core with the U2Net boundary and
a luminance-aware fringe: this keeps the bright flyaway hairs while rejecting
the gray fabric halo that a plain neural or threshold mask leaves behind.

These are NOT Live2D models. They are alpha cutouts placed on a portrait canvas
matching the pet window so the user's own dog can be tested on the desktop.

Requires (asset prep only): Pillow, numpy, opencv-python-headless, rembg,
onnxruntime. The U2Net weights download once on first use.
Run: python scripts/build_photo_cutouts.py
"""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "references" / "source"
WORK = ROOT / "references" / "work"
OUT = ROOT / "public" / "models"
CANVAS = (760, 1080)  # 2x the 380x540 logical pet window

# Crops around the front-facing dog in each three-view sheet.
PRIMARY_CROP = (0, 110, 570, 1190)
COZY_CROP = (0, 240, 540, 980)


def largest_component(mask: np.ndarray) -> np.ndarray:
    _, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    index = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    return np.where(labels == index, 255, 0).astype(np.uint8)


def fill_enclosed_holes(mask: np.ndarray) -> np.ndarray:
    """Fill interior dark features but leave gaps open to the image border."""
    height, width = mask.shape
    background = (mask == 0).astype(np.uint8)
    padded = cv2.copyMakeBorder(background, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    flood_mask = np.zeros((padded.shape[0] + 2, padded.shape[1] + 2), np.uint8)
    cv2.floodFill(padded, flood_mask, (0, 0), 2)
    outside = padded[1:-1, 1:-1] == 2
    result = mask.copy()
    result[(mask == 0) & (~outside)] = 255
    return result


def luminance_coarse_mask(rgb: np.ndarray, threshold: int = 128) -> np.ndarray:
    """Clean binary silhouette of the bright coat against the dark sofa."""
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    mask = (gray > threshold).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    return fill_enclosed_holes(largest_component(mask))


def nearest_core_decontaminate(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """Replace semi-transparent fringe RGB with the nearest solid fur color.

    This removes the original cream/gray background color that would otherwise
    show as a halo when the pet sits on a dark desktop wallpaper.
    """
    core = cv2.erode((alpha > 0.94).astype(np.uint8), np.ones((3, 3), np.uint8))
    _, labels = cv2.distanceTransformWithLabels(
        (core == 0).astype(np.uint8),
        cv2.DIST_L2,
        5,
        labelType=cv2.DIST_LABEL_PIXEL,
    )
    coords: dict[int, tuple[int, int]] = {}
    ys, xs = np.nonzero(core)
    for yy, xx in zip(ys.tolist(), xs.tolist()):
        label = int(labels[yy, xx])
        if label not in coords:
            coords[label] = (yy, xx)
    clean = rgb.copy()
    edge_y, edge_x = np.nonzero((core == 0) & (alpha > 0))
    for yy, xx in zip(edge_y.tolist(), edge_x.tolist()):
        nearest = coords.get(int(labels[yy, xx]))
        if nearest:
            clean[yy, xx] = rgb[nearest[0], nearest[1]]
    return clean


def smoothstep(value: np.ndarray, low: float, high: float) -> np.ndarray:
    t = np.clip((value - low) / (high - low), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def primary_matte(rgb: np.ndarray, session) -> Image.Image:
    """White dog on cream backdrop: U2Net soft alpha + colour decontamination."""
    alpha_image = remove(Image.fromarray(rgb), session=session, alpha_matting=False)
    alpha = np.asarray(alpha_image.getchannel("A"), dtype=np.float32) / 255.0
    # Exclude any pixels from the side-view dog that enters at the right edge.
    alpha[420:, 535:] = 0.0
    alpha[alpha < 0.02] = 0.0
    clean = nearest_core_decontaminate(rgb, alpha)
    return Image.fromarray(
        np.dstack([clean, (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)]), "RGBA"
    )


def cozy_matte(rgb: np.ndarray, session) -> Image.Image:
    """White puppy on gray sofa: clean core + luminance-aware U2Net fur fringe."""
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    coarse = luminance_coarse_mask(rgb, 128)
    core_alpha = cv2.GaussianBlur(
        coarse.astype(np.float32) / 255.0, (0, 0), 1.25
    )
    neural = remove(Image.fromarray(rgb), session=session, alpha_matting=False)
    neural_alpha = np.asarray(neural.getchannel("A"), dtype=np.float32) / 255.0
    # Bright hairs near the silhouette become partial alpha; dark sofa pixels in
    # the same zone get zero weight, so no rectangular gray halo survives.
    fringe_weight = smoothstep(gray, 120.0, 190.0)
    near = (
        cv2.dilate(coarse, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (29, 29))).astype(
            np.float32
        )
        / 255.0
    )
    alpha = np.maximum(core_alpha, neural_alpha * fringe_weight * near)
    alpha[alpha < 0.02] = 0.0
    clean = nearest_core_decontaminate(rgb, alpha)
    return Image.fromarray(
        np.dstack([clean, (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)]), "RGBA"
    )


def checker_preview(image: Image.Image, background: tuple[int, int, int]) -> Image.Image:
    if background == "checker":
        w, h = image.size
        yy, xx = np.indices((h, w))
        cells = ((xx // 24 + yy // 24) % 2) == 0
        canvas = np.zeros((h, w, 3), np.uint8)
        canvas[cells] = (219, 213, 205)
        canvas[~cells] = (170, 164, 158)
        backdrop = Image.fromarray(canvas).convert("RGBA")
    else:
        backdrop = Image.new("RGBA", image.size, background + (255,))
    backdrop.alpha_composite(image)
    return backdrop.convert("RGB")


def place_on_window_canvas(cutout: Image.Image, skin: str) -> Image.Image:
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    if skin == "primary":
        target_h = 1032
        target_w = round(cutout.width * target_h / cutout.height)
        dog = cutout.resize((target_w, target_h), Image.Resampling.LANCZOS)
        canvas.alpha_composite(dog, ((CANVAS[0] - target_w) // 2, 26))
    else:
        target_w = 700
        target_h = round(cutout.height * target_w / cutout.width)
        dog = cutout.resize((target_w, target_h), Image.Resampling.LANCZOS)
        canvas.alpha_composite(dog, ((CANVAS[0] - target_w) // 2, CANVAS[1] - target_h - 26))
    return canvas


def main() -> None:
    WORK.mkdir(parents=True, exist_ok=True)
    session = new_session("u2net")
    for skin, crop, matte in (
        ("primary", PRIMARY_CROP, primary_matte),
        ("cozy", COZY_CROP, cozy_matte),
    ):
        rgb = np.asarray(
            Image.open(SOURCE / f"maltese-{skin}.jpg").convert("RGB").crop(crop)
        )
        cutout = matte(rgb, session)
        cutout.save(WORK / f"photo-{skin}-cutout.png")
        checker_preview(cutout, "checker").save(WORK / f"photo-{skin}-checker.png")
        checker_preview(cutout, (38, 34, 32)).save(WORK / f"photo-{skin}-dark.png")
        composed = place_on_window_canvas(cutout, skin)
        folder = OUT / f"photo-{skin}"
        folder.mkdir(parents=True, exist_ok=True)
        composed.save(folder / "dog.png")
        print(
            f"photo-{skin}: crop={cutout.size} canvas={composed.size} "
            f"bbox={composed.getchannel('A').getbbox()}"
        )


if __name__ == "__main__":
    main()
