"""Build temporary static photo-test skins from the user's two turnaround JPGs.

These are NOT Live2D models. They cut out one dog from each reference sheet,
remove the studio/sofa background, and place the dog on a portrait transparent
canvas matching the pet window aspect. This lets the desktop overlay be tested
with the user's own character while layered Live2D production is pending.

Requires: Pillow, numpy, opencv-python-headless (asset-prep only).
Run: python scripts/build_photo_cutouts.py
"""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "references" / "source"
WORK = ROOT / "references" / "work"
OUT = ROOT / "public" / "models"
CANVAS = (760, 1080)  # 2x the 380x540 logical pet window


def fill_enclosed_holes(mask: np.ndarray) -> np.ndarray:
    """Fill dark features inside the dog without filling gaps open to the border."""
    height, width = mask.shape
    bg = (mask == 0).astype(np.uint8)
    padded = cv2.copyMakeBorder(bg, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    flood_mask = np.zeros((padded.shape[0] + 2, padded.shape[1] + 2), np.uint8)
    cv2.floodFill(padded, flood_mask, (0, 0), 2)
    outside = padded[1:-1, 1:-1] == 2
    holes = (mask == 0) & (~outside)
    result = mask.copy()
    result[holes] = 255
    return result


def largest_component(mask: np.ndarray) -> np.ndarray:
    _, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    index = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    return np.where(labels == index, 255, 0).astype(np.uint8)


def soften_and_decontaminate(
    bgr: np.ndarray, binary_mask: np.ndarray, sigma: float
) -> Image.Image:
    """Feather the silhouette and pull edge colors from the nearest solid pixel.

    Without color decontamination, the feather ring carries the beige/gray
    original background and looks like a halo on a dark desktop.
    """
    alpha = cv2.GaussianBlur(binary_mask, (0, 0), sigma)
    core = cv2.erode(binary_mask, np.ones((3, 3), np.uint8), iterations=1)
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

    clean = bgr.copy()
    edge_y, edge_x = np.nonzero((core == 0) & (alpha > 0))
    for yy, xx in zip(edge_y.tolist(), edge_x.tolist()):
        nearest = coords.get(int(labels[yy, xx]))
        if nearest:
            clean[yy, xx] = bgr[nearest[0], nearest[1]]
    rgba = np.dstack([clean, alpha])
    return Image.fromarray(cv2.cvtColor(rgba, cv2.COLOR_BGRA2RGBA))


def cut_primary() -> Image.Image:
    """Front-facing dog in the sweater from the first turnaround sheet."""
    bgr = cv2.imread(str(SOURCE / "maltese-primary.jpg"))[110:1190, 0:570].copy()
    h, w = bgr.shape[:2]
    mask = np.full((h, w), cv2.GC_BGD, np.uint8)
    mask[32:1050, 12:557] = cv2.GC_PR_FGD
    # The side-view dog from the same reference sheet enters at the far right.
    mask[420:, 535:] = cv2.GC_BGD
    # Foreground seeds well inside the head and torso.
    cv2.ellipse(mask, (282, 250), (115, 95), 0, 0, 360, cv2.GC_FGD, -1)
    cv2.ellipse(mask, (280, 710), (95, 110), 0, 0, 360, cv2.GC_FGD, -1)
    # The visible studio background between the front legs must stay background.
    cv2.ellipse(mask, (300, 935), (30, 70), 0, 0, 360, cv2.GC_BGD, -1)

    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, mask, None, bgd, fgd, 7, cv2.GC_INIT_WITH_MASK)
    fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(
        np.uint8
    )
    fg = fill_enclosed_holes(largest_component(fg))
    # Remove the baked contact shadow just below the toes.
    fg[1021:, :] = 0
    return soften_and_decontaminate(bgr, fg, 1.1)


def cut_cozy() -> Image.Image:
    """Front-facing lying puppy from the second turnaround sheet."""
    bgr = cv2.imread(str(SOURCE / "maltese-cozy.jpg"))[240:980, 0:540].copy()
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    # The white coat is much brighter than the dark gray sofa. The threshold is
    # deliberately low enough to keep shaded cream ear/neck fur.
    mask = (gray > 128).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    mask = largest_component(mask)
    mask = fill_enclosed_holes(mask)
    return soften_and_decontaminate(bgr, mask, 1.25)


def on_checker(image: Image.Image) -> Image.Image:
    w, h = image.size
    yy, xx = np.indices((h, w))
    checker = ((xx // 24 + yy // 24) % 2) == 0
    canvas = np.zeros((h, w, 3), np.uint8)
    canvas[checker] = (219, 213, 205)
    canvas[~checker] = (170, 164, 158)
    backdrop = Image.fromarray(canvas).convert("RGBA")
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
    for skin, cutout in (("primary", cut_primary()), ("cozy", cut_cozy())):
        folder = OUT / f"photo-{skin}"
        folder.mkdir(parents=True, exist_ok=True)
        cutout.save(WORK / f"photo-{skin}-cutout.png")
        on_checker(cutout).save(WORK / f"photo-{skin}-checker.png")
        composed = place_on_window_canvas(cutout, skin)
        composed.save(folder / "dog.png")
        bbox = composed.getchannel("A").getbbox()
        print(f"photo-{skin}: canvas={composed.size} bbox={bbox}")


if __name__ == "__main__":
    main()

