import type { GazeCalibration } from './pet-core/gaze';
import { HARU_GAZE } from './pet-core/gaze';

export interface SkinDefinition {
  id: string;
  name: string;
  description: string;
  status: 'installed' | 'not-installed';
  modelDir?: string;
  modelJson?: string;
  gaze?: GazeCalibration;
}

/**
 * The single runtime source of truth for available pets. The two Maltese skins
 * are deliberately disabled until layered artwork and Cubism rigs exist.
 */
export const SKINS: readonly SkinDefinition[] = [
  {
    id: 'haru-sample',
    name: 'Haru（官方示例）',
    description: '开发验证用占位角色，不是最终桌宠。',
    status: 'installed',
    modelDir: '/models/Haru/',
    modelJson: 'Haru.model3.json',
    gaze: HARU_GAZE
  },
  {
    id: 'maltese-primary',
    name: '穿衣站立的白色小狗',
    description: '正式主形态 · 以第一张三视图为设计参考。',
    status: 'not-installed'
  },
  {
    id: 'maltese-cozy',
    name: '趴卧的白色小狗',
    description: '备用皮肤 · 以第二张三视图为设计参考，独立模型。',
    status: 'not-installed'
  }
];

export function getInstalledSkin(id: string | undefined): SkinDefinition {
  return (
    SKINS.find(skin => skin.id === id && skin.status === 'installed') ??
    SKINS.find(skin => skin.status === 'installed')!
  );
}

