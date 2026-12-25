# Third-party notices

This prototype vendors or embeds the following official Live2D components for development:

| Component | Source | Commit / version | License file |
|---|---|---|---|
| Cubism SDK for Web (framework, shaders, Core) | <https://www.live2d.com/en/sdk/download/web/> | Official `CubismSdkForWeb-5-r.5.zip` downloaded 2026-12-24 | `src/vendor/cubism-framework/LICENSE.md`, `licenses/CubismCore-LICENSE.md`, `licenses/CubismSdkForWeb-5-r.5-LICENSE.md` |
| Cubism SDK for Web sample structure (Haru loader adapted) | <https://github.com/Live2D/CubismWebSamples> | `b7d5a30d92e545d06fa85fc3732fd7b3ac06be84` | `licenses/CubismWebSamples-LICENSE.md` |
| XiaoBai / 小白 Bichon desktop-pet animations | <https://github.com/bhunter0921/XiaoBai-Public> | commit `491ee5a9e6aa79193f76701a0f8ea7ebd8ac3d0f` (v0.2.0 RC1) | `licenses/XiaoBai-Apache-2.0.txt`, `licenses/XiaoBai-NOTICE.txt` |
| Petdex community dogs | <https://petdex.dev> — pages [dandelion](https://petdex.dev/pets/dandelion), [rocky](https://petdex.dev/pets/rocky-4), [yuanyuan-work](https://petdex.dev/pets/yuanyuan-work), [pangqiu](https://petdex.dev/pets/pangqiu) | retrieved 2026-12-25 | `licenses/Petdex-dogs-NOTICE.txt` and per-skin `NOTICE.txt` |
| Tuantuan (团团) — MIT | <https://github.com/JbBom/tuantuan-codex-pet> | retrieved 2026-12-25 | `licenses/Tuantuan-MIT.txt`, `public/models/tuantuan-kitten/LICENSE.txt` |
| Tian Hua Hua (天花花) — MIT | <https://github.com/D1a0y1bb/Tian-Hua-Hua-Codex-Pet> | retrieved 2026-12-25 | `licenses/TianHuaHua-MIT.txt`, `public/models/tianhuahua-calico/LICENSE.txt` |
| Diandian (点点) — MIT | <https://github.com/LLLucasXU/diandian-codex-pet> | retrieved 2026-12-25 | `licenses/Diandian-MIT.txt`, `public/models/diandian-tabby/LICENSE.txt` |
| Mimi — MIT | <https://github.com/Spacebody/mimi-codex-pet> | retrieved 2026-12-25 | `licenses/Mimi-MIT.txt`, `public/models/mimi-silver-tabby/LICENSE.txt` |
| Maodie (耄耋) — artwork CC BY 4.0; upstream code MIT | <https://github.com/Octane0411/maodie-codex-pet> | retrieved 2026-12-25 | `licenses/Maodie-CC-BY-4.0.txt`, `licenses/Maodie-code-MIT.txt`, `public/models/maodie-orange/` |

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

## Removed legacy content

In v0.1.7 the Haru sample model, the photo-derived skins (standing/cozy dogs),
the Live2D Wanko evaluation assets and the two not-installed placeholders were
removed from the built-in cast; their files are not included in current builds.
The legacy Live2D SDK framework code remains vendored for history only and no
skin currently invokes it. The old sample data notice no longer applies to the
shipped v0.1.7 assets.

## Petdex community dogs

Dandelion (Samoyed by **Jason D.**), Rocky (Cardigan Welsh Corgi by **Ken H.**),
元元 (Teddy by **yubin g.**) and
胖球 (cream dog by **mingke z.**) were selected from
<https://petdex.dev> using its `commercial=1` filter, which only includes pets
whose submitters declared a commercial-use-compatible license (CC0, CC-BY or
CC-BY-SA). The public Petdex manifest does not reveal the exact license choice;
confirm with the source page or creator before redistributing outside personal
use. Nuomi Pet only trimmed the pack to the nine authored action rows (0–8),
repacked them as lossless WebP, and mapped the existing states to interactions
(including extra one-shot actions failed/running/review); the artwork was not
redrawn. Cheeto (Yorkshire Terrier by lydia-kim) was removed in v0.1.15.
See `licenses/Petdex-dogs-NOTICE.txt` and each skin's `NOTICE.txt` for credits.

## Explicitly licensed cats (v0.1.14, expanded v0.1.15)

The previous four Petdex cats (大圣, Tisha, 奶球, 胖福) were only
commercial-use declarations from a marketplace, not explicit open-source
licenses, and were removed from the built-in cast in v0.1.14. They were
replaced with five cats whose authors' own repositories carry explicit license
files. v0.1.15 adds Diandian, Mimi and Maodie; Cheeto the Yorkshire terrier was
removed at the same time.

- **团团 (Tuantuan)** — © 2026 JbBom, <https://github.com/JbBom/tuantuan-codex-pet>.
  Rows 0–8 repacked as lossless WebP, original frame pixels preserved.
- **天花花 (Tian Hua Hua)** — © 2026 D1a0y1bb, <https://github.com/D1a0y1bb/Tian-Hua-Hua-Codex-Pet>.
  Rows 0–8 repacked as lossless WebP.
- **点点 (Diandian)** — © 2026 LLLucasXU, <https://github.com/LLLucasXU/diandian-codex-pet>, MIT.
- **Mimi** — © 2026 Jerry, <https://github.com/Spacebody/mimi-codex-pet>, MIT (uses the V2 atlas,
  rows 0–8; the 16-direction look rows are not used as actions).
- **耄耋 (Maodie)** — © 2026 Octane; artwork under **CC BY 4.0** (`LICENSE-ASSETS`), upstream
  code under MIT (`LICENSE`), <https://github.com/Octane0411/maodie-codex-pet>. Its upstream
  `NOTICE.md` (provenance and third-party-rights disclaimer) is copied to the model folder.
  This is an unofficial fan project inspired by a widely circulated cat meme; no source
  photograph is included; commercial reuse of likeness/name may need separate clearance.

Full license texts are reproduced in `licenses/`, and each model folder includes
`LICENSE.txt` / `NOTICE.txt` (Maodie also has `CODE-LICENSE.txt` and `UPSTREAM-NOTICE.md`).
See `licenses/MIT-cats-NOTICE.txt` and
`scripts/build_mit_cats.py`. No external code from these repositories is used
at runtime — only the licensed artwork and metadata.

## SDK publication license

Live2D grants development use under its SDK agreements. Publishing content may require a publication license depending on the publisher; individuals and small-scale enterprises are generally exempt, with exceptions such as Expandable Applications. Check <https://www.live2d.com/en/sdk/license/> before release.
