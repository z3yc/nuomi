import { frameAt } from './pet-core/sprite-animation';
import type { PetFrame, PetRenderer, TapArea } from './pet-renderer';

export interface SpriteAnimation {
  sheet: string;
  frames: number;
  frameWidth: number;
  frameHeight: number;
  columns: number;
  /** Optional row inside a shared atlas; XiaoBai uses one sheet per animation. */
  rowOffset?: number;
  durations: number[];
  loop: boolean;
}

interface SpriteRoles {
  idle: string;
  walkRight: string;
  walkLeft?: string;
  pet?: string;
  reaction?: string;
  drag?: string;
  idleVariety?: string;
  /** XiaoBai mirrors one authored left/right pair; Petdex pets ship both. */
  petMirror?: boolean;
}

export interface SpriteManifest {
  version: number;
  canvas: [number, number];
  animations: Record<string, SpriteAnimation>;
  roles?: SpriteRoles;
  /** Additional authored one-shot animations shown in the "换个动作" menu. */
  extras?: SpriteExtraAction[];
}

export interface SpriteExtraAction {
  animation: string;
  label: string;
}

interface LoadedAnimation extends SpriteAnimation {
  image: HTMLImageElement;
  totalMs: number;
}

const XIAOBAI_ROLES: SpriteRoles = {
  idle: 'idle',
  walkRight: 'roam',
  pet: 'click-left',
  reaction: 'double-jump',
  drag: 'drag',
  idleVariety: 'look-around',
  petMirror: true
};

/**
 * Frame-animated dog renderer. XiaoBai is the built-in Apache-2.0 Bichon;
 * Petdex dogs use the same state machine through manifest role mappings.
 *
 * Unlike the photo puppet this is not a single still image being transformed:
 * every action (breathing/blinking idle, natural right-facing walk mirrored for
 * left, paw-raising click-left/right, air-dangle drag, double jump, look-around)
 * is a frame-by-frame animation authored upstream. Motion timing comes from the
 * original per-frame delays.
 */
export class SpritePetStage implements PetRenderer {
  private static readonly FRAME_INTERVAL_MS = 1000 / 60;
  private static readonly WALK_STEP_INTERVAL_MS = 40;
  /** Window px/s at 100% scale; proportional to the pet's displayed size. */
  private static readonly WALK_SPEED_AT_FULL_SCALE = 112;
  private static readonly DISPLAY_MULTIPLIER = 1.15;
  private manifest: SpriteManifest | null = null;
  private animations: Record<string, LoadedAnimation> = {};
  private roles: SpriteRoles = XIAOBAI_ROLES;
  private extras: SpriteExtraAction[] = [];
  private idleVarietyKeys: string[] = [];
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

