# Third-party notices

This prototype vendors or embeds the following official Live2D components for development:

| Component | Source | Commit / version | License file |
|---|---|---|---|
| Cubism SDK for Web (framework, shaders, Core) | <https://www.live2d.com/en/sdk/download/web/> | Official `CubismSdkForWeb-5-r.5.zip` downloaded 2026-12-24 | `src/vendor/cubism-framework/LICENSE.md`, `licenses/CubismCore-LICENSE.md`, `licenses/CubismSdkForWeb-5-r.5-LICENSE.md` |
| Cubism SDK for Web sample structure (Haru loader adapted) | <https://github.com/Live2D/CubismWebSamples> | `b7d5a30d92e545d06fa85fc3732fd7b3ac06be84` | `licenses/CubismWebSamples-LICENSE.md` |
| Haru sample model | CubismWebSamples `Samples/Resources/Haru` | commit above | Live2D sample data terms below |
| XiaoBai / 小白 Bichon desktop-pet animations | <https://github.com/bhunter0921/XiaoBai-Public> | commit `491ee5a9e6aa79193f76701a0f8ea7ebd8ac3d0f` (v0.2.0 RC1) | `licenses/XiaoBai-Apache-2.0.txt`, `licenses/XiaoBai-NOTICE.txt` |

Live2D and Cubism are trademarks of Live2D Inc. This project is not endorsed by or affiliated with Live2D Inc.

## XiaoBai (小白) animation artwork

Copyright 2026 bhunter0921 (original author). XiaoBai-Public is licensed under the
Apache License 2.0. Six APNG animations (`idle`, `roam`, `d02-click-left-v0.1`,
`d01-drag-v0.1`, `d06-double-jump-v0.1`, `c01-look-around-v0.1`) were converted by
`scripts/build_xiaobai_sprites.py` into lossless WebP sprite sheets with their
per-frame delays preserved. The upstream artwork itself was not redrawn; the
frames were repacked into grids for use inside Nuomi Pet's Canvas 2D renderer.
Upstream source and author: <https://github.com/bhunter0921/XiaoBai-Public>.
The full Apache-2.0 text and upstream NOTICE are reproduced under `licenses/`.
XiaoBai is frame-animated artwork, not a Live2D model, and this project is not
presented as an official XiaoBai product.

## Sample data notice

Haru is a Live2D original sample character. During development and verification the following notice is required by the [Terms of Use for Live2D Cubism Sample Data](https://www.live2d.com/en/learn/sample/model-terms/):

> This content uses sample data owned and copyrighted by Live2D Inc. The sample data are utilized in accordance with terms and conditions set by Live2D Inc. This content itself is created at the author’s sole discretion.

Haru is a placeholder for engineering verification only. Replace it with a properly licensed production model before distributing the product. Do not redistribute the sample data as a standalone asset pack.

## SDK publication license

Live2D grants development use under its SDK agreements. Publishing content may require a publication license depending on the publisher; individuals and small-scale enterprises are generally exempt, with exceptions such as Expandable Applications. Check <https://www.live2d.com/en/sdk/license/> before release.
