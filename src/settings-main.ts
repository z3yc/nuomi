import { invoke } from '@tauri-apps/api/core';

import type { PetSettings } from './pet-settings';
import { SKINS } from './skins';

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`缺少页面元素 #${id}`);
  return element as T;
};

const form = byId<HTMLFormElement>('settings-form');
const scale = byId<HTMLInputElement>('scale');
const scaleValue = byId<HTMLOutputElement>('scale-value');
const alwaysOnTop = byId<HTMLInputElement>('always-on-top');
const autoStart = byId<HTMLInputElement>('auto-start');
const debug = byId<HTMLInputElement>('debug');
const skinsHost = byId<HTMLDivElement>('skins');
const status = byId<HTMLSpanElement>('save-status');
const saveButton = byId<HTMLButtonElement>('save');
const resetButton = byId<HTMLButtonElement>('reset-position');

let current: PetSettings | null = null;
let selectedSkin = 'haru-sample';

function setStatus(text: string, isError = false): void {
  status.textContent = text;
  status.classList.toggle('error', isError);
}

function renderSkins(skinId: string): void {
  skinsHost.replaceChildren();
  selectedSkin = SKINS.some(skin => skin.id === skinId && skin.status === 'installed')
    ? skinId
    : 'haru-sample';
  for (const skin of SKINS) {
    const installed = skin.status === 'installed';
    const label = document.createElement('label');
    label.className = `skin${installed ? '' : ' disabled'}`;

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'skinId';
    radio.value = skin.id;
    radio.disabled = !installed;
    radio.checked = skin.id === selectedSkin;
    radio.addEventListener('change', () => {
      selectedSkin = skin.id;
    });

    const copy = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = skin.name;
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = installed ? '已安装' : '模型未安装';
    title.appendChild(tag);
    const description = document.createElement('small');
    description.textContent = skin.description;
    copy.append(title, description);
    label.append(radio, copy);
    skinsHost.appendChild(label);
  }
}

function fillForm(settings: PetSettings): void {
  current = settings;
  scale.value = String(Math.round(settings.scale * 100));
  scaleValue.textContent = `${scale.value}%`;
  alwaysOnTop.checked = settings.alwaysOnTop;
  autoStart.checked = settings.autoStart;
  debug.checked = settings.debug;
  renderSkins(settings.skinId);
}

scale.addEventListener('input', () => {
  scaleValue.textContent = `${scale.value}%`;
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!current) return;
  const next: PetSettings = {
    ...current,
    scale: Number(scale.value) / 100,
    alwaysOnTop: alwaysOnTop.checked,
    autoStart: autoStart.checked,
    debug: debug.checked,
    skinId: selectedSkin
  };
  saveButton.disabled = true;
  setStatus('保存中…');
  try {
    const saved = await invoke<PetSettings>('save_settings', { settings: next });
    fillForm(saved);
    setStatus('已保存');
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
    try {
      // Reflect what was actually persisted, not just the failed form intent.
      fillForm(await invoke<PetSettings>('get_settings'));
    } catch {
      // Keep the original error visible if the backend is unavailable.
    }
  } finally {
    saveButton.disabled = false;
  }
});

resetButton.addEventListener('click', async () => {
  try {
    await invoke('reset_position');
    setStatus('已回到默认位置');
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  }
});

(async () => {
  try {
    fillForm(await invoke<PetSettings>('get_settings'));
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  }
})();
