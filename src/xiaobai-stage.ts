import { frameAt } from './pet-core/sprite-animation';
import type { PetFrame, PetRenderer, TapArea } from './pet-renderer';

interface SpriteAnimation {
  sheet: string;
  frames: number;
  frameWidth: number;
  frameHeight: number;
  columns: number;
  durations: number[];
  loop: boolean;
}

interface SpriteManifest {
  version: number;
  canvas: [number, number];
  animations: Record<string, SpriteAnimation>;
}

interface LoadedAnimation extends SpriteAnimation {
  image: HTMLImageElement;
  totalMs: number;
}

const REQUIRED_ANIMATIONS = [
  'idle',
  'roam',
  'click-left',
  'drag',
  'double-jump',
  'look-around'
] as const;

/**
 * Frame-animated Bichon renderer using XiaoBai's Apache-2.0 animations.
 *
 * Unlike the photo puppet this is not a single still image being transformed:
 * every action (breathing/blinking idle, natural right-facing walk mirrored for
 * left, paw-raising click-left/right, air-dangle drag, double jump, look-around)
 * is a frame-by-frame animation authored upstream. Motion timing comes from the
 * original per-frame delays.
 */
export class XiaoBaiStage implements PetRenderer {
  private static readonly FRAME_INTERVAL_MS = 1000 / 60;
  private static readonly WALK_STEP_INTERVAL_MS = 40;
  /** Window px/s at 100% scale; proportional to the pet's displayed size. */
  private static readonly WALK_SPEED_AT_FULL_SCALE = 112;
  private static readonly DISPLAY_MULTIPLIER = 1.15;
  private manifest: SpriteManifest | null = null;
  private animations: Record<string, LoadedAnimation> = {};
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private observer: ResizeObserver | null = null;
  private running = false;
  private raf = 0;
  private lastFrame = 0;
  private lastRender = 0;
  private currentFps = 0;
  private scale = 1;
  private dpr = 1;
  private targetGaze = { x: 0, y: 0 };
  private currentName = 'idle';
  private currentStart = 0;
  private currentFrame = 0;
  private currentMirror = false;
  private nextIdleVarietyAt = 0;
  private walking = false;
  private walkDirection = 1;
  private walkEndAt = 0;
  private walkAccumulator = 0;
  private walkLastStepAt = 0;
  private walkEndPending = false;
  private dragging = false;
  private onAfterRender: ((frame: PetFrame) => void) | null = null;

  async initialize(host: HTMLElement, manifestUrl: string, timeoutMs = 15000): Promise<void> {
    const manifest = await loadManifest(manifestUrl, timeoutMs);
    if (
      manifest.version !== 1 ||
      !Array.isArray(manifest.canvas) ||
      manifest.canvas.length !== 2 ||
      !manifest.animations ||
      REQUIRED_ANIMATIONS.some(
        key =>
          !manifest.animations[key] ||
          !Array.isArray(manifest.animations[key].durations) ||
          manifest.animations[key].frames <= 0
      )
    ) {
      throw new Error(`小白动画清单格式无效：${manifestUrl}`);
    }
    const baseUrl = new URL(manifestUrl, window.location.href);
    const loaded = await Promise.all(
      Object.entries(manifest.animations).map(async ([key, animation]) => {
        const image = await loadImageAsset(new URL(animation.sheet, baseUrl).toString(), timeoutMs);
        return [
          key,
          {
            ...animation,
            image,
            totalMs: animation.durations.reduce(
              (sum, duration) => sum + (Number.isFinite(duration) && duration > 0 ? duration : 0),
              0
            )
          }
        ] as const;
      })
    );
    this.manifest = manifest;
    this.animations = Object.fromEntries(loaded);

    const canvas = document.createElement('canvas');
    canvas.className = 'pet-canvas xiaobai-pet-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.replaceChildren(canvas);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法创建小白 2D 画布');
    this.canvas = canvas;
    this.context = context;
    this.dpr = window.devicePixelRatio || 1;
    this.resizeCanvas();
    this.observer = new ResizeObserver(() => {
      this.dpr = window.devicePixelRatio || 1;
      this.resizeCanvas();
    });
    this.observer.observe(canvas);