  async initialize(
    host: HTMLElement,
    manifestOrUrl: string | SpriteManifest,
    timeoutMs = 15000
  ): Promise<void> {
    const isUrl = typeof manifestOrUrl === 'string';
    const manifest = isUrl ? await loadManifest(manifestOrUrl, timeoutMs) : manifestOrUrl;
    const roles = manifest.roles ?? XIAOBAI_ROLES;
    const referenced = [
      roles.idle,
      roles.walkRight,
      roles.walkLeft,
      roles.pet,
      roles.reaction,
      roles.drag,
      roles.idleVariety
    ].filter((key): key is string => Boolean(key));
    if (
      (manifest.version !== 1 && manifest.version !== 2) ||
      !Array.isArray(manifest.canvas) ||
      manifest.canvas.length !== 2 ||
      !manifest.animations ||
      referenced.some(key => {
        const animation = manifest.animations[key];
        return (
          !animation ||
          !Array.isArray(animation.durations) ||
          animation.frames <= 0 ||
          !animation.frameWidth ||
          !animation.frameHeight
        );
      })
    ) {
      throw new Error('逐帧动画清单无效。');
    }
    const baseUrl = isUrl ? new URL(manifestOrUrl, window.location.href) : null;
    const loaded = await Promise.all(
      Object.entries(manifest.animations).map(async ([key, animation]) => {
        const sheetUrl = baseUrl ? new URL(animation.sheet, baseUrl).toString() : animation.sheet;
        const image = await loadImageAsset(sheetUrl, timeoutMs);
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
    this.roles = roles;
    this.extras = (Array.isArray(manifest.extras) ? manifest.extras : []).filter(
      item =>
        item &&
        typeof item.animation === 'string' &&
        typeof item.label === 'string' &&
        Boolean(manifest.animations[item.animation])
    );
    this.idleVarietyKeys = [
      ...(roles.idleVariety && this.animations[roles.idleVariety]
        ? [roles.idleVariety]
        : []),
      ...this.extras
        .map(extra => extra.animation)
        .filter(animation => this.animations[animation] && !this.animations[animation].loop)
    ];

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
    this.currentName = this.roles.idle;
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
    if (now - this.lastRender < SpritePetStage.FRAME_INTERVAL_MS - 1) return;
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
        this.playAnimation(this.roles.idle, { at: now });
        this.scheduleIdleVariety(now);
      } else {
        this.walkAccumulator +=
          this.walkDirection * SpritePetStage.WALK_SPEED_AT_FULL_SCALE * this.scale * deltaSeconds;
      }
    }
    if (!this.walking && this.walkEndPending) {
      this.walkEndPending = false;
      walkEnded = true;
    }

    // One-shot actions return to the authored idle loop after their last frame.
    const current = this.animations[this.currentName];
    if (current && !current.loop && now - this.currentStart >= current.totalMs) {
      this.playAnimation(this.roles.idle, { at: now });
      this.scheduleIdleVariety(now);
    }

    // Quiet idle variety: authored waiting plus any extra one-shot actions.
    if (
      this.currentName === this.roles.idle &&
      !this.walking &&
      !this.dragging &&
      this.idleVarietyKeys.length > 0 &&
      now >= this.nextIdleVarietyAt
    ) {
      const pick =
        this.idleVarietyKeys[Math.floor(Math.random() * this.idleVarietyKeys.length)];
      this.playAnimation(pick, { at: now });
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
      if (now - this.walkLastStepAt >= SpritePetStage.WALK_STEP_INTERVAL_MS) {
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
    const boxWidth = Math.min(width, width * this.scale * SpritePetStage.DISPLAY_MULTIPLIER);
    const boxHeight = (boxWidth * animation.frameHeight) / animation.frameWidth;
    const left = (width - boxWidth) / 2;
    const top = height - boxHeight - height * 0.018;
    const column = frameIndex % animation.columns;
    const row = (animation.rowOffset ?? 0) + Math.floor(frameIndex / animation.columns);
    const sx = column * animation.frameWidth;
    const sy = row * animation.frameHeight;
    ctx.save();
    if (mirror) {
      ctx.translate(left + boxWidth, top);
      ctx.scale(-1, 1);
      ctx.drawImage(
        animation.image,
        sx,
        sy,
        animation.frameWidth,
        animation.frameHeight,
        0,
        0,
        boxWidth,
        boxHeight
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
        boxWidth,
        boxHeight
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
    this.scale = Math.max(0.25, Math.min(1, Number.isFinite(scale) ? scale : 0.3));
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
    const shown = this.animations[this.currentName];
    const boxWidth = Math.min(
      canvas.width,
      canvas.width * this.scale * SpritePetStage.DISPLAY_MULTIPLIER
    );
    const boxHeight = shown ? (boxWidth * shown.frameHeight) / shown.frameWidth : boxWidth;
    const top = canvas.height - boxHeight - canvas.height * 0.018;
    const isHead = (py - top) / boxHeight < 0.55;
    if (isHead) {
      if (this.roles.pet) {
        this.playAnimation(this.roles.pet, {
          mirror: this.roles.petMirror === true && px > canvas.width / 2
        });
      }
      return 'head';
    }
    this.triggerReaction();
    return 'body';
  }

  /** Menu/shortcut "摸摸头": turn toward the cursor and offer a paw. */
  triggerPetting(): void {
    if (!this.roles.pet || !this.animations[this.roles.pet]) return;
    if (this.walking) this.stopWalk();
    this.dragging = false;
    this.playAnimation(this.roles.pet, {
      mirror: this.roles.petMirror === true && this.targetGaze.x > 0.12
    });
  }

  /** Click on body / double-click-friendly reaction: the authored little jump. */
  triggerReaction(): void {
    if (!this.roles.reaction || !this.animations[this.roles.reaction]) return;
    this.dragging = false;
    this.playAnimation(this.roles.reaction);
  }

  /** Labels of the original extra one-shot states available for this skin. */
  getExtraActions(): { id: string; label: string }[] {
    return this.extras.map(extra => ({ id: extra.animation, label: extra.label }));
  }

  /**
   * Plays an authored extra state such as failed/running/review (or sleep when
   * a pack provides it). One-shot extras return to idle automatically.
   */
  playExtraAction(id: string): boolean {
    const extra = this.extras.find(item => item.animation === id);
    if (!extra || !this.animations[id] || this.dragging) return false;
    if (this.walking) this.stopWalk();
    this.playAnimation(id);
    this.nextIdleVarietyAt = performance.now() + 15000;
    return true;
  }

  startWalk(direction: number, durationMs = 5200): boolean {
    if (this.walking || !this.animations[this.roles.walkRight]) return false;
    const now = performance.now();
    this.walking = true;
    this.walkDirection = direction < 0 ? -1 : 1;
    this.walkEndAt = now + Math.max(500, durationMs);
    this.walkAccumulator = 0;
    this.walkLastStepAt = now;
    this.walkEndPending = false;
    this.dragging = false;
    // XiaoBai ships one right-facing walk (mirrored left); Petdex packs have
    // separate authored run-right and run-left rows.
    const leftRole = this.roles.walkLeft ?? this.roles.walkRight;
    const role = this.walkDirection < 0 ? leftRole : this.roles.walkRight;
    this.playAnimation(role, {
      mirror: this.walkDirection < 0 && !this.roles.walkLeft,
      at: now
    });
    return true;
  }

  stopWalk(): void {
    if (!this.walking) return;
    this.walking = false;
    this.walkEndPending = true;
    this.playAnimation(this.roles.idle);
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
      if (this.roles.drag && this.animations[this.roles.drag]) {
        this.playAnimation(this.roles.drag);
      }
    } else if (!this.walking) {
      this.playAnimation(this.roles.idle);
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
      spriteScale: this.scale,
      extraActions: this.extras.map(extra => extra.label)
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
