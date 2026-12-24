import { invoke } from '@tauri-apps/api/core';

import type { PetSettings } from './pet-settings';
import { DEFAULT_SKIN_ID, SKINS } from './skins';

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
const resetButton = byId<HTMLButtonElement>('reset-position');

let current: PetSettings | null = null;
let selectedSkin = DEFAULT_SKIN_ID;
let saveTimer: number | undefined;
let statusTimer: number | undefined;
let saveChain: Promise<void> = Promise.resolve();

const AUTO_SAVE_DELAY_MS = 110;
const IDLE_STATUS = '更改即时生效';

function setStatus(text: string, isError = false): void {
  window.clearTimeout(statusTimer);
  status.textContent = text;
  status.classList.toggle('error', isError);
}

function flashApplied(): void {
  setStatus('已生效');
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    if (!status.classList.contains('error')) setStatus(IDLE_STATUS);
  }, 1600);
}

function renderSkins(skinId: string): void {
  skinsHost.replaceChildren();
  selectedSkin = SKINS.some(skin => skin.id === skinId && skin.status === 'installed')
    ? skinId
    : DEFAULT_SKIN_ID;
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
      if (!radio.checked) return;
      selectedSkin = skin.id;
      // Skin changes take effect immediately; the pet window reloads itself.
      void persistNow();
    });

    const copy = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = skin.name;
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = skin.tag;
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

/** The editable settings as currently shown, with backend-only fields carried over. */
function collectForm(): PetSettings | null {
  if (!current) return null;
  return {
    ...current,
    scale: Number(scale.value) / 100,
    alwaysOnTop: alwaysOnTop.checked,
    autoStart: autoStart.checked,
    debug: debug.checked,
    skinId: selectedSkin
  };
}

function signature(settings: PetSettings | null): string {
  if (!settings) return '';
  return JSON.stringify([
    settings.scale,
    settings.alwaysOnTop,
    settings.autoStart,
    settings.debug,
    settings.skinId
  ]);
}

/**
 * Serializes writes so rapid slider movement cannot finish out of order.
 * Each queued step reads the newest form state, so multiple intermediate
 * positions coalesce into the latest value that has not been persisted yet.
 */
function persistNow(): Promise<void> {
  window.clearTimeout(saveTimer);
  saveTimer = undefined;
  saveChain = saveChain.then(async (): Promise<void> => {
    if (!current) return;
    const next = collectForm();
    if (!next || signature(next) === signature(current)) return;
    setStatus('应用中…');
    try {
      const saved = await invoke<PetSettings>('save_settings', { settings: next });
      current = saved;
      if (signature(collectForm()) === signature(saved)) flashApplied();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), true);
      try {
        // Show what the backend actually holds after a rejected write.
        fillForm(await invoke<PetSettings>('get_settings'));
      } catch {
        // Keep the original error visible if the backend is unavailable.
      }
    }
  });
  return saveChain;
}

function scheduleSave(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined;
    void persistNow();
  }, AUTO_SAVE_DELAY_MS);
}

scale.addEventListener('input', () => {
  scaleValue.textContent = `${scale.value}%`;
  setStatus('应用中…');
  scheduleSave();
});
scale.addEventListener('change', () => {
  void persistNow();
});

for (const toggle of [alwaysOnTop, autoStart, debug]) {
  toggle.addEventListener('change', () => {
    void persistNow();
  });
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void persistNow();
});

// If the window is closed/blurred while a debounce is pending, flush it now.
window.addEventListener('blur', () => {
  if (saveTimer !== undefined) void persistNow();
});
window.addEventListener('pagehide', () => {
  if (saveTimer !== undefined) void persistNow();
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
    setStatus(IDLE_STATUS);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  }
})();
