import type { GazeCalibration } from './pet-core/gaze';
import { HARU_GAZE } from './pet-core/gaze';

export type SkinKind = 'live2d' | 'photo-test' | 'photo-puppet' | 'sprite';

export interface SkinDefinition {
  id: string;
  name: string;
  description: string;
  status: 'installed' | 'not-installed';
  kind: SkinKind;
  tag: string;
  /** Live2D skins */
  modelDir?: string;
  modelJson?: string;
  gaze?: GazeCalibration;
  /** Static photo-test skins; image is a transparent 760x1080 canvas. */
  imagePath?: string;
  /** Layered 2.5D photo-puppet manifest. */
  puppetManifest?: string;
  /** Frame-animation skin manifest (authored sprite sheets). */
  spriteManifest?: string;
}

export const DEFAULT_SKIN_ID = 'xiaobai-bichon';

/**
 * Single runtime source of truth for available skins.
 *
 * The two photo-test entries use the user's JPG references directly as an
 * engineering stopgap; they do not do Live2D gaze/blink/breath. The rigged
 * Maltese entries stay disabled until layered artwork and `.moc3` rigs exist.
 */
export const SKINS: readonly SkinDefinition[] = [
  {
    id: 'xiaobai-bichon',
    name: '小白 · 比熊犬（开源动画）',
    description: 'Apache-2.0 开源动画：待机眨眼、自然步态散步、伸爪回应、悬空晃动、小跳与探头张望。',
    status: 'installed',
    kind: 'sprite',
    tag: '开源逐帧动画',
    spriteManifest: '/models/xiaobai-bichon/manifest.json'
  },
  {
    id: 'photo-primary',
    name: '穿衣站立小狗',
    description: '2.5D 照片木偶 · 保留眨眼、眼神跟随、呼吸与基础点击反应；不是 Live2D 导出模型。',
    status: 'installed',
    kind: 'photo-puppet',
    tag: '2.5D 可动',
    imagePath: '/models/photo-primary/dog.png',
    puppetManifest: '/models/photo-primary/puppet/puppet.json'
  },
  {
    id: 'photo-cozy',
    name: '趴卧小狗',
    description: '备用皮肤 · 用第二张正面照直接抠图，可切换对比；不是 Live2D。',
    status: 'installed',
    kind: 'photo-test',
    tag: '照片测试',
    imagePath: '/models/photo-cozy/dog.png'
  },
  {
    id: 'haru-sample',
    name: 'Haru（官方示例）',
    description: '用于验证呼吸、眨眼、视线跟随、物理和表情的 Live2D 样例。',
    status: 'installed',
    kind: 'live2d',
    tag: '官方示例',
    modelDir: '/models/Haru/',
    modelJson: 'Haru.model3.json',
    gaze: HARU_GAZE
  },
  {
    id: 'maltese-primary',
    name: '穿衣小狗的正式绑定',
    description: '正式主形态 · 等待分层 PSD、Cubism 绑定与 .moc3；当前先使用上方照片测试版。',
    status: 'not-installed',
    kind: 'live2d',
    tag: '模型未安装'
  },
  {
    id: 'maltese-cozy',
    name: '趴卧小狗的正式绑定',
    description: '独立备用皮肤 · 等待分层 PSD、Cubism 绑定与 .moc3；当前先使用上方照片测试版。',
    status: 'not-installed',
    kind: 'live2d',
    tag: '模型未安装'
  }
];

export function getInstalledSkin(id: string | undefined): SkinDefinition {
  return (
    SKINS.find(skin => skin.id === id && skin.status === 'installed') ??
    SKINS.find(skin => skin.id === DEFAULT_SKIN_ID)!
  );
}
