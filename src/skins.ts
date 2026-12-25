import type { GazeCalibration } from './pet-core/gaze';

export type SkinKind = 'live2d' | 'photo-test' | 'photo-puppet' | 'sprite';

export interface SkinDefinition {
  id: string;
  name: string;
  description: string;
  status: 'installed' | 'not-installed';
  kind: SkinKind;
  tag: string;
  /** Legacy Live2D/photo fields are kept on the interface for old manifests. */
  modelDir?: string;
  modelJson?: string;
  gaze?: GazeCalibration;
  imagePath?: string;
  puppetManifest?: string;
  /** Frame-animation skin manifest (authored sprite sheets). */
  spriteManifest?: string;
  /** Loaded from the user's imports folder; no static URL. */
  imported?: boolean;
}

export const DEFAULT_SKIN_ID = 'xiaobai-bichon';

/**
 * Built-in cast: every entry is an installed, frame-animated dog with its own
 * authored states. No photo-derived or Live2D placeholders are shipped here.
 */
export const SKINS: readonly SkinDefinition[] = [
  {
    id: 'xiaobai-bichon',
    name: '小白 · 比熊犬',
    description: 'Apache-2.0 开源动画 · 待机眨眼摇尾、自然步态、伸爪回应、悬空晃动、小跳与探头张望。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Apache-2.0 开源',
    spriteManifest: '/models/xiaobai-bichon/manifest.json'
  },
  {
    id: 'dandelion-samoyed',
    name: '蒲公英 · 萨摩耶',
    description: '奶油白长毛萨摩耶 · 坐姿待机、轻快小跑、抬爪挥手、开心小跳与安静等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/dandelion-samoyed/manifest.json'
  },
  {
    id: 'cheeto-terrier',
    name: '奇多 · 约克夏',
    description: '写实风约克夏朋友 · 甩尾待机、自然小跑、抬爪挥手、跃起和等待；毛色棕黑。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/cheeto-terrier/manifest.json'
  },
  {
    id: 'rocky-corgi',
    name: '洛奇 · 柯基',
    description: '大耳朵卡迪根柯基 · 黑棕白配色、蓝色眼睛；会坐好、跑动、抬爪和小跳，带手绘描边。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/rocky-corgi/manifest.json'
  },
  {
    id: 'yuanyuan-teddy',
    name: '元元 · 泰迪',
    description: '奶油白卷毛小泰迪，粉色项圈；会坐好、举起前爪小跑、挥爪、跳起和安静等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/yuanyuan-teddy/manifest.json'
  },
  {
    id: 'pangqiu-cream',
    name: '胖球 · 奶油小狗',
    description: '奶油色毛茸茸的中国土松小狗 · 坐着、小跑、抬爪、跳跃和安静等待；软萌插画风。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/pangqiu-cream/manifest.json'
  },
  {
    id: 'dasheng-siamese',
    name: '大圣 · 暹罗小猫',
    description: '奶油白、深色重点色的小暹罗猫，蓝眼睛、金铃铛；会坐好、小跑、抬爪、跳跃和等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/dasheng-siamese/manifest.json'
  },
  {
    id: 'tisha-longhair',
    name: 'Tisha · 长毛猫',
    description: '灰白相间的蓬松长毛猫，琥珀色眼睛；温柔插画风，坐姿、小跑、抬爪、跳跃都齐全。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/tisha-longhair/manifest.json'
  },
  {
    id: 'milkball-british',
    name: '奶球 · 英短小猫',
    description: '圆脸浅灰白小猫、绿眼睛、慵懒软萌；会坐好、迈步、抬爪、小跳和安静等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/milkball-british/manifest.json'
  },
  {
    id: 'pangfu-tabby',
    name: '胖福 · 狸花猫',
    description: '灰棕狸花加白胸爪的手绘小猫，绿眼睛、环纹尾巴；坐姿、小跑、抬爪、跳跃、等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'Petdex 社区动画',
    spriteManifest: '/models/pangfu-tabby/manifest.json'
  }
];

export function getInstalledSkin(
  id: string | undefined,
  importedSkins: readonly SkinDefinition[] = []
): SkinDefinition {
  const all = [...SKINS, ...importedSkins];
  return (
    all.find(skin => skin.id === id && skin.status === 'installed') ??
    SKINS.find(skin => skin.id === DEFAULT_SKIN_ID)!
  );
}