    const now = performance.now();
    this.lastFrame = now;
    this.lastRender = now;
    this.currentName = 'idle';
    this.currentStart = now;
    this.currentFrame = 0;
    this.currentMirror = false;
    this.nextIdleVarietyAt = now + 8500 + Math.random() * 5500;
    this.running = true;
    this.raf = requestAnimationFrame(this.frame);
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * this.dpr));
  }

  private playAnimation(name: string, options: { mirror?: boolean; at?: number } = {}): void {
    if (!this.animations[name]) return;
    this.currentName = name;
    this.currentStart = options.at ?? performance.now();
    this.currentFrame = 0;
    this.currentMirror = options.mirror ?? false;
  }

  private scheduleIdleVariety(now: number): void {
    this.nextIdleVarietyAt = now + 9000 + Math.random() * 6500;
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.lastRender < XiaoBaiStage.FRAME_INTERVAL_MS - 1) return;
    this.lastRender = now;
    const deltaSeconds = Math.max(0, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.currentFps =
      deltaSeconds > 0
        ? Math.round((this.currentFps * 4 + 1 / deltaSeconds) / 5)
        : this.currentFps;

    let walkEnded = false;
    if (this.walking) {
      if (now >= this.walkEndAt) {
        this.walking = false;
        walkEnded = true;
        this.playAnimation('idle', { at: now });
        this.scheduleIdleVariety(now);
      } else {
        this.walkAccumulator +=
          this.walkDirection * XiaoBaiStage.WALK_SPEED_AT_FULL_SCALE * this.scale * deltaSeconds;
      }
    }
    if (!this.walking && this.walkEndPending) {
      this.walkEndPending = false;
      walkEnded = true;
    }

    // One-shot actions return to the authored idle loop after their last frame.
    const current = this.animations[this.currentName];
    if (current && !current.loop && now - this.currentStart >= current.totalMs) {
      this.playAnimation('idle', { at: now });
      this.scheduleIdleVariety(now);
    }

    // Quiet idle variety: look around, stretch, then settle back into idle.
    if (
      this.currentName === 'idle' &&
      !this.walking &&
      !this.dragging &&
      now >= this.nextIdleVarietyAt
    ) {
      this.playAnimation('look-around', { at: now });
      this.nextIdleVarietyAt = now + 15000;
    }

    const animation = this.animations[this.currentName];
    if (animation) {
      this.currentFrame = frameAt(
        now - this.currentStart,
        animation.durations,
        animation.loop
      );
      this.renderFrame(animation, this.currentFrame, this.currentMirror);
    }

    const outFrame: PetFrame = { fps: this.currentFps, deltaSeconds };
    if (this.walking) {
      if (now - this.walkLastStepAt >= XiaoBaiStage.WALK_STEP_INTERVAL_MS) {
        outFrame.walkDx = this.walkAccumulator;
        this.walkAccumulator = 0;
        this.walkLastStepAt = now;
      }
    } else if (walkEnded) {
      if (this.walkAccumulator !== 0) {
        outFrame.walkDx = this.walkAccumulator;
        this.walkAccumulator = 0;
      }
      outFrame.walkEnded = true;
    }
    this.onAfterRender?.(outFrame);
  };

  private renderFrame(animation: LoadedAnimation, frameIndex: number, mirror: boolean): void {
    const ctx = this.context;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;
    const width = canvas.width;
    const height = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const box = Math.min(width, width * this.scale * XiaoBaiStage.DISPLAY_MULTIPLIER);
    const left = (width - box) / 2;
    const top = height - box - height * 0.018;
    const column = frameIndex % animation.columns;
    const row = Math.floor(frameIndex / animation.columns);
    const sx = column * animation.frameWidth;
    const sy = row * animation.frameHeight;
    ctx.save();
    if (mirror) {
      ctx.translate(left + box, top);
      ctx.scale(-1, 1);
      ctx.drawImage(
        animation.image,
        sx,
        sy,
        animation.frameWidth,
        animation.frameHeight,
        0,
        0,
        box,
        box
      );
    } else {
      ctx.drawImage(
        animation.image,
        sx,
        sy,
        animation.frameWidth,
        animation.frameHeight,
        left,
        top,
        box,
        box
      );
    }
    ctx.restore();
  }

  get fps(): number {
    return this.currentFps;
  }

  setGaze(x: number, y: number): void {
    this.targetGaze = {
      x: Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0,
      y: Number.isFinite(y) ? Math.max(-1, Math.min(1, y)) : 0
    };
  }

  setScale(scale: number): void {
    this.scale = Math.max(0.25, Math.min(1, Number.isFinite(scale) ? scale : 0.6));
  }

  setAfterRender(callback: (frame: PetFrame) => void): void {
    this.onAfterRender = callback;
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  tapAt(clientX: number, clientY: number): TapArea {
    const canvas = this.canvas;
    const ctx = this.context;
    if (!canvas || !ctx) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const px = Math.floor(((clientX - rect.left) / rect.width) * canvas.width);
    const py = Math.floor(((clientY - rect.top) / rect.height) * canvas.height);
    if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return null;
    if (ctx.getImageData(px, py, 1, 1).data[3] < 16) return null;
    if (this.walking) this.stopWalk();
    this.dragging = false;
    const box = Math.min(canvas.width, canvas.width * this.scale * XiaoBaiStage.DISPLAY_MULTIPLIER);
    const top = canvas.height - box - canvas.height * 0.018;
    const isHead = (py - top) / box < 0.55;
    if (isHead) {
      // click-left is the authored "turn head / extend a paw" response; mirror
      // it toward the side that was clicked (click-right is its mirror upstream).
      this.playAnimation('click-left', { mirror: px > canvas.width / 2 });
      return 'head';
    }
    this.triggerReaction();
    return 'body';
  }

  /** Menu/shortcut "摸摸头": turn toward the cursor and offer a paw. */
  triggerPetting(): void {
    if (!this.animations['click-left']) return;
    if (this.walking) this.stopWalk();
    this.dragging = false;
    this.playAnimation('click-left', { mirror: this.targetGaze.x > 0.12 });
  }

  /** Click on body / double-click-friendly reaction: the authored little jump. */
  triggerReaction(): void {
    if (!this.animations['double-jump']) return;
    this.dragging = false;
    this.playAnimation('double-jump');
  }

  startWalk(direction: number, durationMs = 5200): boolean {
    if (this.walking || !this.animations.roam) return false;
    const now = performance.now();
    this.walking = true;
    this.walkDirection = direction < 0 ? -1 : 1;
    this.walkEndAt = now + Math.max(500, durationMs);
    this.walkAccumulator = 0;
    this.walkLastStepAt = now;
    this.walkEndPending = false;
    this.dragging = false;
    // roam faces right; mirror for left with the host window movement.
    this.playAnimation('roam', { mirror: this.walkDirection < 0, at: now });
    return true;
  }

  stopWalk(): void {
    if (!this.walking) return;
    this.walking = false;
    this.walkEndPending = true;
    this.playAnimation('idle');
    this.scheduleIdleVariety(performance.now());
  }

  isWalking(): boolean {
    return this.walking;
  }

  /** Main calls this when the drag threshold is crossed and when drag ends. */
  setDragging(dragging: boolean): void {
    if (dragging === this.dragging) return;
    this.dragging = dragging;
    if (dragging) {
      if (this.walking) {
        this.walking = false;
        this.walkEndPending = true;
      }
      if (this.animations.drag) this.playAnimation('drag');
    } else if (!this.walking) {
      this.playAnimation('idle');
      this.scheduleIdleVariety(performance.now());
    }
  }

  getDebugState(): Record<string, unknown> {
    const animation = this.animations[this.currentName];
    return {
      animation: this.currentName,
      frame: this.currentFrame,
      frameCount: animation?.frames ?? 0,
      mirrored: this.currentMirror,
      looping: animation?.loop ?? false,
      walking: this.walking,
      walkDirection: this.walkDirection,
      dragging: this.dragging,
      spriteScale: this.scale
    };
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.observer?.disconnect();
    this.observer = null;
    this.canvas?.remove();
    this.canvas = null;
    this.context = null;
    this.animations = {};
    this.walking = false;
    this.dragging = false;
    this.onAfterRender = null;
  }
}

async function loadManifest(url: string, timeoutMs: number): Promise<SpriteManifest> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`小白动画清单加载失败 (${response.status})：${url}`);
    return (await response.json()) as SpriteManifest;
  } finally {
    window.clearTimeout(timer);
  }
}

function loadImageAsset(src: string, timeoutMs: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = window.setTimeout(() => {
      image.src = '';
      reject(new Error(`小白动画图集加载超时：${src}`));
    }, timeoutMs);
    image.addEventListener(
      'load',
      () => {
        window.clearTimeout(timer);
        resolve(image);
      },
      { once: true }
    );
    image.addEventListener(
      'error',
      () => {
        window.clearTimeout(timer);
        reject(new Error(`小白动画图集加载失败：${src}`));
      },
      { once: true }
    );
    image.src = src;
  });
}

