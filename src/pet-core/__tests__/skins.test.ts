import { describe, expect, it } from 'vitest';
import { DEFAULT_SKIN_ID, getInstalledSkin, SKINS } from '../../skins';

describe('skin manifest photo-test entries', () => {
  it('uses the primary dog as the default 2.5D photo-puppet skin', () => {
    expect(DEFAULT_SKIN_ID).toBe('photo-primary');
    expect(getInstalledSkin(undefined)).toMatchObject({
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

  it('falls back to the default photo skin for the still-uninstalled rigged skins', () => {
    expect(getInstalledSkin('maltese-primary').id).toBe('photo-primary');
    expect(getInstalledSkin('maltese-cozy').id).toBe('photo-primary');
    expect(SKINS.filter(skin => skin.status === 'not-installed').map(skin => skin.id)).toEqual([
      'maltese-primary',
      'maltese-cozy'
    ]);
  });
});
