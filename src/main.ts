import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import { PetStage } from './live2d/petstage';
import { PhotoStage } from './photo-stage';
import { PhotoPuppetStage } from './photo-puppet-stage';
import { SpritePetStage } from './sprite-pet-stage';
import { chooseBubble, type BubbleKind } from './pet-core/bubble';
import { computeGaze, type GazeTarget } from './pet-core/gaze';
import {
  HYDRATION_NEXT_AT_KEY,
  HYDRATION_VISIBLE_MS,
  hydrationReminderText,
  inHydrationWindow,
  nextReminderAfter,
  normalizeHydration
} from './pet-core/hydration';
import type { CursorEvent, HydrationSettings, PetSettings } from './pet-settings';
import type { PetFrame, PetRenderer } from './pet-renderer';
import { DEFAULT_SKIN_ID, getInstalledSkin, type SkinDefinition } from './skins';

const MASK_WIDTH = 64;
const MASK_HEIGHT = 96;
const MASK_INTERVAL_MS = 110;
const DRAG_THRESHOLD_PX = 6;

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`缺少页面元素 #${id}`);
  return element as T;
};

const stageHost = byId<HTMLDivElement>('stage');
const bubble = byId<HTMLDivElement>('bubble');
const debugHud = byId<HTMLDivElement>('debug-hud');
const loadingPill = byId<HTMLDivElement>('loading-pill');
const fatalPanel = byId<HTMLElement>('fatal');
const fatalMessage = byId<HTMLParagraphElement>('fatal-message');

let stage: PetRenderer | null = null;
let settings: PetSettings | null = null;
let bubbleTimer: number | undefined;
let hydrationReminderShowing = false;
let hydrationHideTimer: number | undefined;
let hydrationTimer: number | undefined;
let hydrationNextAt: number | null = null;
let hydrationSignature = '';
let hydrationHitRectSet = false;
let hudLastUpdate = 0;
let maskLastUpdate = 0;
let maskLastError = '';
let lastCursor: CursorEvent | null = null;
let lastGaze: GazeTarget = { x: 0, y: 0 };
let lastFrame: PetFrame = { fps: 0, deltaSeconds: 0 };
let maskSolidCells = 0;
let fatal = false;
let speechAnchor: { x: number; y: number } | null = null;
let importedSkins: SkinDefinition[] = [];

const maskCanvas = document.createElement('canvas');
maskCanvas.width = MASK_WIDTH;
maskCanvas.height = MASK_HEIGHT;
const maskContext = maskCanvas.getContext('2d', { willReadFrequently: true });

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

function clearHydrationReminderFlags(): void {
  hydrationReminderShowing = false;
  if (hydrationHideTimer !== undefined) {
    window.clearTimeout(hydrationHideTimer);
    hydrationHideTimer = undefined;
  }
}

function hydrationSignatureOf(hydration: HydrationSettings): string {
  return [
    hydration.enabled,
    hydration.dailyMl,
    hydration.intervalMinutes,
    hydration.start,
    hydration.end
  ].join('|');
}

