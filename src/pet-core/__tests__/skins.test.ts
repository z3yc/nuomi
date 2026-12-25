import { describe, expect, it } from 'vitest';
import { DEFAULT_SKIN_ID, getInstalledSkin, SKINS } from '../../skins';

describe('skin manifest', () => {
  it('uses the open-source XiaoBai animated Bichon as the default skin', () => {
    expect(DEFAULT_SKIN_ID).toBe('xiaobai-bichon');
    expect(getInstalledSkin(undefined)).toMatchObject({
      id: 'xiaobai-bichon',
      kind: 'sprite',
      status: 'installed',
      spriteManifest: '/models/xiaobai-bichon/manifest.json'
    });
  });

  it('ships every built-in dog as an installed frame-animation skin', () => {
    expect(SKINS.map(skin => skin.id)).toEqual([
      'xiaobai-bichon',
      'dandelion-samoyed',
      'rocky-corgi',
      'yuanyuan-teddy',
      'pangqiu-cream',
      'tuantuan-kitten',
      'tianhuahua-calico',
      'diandian-tabby',
      'mimi-silver-tabby',
      'maodie-orange'
    ]);
    for (const skin of SKINS) {
      expect(skin.status).toBe('installed');
      expect(skin.kind).toBe('sprite');
      expect(skin.spriteManifest).toMatch(/^\/models\/.+\.json$/);
      expect(skin.name.trim().length).toBeGreaterThan(0);
    }
  });

  it('has no photo, Live2D or not-installed placeholder cards left', () => {
    expect(SKINS.some(skin => skin.status === 'not-installed')).toBe(false);
    expect(SKINS.some(skin => skin.kind === 'live2d' || skin.kind.startsWith('photo-'))).toBe(false);
    expect(SKINS.some(skin => /穿衣|趴卧|Haru|绑定|照片/.test(skin.name))).toBe(false);
  });

  it('falls back to the default animated skin for an unknown id', () => {
    expect(getInstalledSkin('maltese-primary').id).toBe('xiaobai-bichon');
    expect(getInstalledSkin('haru-sample').id).toBe('xiaobai-bichon');
  });
});
