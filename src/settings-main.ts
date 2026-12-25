import { invoke } from '@tauri-apps/api/core';

import { normalizeHydration } from './pet-core/hydration';
import type { HydrationSettings, PetSettings } from './pet-settings';
import { DEFAULT_SKIN_ID, SKINS, type SkinDefinition } from './skins';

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
const importButton = byId<HTMLButtonElement>('import-button');
const importFile = byId<HTMLInputElement>('import-file');
const importStatus = byId<HTMLSpanElement>('import-status');
const uninstallButton = byId<HTMLButtonElement>('uninstall-button');
const uninstallStatus = byId<HTMLSpanElement>('uninstall-status');
const hydrationEnabled = byId<HTMLInputElement>('hydration-enabled');
const hydrationDailyMl = byId<HTMLInputElement>('hydration-daily-ml');
const hydrationInterval = byId<HTMLInputElement>('hydration-interval');
const hydrationStart = byId<HTMLInputElement>('hydration-start');
const hydrationEnd = byId<HTMLInputElement>('hydration-end');

let current: PetSettings | null = null;
let importedSkins: SkinDefinition[] = [];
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

const allSkins = (): SkinDefinition[] => [...SKINS, ...importedSkins];

function setImportStatus(text: string, isError = false): void {
  importStatus.textContent = text;
  importStatus.classList.toggle('error', isError);
}

async function refreshImported(): Promise<void> {
  const list = await invoke<{ id: string; name: string; description: string }[]>(
    'list_imported_skins'
  );
  importedSkins = list.map(info => ({
    ...info,
    status: 'installed',
    kind: 'sprite',
    tag: '已导入',
    imported: true
  }));
}

async function removeImportedSkin(id: string): Promise<void> {
  const skin = importedSkins.find(item => item.id === id);
  if (!skin) return;
  if (!window.confirm(`删除导入的小狗“${skin.name}”？此操作只删除导入文件。`)) return;
  try {
    await invoke('remove_imported_skin', { id });
    await refreshImported();
    const latest = await invoke<PetSettings>('get_settings');
    if (latest.skinId === id) {
      await invoke<PetSettings>('save_settings', {
        settings: { ...latest, skinId: DEFAULT_SKIN_ID }
      });
    }
    fillForm(await invoke<PetSettings>('get_settings'));
    setImportStatus(`已删除“${skin.name}”。`);
  } catch (error) {
    setImportStatus(error instanceof Error ? error.message : String(error), true);
  }
}

function writeHydration(hydration: HydrationSettings): void {
  hydrationEnabled.checked = hydration.enabled;
  hydrationDailyMl.value = String(hydration.dailyMl);
  hydrationInterval.value = String(hydration.intervalMinutes);
  hydrationStart.value = hydration.start;
  hydrationEnd.value = hydration.end;
}

function readHydration(): HydrationSettings {
  const optionalNumber = (value: string): number | undefined => {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : Number(trimmed);
  };
  return normalizeHydration({
    enabled: hydrationEnabled.checked,
    dailyMl: optionalNumber(hydrationDailyMl.value),
    intervalMinutes: optionalNumber(hydrationInterval.value),
    start: hydrationStart.value,
    end: hydrationEnd.value
  });
}

function renderSkins(skinId: string): void {
  skinsHost.replaceChildren();
  selectedSkin = allSkins().some(skin => skin.id === skinId && skin.status === 'installed')
    ? skinId
    : DEFAULT_SKIN_ID;
  for (const skin of allSkins()) {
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
    if (skin.imported) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'skin-remove';
      remove.textContent = '删除';
      remove.setAttribute('aria-label', `删除导入的小狗 ${skin.name}`);
      remove.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        void removeImportedSkin(skin.id);
      });
      label.appendChild(remove);
    }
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
  writeHydration(normalizeHydration(settings.hydration));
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
    skinId: selectedSkin,
    hydration: readHydration()
  };
}

function signature(settings: PetSettings | null): string {
  if (!settings) return '';
  return JSON.stringify([
    settings.scale,
    settings.alwaysOnTop,
    settings.autoStart,
    settings.debug,
    settings.skinId,
    settings.hydration.enabled,
    settings.hydration.dailyMl,
    settings.hydration.intervalMinutes,
    settings.hydration.start,
    settings.hydration.end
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

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return window.btoa(binary);
}

const IMPORT_ACCEPTED_HINT =
  '只支持 .zip 动画包：Petdex / Codex 宠物包（pet.json + spritesheet.webp/.png），或糯米动画包（manifest.json + WebP/PNG 图集并有 roles）。\n不支持 Live2D .moc3/.model3.json、PSD、视频、GIF 或单张图片。';

importButton.addEventListener('click', () => {
  importFile.click();
});

importFile.addEventListener('change', async () => {
  const file = importFile.files?.[0];
  importFile.value = '';
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.zip')) {
    setImportStatus(`“${file.name}”不是 .zip 文件。\n${IMPORT_ACCEPTED_HINT}`, true);
    return;
  }
  if (file.size > 40 * 1024 * 1024) {
    setImportStatus('这个 zip 超过 40MB 上限，请换一个更小的动画包。', true);
    return;
  }
  importButton.disabled = true;
  setImportStatus(`正在读取并校验 ${file.name}…`);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      throw new Error(`不是有效的 zip 文件。\n${IMPORT_ACCEPTED_HINT}`);
    }
    const info = await invoke<{ id: string; name: string; description: string }>(
      'import_skin_package',
      { fileName: file.name, dataBase64: bytesToBase64(bytes) }
    );
    await refreshImported();
    const latest = await invoke<PetSettings>('get_settings');
    const saved = await invoke<PetSettings>('save_settings', {
      settings: { ...latest, skinId: info.id }
    });
    current = saved;
    fillForm(await invoke<PetSettings>('get_settings'));
    setImportStatus(`已导入“${info.name}”，并切换为当前小狗。`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setImportStatus(`导入失败：${message}`, true);
  } finally {
    importButton.disabled = false;
  }
});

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

for (const input of [
  hydrationEnabled,
  hydrationDailyMl,
  hydrationInterval,
  hydrationStart,
  hydrationEnd
]) {
  input.addEventListener('change', () => {
    writeHydration(readHydration());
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

uninstallButton.addEventListener('click', async () => {
  const confirmed = window.confirm(
    '卸载糯米桌宠？\n\n' +
      '这会打开 Windows 卸载程序并关闭当前桌宠。\n' +
      '卸载程序里可以选择是否同时删除设置、导入的宠物等用户数据。'
  );
  if (!confirmed) return;
  uninstallButton.disabled = true;
  uninstallStatus.classList.remove('error');
  uninstallStatus.textContent = '正在打开卸载程序，请在弹出窗口确认…';
  try {
    await invoke('launch_uninstaller');
  } catch (error) {
    uninstallButton.disabled = false;
    uninstallStatus.classList.add('error');
    uninstallStatus.textContent = error instanceof Error ? error.message : String(error);
  }
});

(async () => {
  try {
    await refreshImported();
    fillForm(await invoke<PetSettings>('get_settings'));
    setStatus(IDLE_STATUS);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  }
})();
