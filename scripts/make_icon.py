"""Generate placeholder app/tray icons for the technical prototype.

This is intentionally a simple geometric paw, not final character artwork.
Run with Pillow installed: python scripts/make_icon.py
"""

from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src-tauri" / "icons"
S = 1024


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Warm rounded tile, white paw, plaid-blue accent.
    draw.rounded_rectangle((40, 40, S - 40, S - 40), radius=220, fill=(116, 78, 56, 255))
    draw.rounded_rectangle((64, 64, S - 64, S - 64), radius=200, outline=(246, 228, 198, 255), width=22)
    white = (255, 250, 239, 255)
    blue = (157, 200, 225, 255)
    draw.ellipse((308, 500, 716, 850), fill=white)
    draw.ellipse((238, 290, 420, 520), fill=white)
    draw.ellipse((408, 190, 616, 430), fill=white)
    draw.ellipse((604, 290, 786, 520), fill=white)
    draw.ellipse((476, 604, 710, 756), fill=blue)
    draw.rounded_rectangle((534, 652, 610, 708), radius=18, fill=(116, 78, 56, 255))
    draw.rounded_rectangle((498, 606, 570, 660), radius=18, fill=(116, 78, 56, 255))
    draw.rounded_rectangle((574, 606, 646, 660), radius=18, fill=(116, 78, 56, 255))
    img.resize((512, 512), Image.Resampling.LANCZOS).save(OUT / "icon.png")
    for name, size in (("32x32.png", 32), ("128x128.png", 128), ("128x128@2x.png", 256)):
        img.resize((size, size), Image.Resampling.LANCZOS).save(OUT / name)
    img.resize((256, 256), Image.Resampling.LANCZOS).save(
        OUT / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    )
    print(f"wrote icons to {OUT}")


if __name__ == "__main__":
    main()

