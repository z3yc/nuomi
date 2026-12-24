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

  it('keeps the primary photo dog as a non-default 2.5D puppet', () => {
    expect(getInstalledSkin('photo-primary')).toMatchObject({
      id: 'photo-primary',
      kind: 'photo-puppet',
      status: 'installed',
      imagePath: '/models/photo-primary/dog.png',
      puppetManifest: '/models/photo-primary/puppet/puppet.json'
    });
  });

  it('installs the second dog photo as an independent backup test skin', () => {
    expect(getInstalledSkin('photo-cozy')).toMatchObject({
      id: 'photo-cozy',
      kind: 'photo-test',
      status: 'installed',
      imagePath: '/models/photo-cozy/dog.png'
    });
  });

  it('keeps Haru available for Live2D feature comparison', () => {
    expect(getInstalledSkin('haru-sample')).toMatchObject({
      id: 'haru-sample',
      kind: 'live2d',
      status: 'installed'
    });
  });

  it('falls back to the default animated skin for the still-uninstalled rigged skins', () => {
    expect(getInstalledSkin('maltese-primary').id).toBe('xiaobai-bichon');
    expect(getInstalledSkin('maltese-cozy').id).toBe('xiaobai-bichon');
    expect(SKINS.filter(skin => skin.status === 'not-installed').map(skin => skin.id)).toEqual([
      'maltese-primary',
      'maltese-cozy'
    ]);
  });
});