function readStoredHydrationNextAt(): number | null {
  try {
    const raw = window.localStorage.getItem(HYDRATION_NEXT_AT_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function storeHydrationNextAt(value: number): void {
  hydrationNextAt = value;
  try {
    window.localStorage.setItem(HYDRATION_NEXT_AT_KEY, String(value));
  } catch {
    // The in-memory schedule still works if storage is unavailable.
  }
}

function clearHydrationNextAt(): void {
  hydrationNextAt = null;
  try {
    window.localStorage.removeItem(HYDRATION_NEXT_AT_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function clearHydrationTimer(): void {
  if (hydrationTimer !== undefined) {
    window.clearTimeout(hydrationTimer);
    hydrationTimer = undefined;
  }
}

function clearHydrationHitRect(): void {
  if (!hydrationHitRectSet) return;
  hydrationHitRectSet = false;
  void invoke('set_click_extra_rect', { rect: null }).catch(() => {});
}

function syncHydrationBubbleHitRect(): void {
  if (!hydrationReminderShowing || !bubble.classList.contains('visible')) {
    clearHydrationHitRect();
    return;
  }
  const bounds = bubble.getBoundingClientRect();
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (bounds.width <= 0 || bounds.height <= 0 || width <= 0 || height <= 0) return;
  hydrationHitRectSet = true;
  void invoke('set_click_extra_rect', {
    rect: [
      bounds.left / width,
      bounds.top / height,
      bounds.right / width,
      bounds.bottom / height
    ]
  }).catch(() => {});
}

function scheduleHydrationTimer(): void {
  clearHydrationTimer();
  if (!settings || hydrationReminderShowing || hydrationNextAt === null) return;
  if (!normalizeHydration(settings.hydration).enabled) return;
  const delay = Math.max(0, hydrationNextAt - Date.now());
  hydrationTimer = window.setTimeout(() => {
    hydrationTimer = undefined;
    hydrationTimerFired();
  }, delay);
}

function hydrationTimerFired(): void {
  if (!settings) return;
  const hydration = normalizeHydration(settings.hydration);
  if (!hydration.enabled) return;
  const now = Date.now();
  if (hydrationNextAt !== null && hydrationNextAt > now + 1000) {
    scheduleHydrationTimer();
    return;
  }
  if (!inHydrationWindow(now, hydration)) {
    storeHydrationNextAt(nextReminderAfter(now, hydration));
    scheduleHydrationTimer();
    return;
  }
  showHydrationReminder(now, hydration);
}

function showHydrationReminder(now: number, hydration: HydrationSettings): void {
  clearHydrationReminderFlags();
  hydrationReminderShowing = true;
  showBubble(hydrationReminderText(hydration.dailyMl), HYDRATION_VISIBLE_MS, true);
  syncHydrationBubbleHitRect();
  clearHydrationTimer();
  const autoHideAt = now + HYDRATION_VISIBLE_MS;
  storeHydrationNextAt(nextReminderAfter(autoHideAt, hydration));
  hydrationHideTimer = window.setTimeout(() => {
    hydrationHideTimer = undefined;
    hydrationReminderShowing = false;
    clearHydrationHitRect();
    scheduleHydrationTimer();
  }, HYDRATION_VISIBLE_MS);
}

function dismissHydrationReminder(now = Date.now()): void {
  if (!hydrationReminderShowing) return;
  clearHydrationReminderFlags();
  clearHydrationHitRect();
  window.clearTimeout(bubbleTimer);
  bubbleTimer = undefined;
  bubble.classList.remove('visible');
  if (!settings) return;
  const hydration = normalizeHydration(settings.hydration);
  if (hydration.enabled) {
    storeHydrationNextAt(nextReminderAfter(now, hydration));
    scheduleHydrationTimer();
  } else {
    clearHydrationTimer();
    clearHydrationNextAt();
  }
}

function rescheduleHydrationFromNow(now = Date.now()): void {
  if (!settings) return;
  const hydration = normalizeHydration(settings.hydration);
  clearHydrationTimer();
  if (!hydration.enabled) {
    clearHydrationNextAt();
    return;
  }
  storeHydrationNextAt(nextReminderAfter(now, hydration));
  scheduleHydrationTimer();
}

function applyHydrationSettings(next: PetSettings): void {
  const hydration = normalizeHydration(next.hydration);
  const signature = hydrationSignatureOf(hydration);
  if (signature === hydrationSignature) return;
  const isInitial = hydrationSignature === '';
  hydrationSignature = signature;
  const hadVisibleReminder = hydrationReminderShowing;
  clearHydrationReminderFlags();
  if (hadVisibleReminder) {
    window.clearTimeout(bubbleTimer);
    bubbleTimer = undefined;
    bubble.classList.remove('visible');
  }
  clearHydrationHitRect();
  clearHydrationTimer();
  if (!hydration.enabled) {
    clearHydrationNextAt();
    return;
  }
  const now = Date.now();
  if (isInitial) {
    const stored = readStoredHydrationNextAt();
    if (stored !== null && stored > now && inHydrationWindow(stored, hydration)) {
      hydrationNextAt = stored;
      scheduleHydrationTimer();
      return;
    }
  }
  storeHydrationNextAt(nextReminderAfter(now, hydration));
  scheduleHydrationTimer();
}

function showBubble(text: string, durationMs = 2000, keepHydration = false): void {
  if (hydrationReminderShowing && !keepHydration) {
    // A different bubble replaced the water reminder: treat it as dismissed.
    clearHydrationReminderFlags();
    clearHydrationHitRect();
    rescheduleHydrationFromNow();
  }
  window.clearTimeout(bubbleTimer);
  bubble.textContent = text;
  bubble.classList.add('visible');
  positionBubble();
  bubbleTimer = window.setTimeout(() => {
    bubble.classList.remove('visible');
    bubbleTimer = undefined;
  }, durationMs);
}

/**
 * Keep the bubble pinned just above the topmost solid pixel of the rendered
 * pet. The anchor comes from the same downsampled alpha mask that drives
 * click-through, so it works for the photo puppet (front/head/side-view walk)
 * and the Live2D skins alike. The bubble lives in the pet window, so native
 * window movement carries it along; only the in-canvas pose needs this update.
 */
function positionBubble(): void {
  if (!bubble.classList.contains('visible') || !speechAnchor) return;
  const width = bubble.offsetWidth || 150;
  const height = bubble.offsetHeight || 34;
  const gap = 10;
  const left = Math.min(
    Math.max(width / 2 + 4, speechAnchor.x),
    Math.max(width / 2 + 4, window.innerWidth - width / 2 - 4)
  );
  // `top` is the bubble's bottom edge because CSS translates it upward by 100%.
  const top = Math.max(height + 4, speechAnchor.y - gap);
  bubble.style.left = `${left}px`;
  bubble.style.top = `${top}px`;
}

function updateHud(): void {
  if (!settings?.debug || fatal) return;
  const cursor = lastCursor;
  const fps = lastFrame.fps;
  const hud = [
    `糯米桌宠 · ${getInstalledSkin(settings.skinId, importedSkins).name}`,
    `FPS ${fps} · 更新 ${(lastFrame.deltaSeconds * 1000).toFixed(0)}ms · 蒙版 ${maskSolidCells}/${MASK_WIDTH * MASK_HEIGHT}`,
    cursor
      ? `光标 u=${cursor.u.toFixed(3)} v=${cursor.v.toFixed(3)} · rel ${cursor.relX},${cursor.relY}/${cursor.windowWidth}×${cursor.windowHeight}`
      : '等待全局光标事件…',
    `注视目标 x=${lastGaze.x.toFixed(2)} y=${lastGaze.y.toFixed(2)} · 缩放 ${settings.scale.toFixed(2)}`,
    `蒙版采样 ${MASK_WIDTH}×${MASK_HEIGHT} · ${maskLastError ? `错误：${maskLastError}` : '命中判断正常'}`
  ];
  debugHud.textContent = hud.join('\n');
  hudLastUpdate = performance.now();
}

function applySettings(next: PetSettings): void {
  const skinChanged = settings !== null && settings.skinId !== next.skinId;
  settings = next;
  applyHydrationSettings(next);
  debugHud.classList.toggle('visible', next.debug && !fatal);
  stage?.setScale(next.scale);
  if (next.debug) updateHud();
  if (skinChanged) {
    // Each skin has its own renderer/assets. Reloading the webview is the
    // cleanest way to dispose Cubism or the photo canvas and boot the new skin.
    window.location.reload();
  }
}

function publishMask(canvas: HTMLCanvasElement): void {
  if (!maskContext) return;
  try {
    maskContext.clearRect(0, 0, MASK_WIDTH, MASK_HEIGHT);
    maskContext.drawImage(canvas, 0, 0, MASK_WIDTH, MASK_HEIGHT);
    const pixels = maskContext.getImageData(0, 0, MASK_WIDTH, MASK_HEIGHT).data;
    const mask = new Uint8Array(MASK_WIDTH * MASK_HEIGHT);
    let solid = 0;
    for (let i = 0; i < mask.length; i += 1) {
      const alpha = pixels[i * 4 + 3];
      mask[i] = alpha;
      if (alpha >= 16) solid += 1;
    }
    maskSolidCells = solid;
    maskLastError = '';
    let topRow = MASK_HEIGHT;
    for (let y = 0; y < MASK_HEIGHT && topRow === MASK_HEIGHT; y += 1) {
      for (let x = 0; x < MASK_WIDTH; x += 1) {
        if (mask[y * MASK_WIDTH + x] >= 16) {
          topRow = y;
          break;
        }
      }
    }
    if (topRow < MASK_HEIGHT) {
      let sumX = 0;
      let count = 0;
      const endRow = Math.min(MASK_HEIGHT, topRow + 2);
      for (let y = topRow; y < endRow; y += 1) {
        for (let x = 0; x < MASK_WIDTH; x += 1) {
          if (mask[y * MASK_WIDTH + x] >= 16) {
            sumX += x + 0.5;
            count += 1;
          }
        }
      }
      if (count > 0) {
        speechAnchor = {
          x: (sumX / count / MASK_WIDTH) * window.innerWidth,
          y: (topRow / MASK_HEIGHT) * window.innerHeight
        };
      }
    } else {
      speechAnchor = null;
    }
    positionBubble();
    syncHydrationBubbleHitRect();
    void invoke('update_hit_mask', {
      width: MASK_WIDTH,
      height: MASK_HEIGHT,
      data: Array.from(mask)
    }).catch((error: unknown) => {
      maskLastError = messageOf(error).slice(0, 80);
    });
  } catch (error) {
    maskLastError = messageOf(error).slice(0, 80);
  }
}

function showFatal(error: unknown): void {
  fatal = true;
  const message = messageOf(error);
  console.error('[nuomi] fatal:', message);
  loadingPill.classList.add('hidden');
  bubble.classList.remove('visible');
  debugHud.classList.remove('visible');
  fatalMessage.textContent = message;
  fatalPanel.hidden = false;
  // Keep the error card reachable instead of being click-through.
  void invoke('update_hit_mask', { width: 1, height: 1, data: [255] }).catch(() => {});
  void invoke('report_stage_status', { status: 'error', message }).catch(() => {});
}

let dragChain: Promise<void> = Promise.resolve();
function enqueueDrag(command: string): void {
  dragChain = dragChain.then(async (): Promise<void> => {
    try {
      await invoke(command);
    } catch (error) {
      console.error(`[nuomi] ${command} failed:`, error);
    }
  });
}

let walkChain: Promise<void> = Promise.resolve();
function enqueueWalk(command: string, args?: Record<string, unknown>): void {
  walkChain = walkChain.then(async (): Promise<void> => {
    try {
      await invoke(command, args);
    } catch (error) {
      console.error(`[nuomi] ${command} failed:`, error);
    }
  });
}

let walkStarting = false;
async function beginWalk(): Promise<void> {
  if (!stage?.startWalk || stage.isWalking?.() || walkStarting || fatal) return;
  walkStarting = true;
  try {
    const margins = await invoke<{ left: number; right: number }>('walk_margins');
    if (margins.left + margins.right < 24) {
      showBubble('这里太挤啦，走不动～', 1600);
      return;
    }
    const direction = margins.right > margins.left ? 1 : -1;
    if (stage.startWalk(direction, 5200)) showBubble('去散步啦～', 1600);
  } catch (error) {
    console.error('[nuomi] walk failed:', error);
  } finally {
    walkStarting = false;
  }
}

function petFromMenu(): void {
  if (!stage?.triggerPetting) {
    showBubble(chooseBubble('head'), 1800);
    return;
  }
  if (stage.isWalking?.()) stage.stopWalk?.();
  stage.triggerPetting();
  showBubble(chooseBubble('head'), 1800);
}

function playRandomExtraAction(): void {
  const actions = stage?.getExtraActions?.() ?? [];
  if (actions.length === 0) {
    showBubble('这只伙伴没有额外动作～', 1800);
    return;
  }
  const pick = actions[Math.floor(Math.random() * actions.length)];
  if (stage?.playExtraAction?.(pick.id)) showBubble(pick.label, 1800);
}

interface PointerState {
  id: number;
  startX: number;
  startY: number;
  dragging: boolean;
}

let pointerState: PointerState | null = null;

function registerInteractions(): void {
  window.addEventListener('pointerdown', event => {
    if (event.button !== 0 || fatal) return;
    if (hydrationReminderShowing) {
      dismissHydrationReminder();
      event.preventDefault();
      return;
    }
    if (stage?.isWalking?.()) stage.stopWalk?.();
    pointerState = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false
    };
    try {
      (event.target as Element | null)?.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is best-effort; the native overlay also tracks buttons.
    }
  });

  window.addEventListener('pointermove', event => {
    const pointer = pointerState;
    if (!pointer || pointer.id !== event.pointerId || fatal) return;
    const distance = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
    if (!pointer.dragging && distance >= DRAG_THRESHOLD_PX) {
      pointer.dragging = true;
      stage?.setDragging?.(true);
      showBubble(chooseBubble('drag'), 1800);
      enqueueDrag('begin_drag');
      enqueueDrag('drag_to_cursor');
    } else if (pointer.dragging) {
      enqueueDrag('drag_to_cursor');
    }
  });

  window.addEventListener('pointerup', event => {
    const pointer = pointerState;
    if (!pointer || pointer.id !== event.pointerId) return;
    pointerState = null;
    if (pointer.dragging) {
      stage?.setDragging?.(false);
      enqueueDrag('end_drag');
      showBubble(chooseBubble('drop'), 1900);
      return;
    }
    if (fatal || !stage) return;
    const area = stage.tapAt(event.clientX, event.clientY);
    const kind: BubbleKind = area ?? 'body';
    showBubble(area ? chooseBubble(kind) : '汪！', 1800);
  });

  window.addEventListener('pointercancel', event => {
    if (pointerState?.dragging && pointerState.id === event.pointerId) {
      stage?.setDragging?.(false);
      enqueueDrag('end_drag');
    }
    pointerState = null;
  });

  window.addEventListener('contextmenu', event => {
    event.preventDefault();
    if (!fatal) void invoke('show_context_menu').catch(error => console.error(error));
  });

  window.addEventListener('beforeunload', () => stage?.dispose());
}

async function boot(): Promise<void> {
  registerInteractions();

  await listen<CursorEvent>('pet-cursor', event => {
    lastCursor = event.payload;
    const skin = getInstalledSkin(settings?.skinId, importedSkins);
    lastGaze = computeGaze(
      { u: event.payload.u, v: event.payload.v },
      skin.gaze ?? { anchorU: 0.5, anchorV: 0.36, rangeX: 0.8, rangeY: 0.62 }
    );
    stage?.setGaze(lastGaze.x, lastGaze.y);
    if (settings?.debug && !fatal && performance.now() - hudLastUpdate > 220) {
      updateHud();
    }
  });

  await listen<PetSettings>('pet-settings-changed', event => applySettings(event.payload));
  await listen<string>('pet-command', event => {
    if (event.payload === 'walk') void beginWalk();
    else if (event.payload === 'pet') petFromMenu();
    else if (event.payload === 'extra') playRandomExtraAction();
  });

  try {
    let initialSettings = await invoke<PetSettings>('get_settings');
    const imported = await invoke<{ id: string; name: string; description: string }[]>(
      'list_imported_skins'
    );
    importedSkins = imported.map(info => ({
      ...info,
      status: 'installed',
      kind: 'sprite',
      tag: '已导入',
      imported: true
    }));
    // Recover from a stale selection if an imported pet folder was removed.
    if (
      initialSettings.skinId.startsWith('imported-') &&
      !importedSkins.some(skin => skin.id === initialSettings.skinId)
    ) {
      initialSettings = await invoke<PetSettings>('save_settings', {
        settings: { ...initialSettings, skinId: DEFAULT_SKIN_ID }
      });
    }
    applySettings(initialSettings);
    const skin = getInstalledSkin(initialSettings.skinId, importedSkins);
    if (skin.kind === 'sprite') {
      const spriteStage = new SpritePetStage();
      if (skin.imported) {
        const manifest = await invoke<
          import('./sprite-pet-stage').SpriteManifest
        >('get_imported_skin_manifest', { id: skin.id });
        await spriteStage.initialize(stageHost, manifest);
      } else if (skin.spriteManifest) {
        await spriteStage.initialize(stageHost, skin.spriteManifest);
      } else {
        throw new Error(`动画皮肤 ${skin.id} 缺少 sprite 清单。`);
      }
      stage = spriteStage;
    } else if (skin.kind === 'photo-puppet') {
      if (!skin.puppetManifest) throw new Error(`2.5D 皮肤 ${skin.id} 缺少 puppet 清单。`);
      const puppetStage = new PhotoPuppetStage();
      await puppetStage.initialize(stageHost, skin.puppetManifest);
      stage = puppetStage;
    } else if (skin.kind === 'photo-test') {
      if (!skin.imagePath) throw new Error(`照片测试皮肤 ${skin.id} 缺少图片路径。`);
      const photoStage = new PhotoStage();
      await photoStage.initialize(stageHost, skin.imagePath);
      stage = photoStage;
    } else {
      if (!skin.modelDir || !skin.modelJson) {
        throw new Error(`Live2D 皮肤 ${skin.id} 缺少模型文件。`);
      }
      const petStage = new PetStage();
      await petStage.initialize(stageHost, skin.modelDir, skin.modelJson);
      stage = petStage;
    }
    stage.setScale(initialSettings.scale);
    stage.setGaze(lastGaze.x, lastGaze.y);
    stage.setAfterRender(frame => {
      lastFrame = frame;
      if (frame.walkDx) enqueueWalk('move_pet_by', { dx: frame.walkDx });
      if (frame.walkEnded) {
        enqueueWalk('finish_walk');
        showBubble('散步回来啦～', 1600);
      }
      const now = performance.now();
      const canvas = stage?.getCanvas();
      if (canvas && now - maskLastUpdate >= MASK_INTERVAL_MS) {
        maskLastUpdate = now;
        publishMask(canvas);
      }
      if (settings?.debug && !fatal && now - hudLastUpdate > 220) updateHud();
      if (bubble.classList.contains('visible')) positionBubble();
    });
    loadingPill.classList.add('hidden');
    debugHud.classList.toggle('visible', initialSettings.debug);
    await invoke('report_stage_status', {
      status: 'ready',
      message: `skin=${skin.id}; kind=${skin.kind}; asset=${skin.imported ? `imported:${skin.id}` : skin.spriteManifest ?? skin.puppetManifest ?? skin.imagePath ?? `${skin.modelDir}${skin.modelJson}`}`
    });

    (window as any).__NUOMI_PET__ = {
      getSnapshot: () => ({
        fatal,
        ready: Boolean(stage),
        fps: lastFrame.fps,
        scale: settings?.scale,
        debug: settings?.debug,
        skinId: settings?.skinId,
        skinKind: getInstalledSkin(settings?.skinId, importedSkins).kind,
        maskSolidCells,
        maskLastError,
        cursor: lastCursor,
        gaze: lastGaze,
        bubble: bubble.classList.contains('visible') ? bubble.textContent : null,
        puppet: stage?.getDebugState?.() ?? null,
        extras: stage?.getExtraActions?.() ?? [],
        hydration: {
          enabled: settings ? normalizeHydration(settings.hydration).enabled : null,
          showing: hydrationReminderShowing,
          nextAt: hydrationNextAt
        }
      }),
      canvasDataUrl: () => stage?.getCanvas()?.toDataURL('image/png') ?? null,
      forceBlink: () => stage?.forceBlink?.(),
      triggerReaction: () => stage?.triggerReaction?.(),
      triggerPetting: () => stage?.triggerPetting?.(),
      walk: () => beginWalk(),
      startWalk: (direction: number, durationMs = 5200) =>
        stage?.startWalk?.(direction, durationMs) ?? false,
      stopWalk: () => stage?.stopWalk?.(),
      setDragging: (dragging: boolean) => stage?.setDragging?.(dragging),
      debugSetScale: (scale: number) => stage?.setScale(scale),
      triggerHydrationReminder: () => {
        if (settings) showHydrationReminder(Date.now(), normalizeHydration(settings.hydration));
      },
      dismissHydrationReminder: () => dismissHydrationReminder(),
      getExtraActions: () => stage?.getExtraActions?.() ?? [],
      playExtraAction: (id: string) => stage?.playExtraAction?.(id) ?? false,
      playRandomExtraAction: () => playRandomExtraAction()
    };
  } catch (error) {
    showFatal(error);
  }
}

void boot().catch(showFatal);
