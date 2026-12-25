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
    id: 'tuantuan-kitten',
    name: '团团 · 橘白小猫',
    description: '橘白短毛小猫，奶呼呼的圆脸；会坐好、小跑、抬爪、小跳和安静等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'MIT 开源',
    spriteManifest: '/models/tuantuan-kitten/manifest.json'
  },
  {
    id: 'tianhuahua-calico',
    name: '天花花 · 三花小猫',
    description: '圆滚滚的三花小猫，困困的眼神；像素风，会小跑、抬爪、跳起和安静等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'MIT 开源',
    spriteManifest: '/models/tianhuahua-calico/manifest.json'
  },
  {
    id: 'diandian-tabby',
    name: '点点 · 虎斑小猫',
    description: '棕灰虎斑加白的小猫，安静温和、眯眼休息的样子；会小跑、抬爪、小跳和等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'MIT 开源',
    spriteManifest: '/models/diandian-tabby/manifest.json'
  },
  {
    id: 'mimi-silver-tabby',
    name: 'Mimi · 银虎斑',
    description: '银虎斑美国短毛小猫，亮绿色眼睛；会坐好、小跑、抬爪、跳起和等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'MIT 开源',
    spriteManifest: '/models/mimi-silver-tabby/manifest.json'
  },
  {
    id: 'maodie-orange',
    name: '耄耋 · 橘白猫',
    description: '圆头飞机耳、粉鼻眯眼的橘白猫，凶萌又倔强；会小跑、抬爪、跳起和等待。',
    status: 'installed',
    kind: 'sprite',
    tag: 'CC BY 4.0 开源',
    spriteManifest: '/models/maodie-orange/manifest.json'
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
