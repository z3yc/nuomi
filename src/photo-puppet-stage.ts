import {
  computeBlinkOpenness,
  computePuppetPose,
  smoothGaze,
  type GazeVector
} from './pet-core/puppet-motion';
import type { PetRenderer } from './pet-renderer';

interface PuppetEyeManifest {
  image: string;
  left: number;
  top: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  bottomY: number;
}

interface PuppetManifest {
  version: number;
  canvas: [number, number];
  base: string;
  head: { image: string; pivotX: number; pivotY: number };
  eyes: PuppetEyeManifest[];
}

interface LoadedEye extends PuppetEyeManifest {
  element: HTMLImageElement;
}

/**
 * 2.5D photo-puppet renderer for the primary dog.
 *
 * It is a layered cutout puppet: body/scarf base, a head/ears layer with its own
 * neck pivot, and two eye patches that narrow for blinks and shift with gaze.
 * Breathing/sway/hop are affine canvas transforms. No Live2D runtime or .moc3
 * is involved, so the UI and docs label it as a photo puppet, not Live2D.
 */
export class PhotoPuppetStage implements PetRenderer {
  private static readonly FRAME_INTERVAL_MS = 1000 / 60;
  private static readonly BLINK_DURATION_MS = 180;
  private static readonly REACTION_DURATION_MS = 680;
  private manifest: PuppetManifest | null = null;
  private baseImage: HTMLImageElement | null = null;
  private headImage: HTMLImageElement | null = null;
  private eyes: LoadedEye[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private headCanvas: HTMLCanvasElement | null = null;
  private headContext: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private running = false;
  private raf = 0;
  private startedAt = 0;
  private lastFrame = 0;
  private lastRender = 0;
  private currentFps = 0;
  private scale = 1;
  private dpr = 1;
  private targetGaze: GazeVector = { x: 0, y: 0 };
  private currentGaze: GazeVector = { x: 0, y: 0 };
  private nextBlinkAt = 0;
  private blinkStart: number | null = null;
  private reactionStart: number | null = null;
  private blinkOpenness = 1;
  private reactionProgress: number | null = null;
  private onAfterRender:
    | ((frame: { fps: number; deltaSeconds: number }) => void)
    | null = null;

  async initialize(host: HTMLElement, manifestUrl: string, timeoutMs = 15000): Promise<void> {
    const manifest = await loadManifest(manifestUrl, timeoutMs);
    if (
      manifest.version !== 1 ||
      !Array.isArray(manifest.canvas) ||
      manifest.canvas[0] <= 0 ||
      manifest.canvas[1] <= 0 ||
      !manifest.head ||
      !Array.isArray(manifest.eyes) ||
      manifest.eyes.length !== 2
    ) {
      throw new Error(`2.5D 木偶清单格式无效：${manifestUrl}`);
    }
    const baseUrl = new URL(manifestUrl, window.location.href);
    const assetUrl = (name: string): string => new URL(name, baseUrl).toString();
    const [baseImage, headImage, ...eyeImages] = await Promise.all([
      loadImageAsset(assetUrl(manifest.base), timeoutMs),
      loadImageAsset(assetUrl(manifest.head.image), timeoutMs),
      ...manifest.eyes.map(eye => loadImageAsset(assetUrl(eye.image), timeoutMs))
    ]);
    this.manifest = manifest;
    this.baseImage = baseImage;
    this.headImage = headImage;
    this.eyes = manifest.eyes.map((eye, index) => ({ ...eye, element: eyeImages[index] }));

    const canvas = document.createElement('canvas');
    canvas.className = 'pet-canvas puppet-pet-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.replaceChildren(canvas);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法创建 2D 绘图上下文');
    const headCanvas = document.createElement('canvas');
    headCanvas.width = manifest.canvas[0];
    headCanvas.height = manifest.canvas[1];
    const headContext = headCanvas.getContext('2d');
    if (!headContext) throw new Error('无法创建 2.5D 头部离屏画布');
    this.canvas = canvas;
    this.context = context;
    this.headCanvas = headCanvas;
    this.headContext = headContext;
    this.dpr = window.devicePixelRatio || 1;
    this.resizeCanvas();
    this.resizeObserver = new ResizeObserver(() => {
      this.dpr = window.devicePixelRatio || 1;
      this.resizeCanvas();
    });
    this.resizeObserver.observe(canvas);

    const now = performance.now();
    this.startedAt = now;
    this.lastFrame = now;
    this.lastRender = now;
    this.nextBlinkAt = now + 1900 + Math.random() * 1600;
    this.running = true;
    this.raf = requestAnimationFrame(this.frame);
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * this.dpr));
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.lastRender < PhotoPuppetStage.FRAME_INTERVAL_MS - 1) return;
    this.lastRender = now;

    const deltaSeconds = Math.max(0, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.currentFps =
      deltaSeconds > 0
        ? Math.round((this.currentFps * 4 + 1 / deltaSeconds) / 5)
        : this.currentFps;

    this.currentGaze = smoothGaze(this.currentGaze, this.targetGaze, deltaSeconds, 9);

    // ---- automatic blink scheduling ------------------------------------
    if (this.blinkStart === null && now >= this.nextBlinkAt) {
      this.blinkStart = now;
    }
    if (this.blinkStart !== null) {
      const elapsed = now - this.blinkStart;
      this.blinkOpenness = computeBlinkOpenness(elapsed, PhotoPuppetStage.BLINK_DURATION_MS);
      if (elapsed >= PhotoPuppetStage.BLINK_DURATION_MS) {
        this.blinkStart = null;
        this.blinkOpenness = 1;
        this.nextBlinkAt = now + 2600 + Math.random() * 2700;
      }
    } else {
      this.blinkOpenness = 1;
    }

    // ---- click reaction progress --------------------------------------
    if (this.reactionStart !== null) {
      const progress = (now - this.reactionStart) / PhotoPuppetStage.REACTION_DURATION_MS;
      if (progress >= 1) {
        this.reactionStart = null;
        this.reactionProgress = null;
      } else {
        this.reactionProgress = progress;
      }
    }

    const pose = computePuppetPose(
      (now - this.startedAt) / 1000,
      this.currentGaze,
      this.reactionProgress
    );
    this.renderPuppet(pose, this.blinkOpenness);
    this.onAfterRender?.({ fps: this.currentFps, deltaSeconds });
  };

  private renderPuppet(
    pose: ReturnType<typeof computePuppetPose>,
    blinkOpenness: number
  ): void {
    const ctx = this.context;
    const headCtx = this.headContext;
    const manifest = this.manifest;
    if (!ctx || !headCtx || !manifest || !this.baseImage || !this.headImage || !this.canvas) return;
    const [pw, ph] = manifest.canvas;

    // Compose the head/eyes at puppet-canvas resolution.
    headCtx.setTransform(1, 0, 0, 1, 0, 0);
    headCtx.clearRect(0, 0, pw, ph);
    headCtx.drawImage(this.headImage, 0, 0, pw, ph);
    for (const eye of this.eyes) {
      if (blinkOpenness > 0.04) {
        const eyeOpen = Math.max(0.04, blinkOpenness);
        const lidDrop = (1 - blinkOpenness) * 2.5;
        headCtx.save();
        // Narrow the eye patch vertically toward its bottom lid for a blink.
        headCtx.translate(eye.centerX + pose.eyeOffsetX, eye.bottomY + pose.eyeOffsetY + lidDrop);
        headCtx.scale(1, eyeOpen);
        headCtx.translate(-eye.centerX, -eye.bottomY);
        headCtx.drawImage(eye.element, eye.left, eye.top, eye.width, eye.height);
        headCtx.restore();
      }

      // A very light closed-lid crease makes a fully closed eye read clearly.
      if (blinkOpenness < 0.3) {
        const creaseAlpha = (1 - blinkOpenness / 0.3) * 0.72;
        headCtx.save();
        headCtx.strokeStyle = `rgba(92, 69, 72, ${creaseAlpha.toFixed(3)})`;
        headCtx.lineWidth = 2.6;
        headCtx.lineCap = 'round';
        headCtx.beginPath();
        headCtx.moveTo(eye.centerX - 24 + pose.eyeOffsetX, eye.centerY + 14 + pose.eyeOffsetY);
        headCtx.quadraticCurveTo(
          eye.centerX + pose.eyeOffsetX,
          eye.centerY + 26 + pose.eyeOffsetY,
          eye.centerX + 24 + pose.eyeOffsetX,
          eye.centerY + 14 + pose.eyeOffsetY
        );
        headCtx.stroke();
        headCtx.restore();
      }
    }

    // Body/scarf layer + subtle whole-body breathe/sway/hop.
    const width = this.canvas.width;
    const height = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(width / pw, 0, 0, height / ph, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.translate(pw / 2, ph);
    ctx.translate(0, pose.hopY);
    ctx.rotate((pose.swayAngleDeg * Math.PI) / 180);
    ctx.scale(this.scale * pose.breathScaleX, this.scale * pose.breathScaleY);
    ctx.translate(-pw / 2, -ph);
    ctx.drawImage(this.baseImage, 0, 0, pw, ph);

    // Head layer rotates/translates around the neck pivot separately.
    ctx.save();
    ctx.translate(
      manifest.head.pivotX + pose.headOffsetX,
      manifest.head.pivotY + pose.headOffsetY
    );
    ctx.rotate((pose.headAngleDeg * Math.PI) / 180);
    ctx.translate(-manifest.head.pivotX, -manifest.head.pivotY);
    ctx.drawImage(this.headCanvas!, 0, 0, pw, ph);
    ctx.restore();
    ctx.restore();
  }

  get fps(): number {
    return this.currentFps;
  }

  setGaze(x: number, y: number): void {
    this.targetGaze = {
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0
    };
  }

  setScale(scale: number): void {
    this.scale = Math.max(0.25, Math.min(1, scale));
  }

  setAfterRender(callback: (frame: { fps: number; deltaSeconds: number }) => void): void {
    this.onAfterRender = callback;
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  /** Used by the pet bubble/click path; also starts the little hop/wiggle. */
  tapAt(clientX: number, clientY: number): 'head' | 'body' | null {
    const canvas = this.canvas;
    const ctx = this.context;
    if (!canvas || !ctx) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const px = Math.floor(((clientX - rect.left) / rect.width) * canvas.width);
    const py = Math.floor(((clientY - rect.top) / rect.height) * canvas.height);
    if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return null;
    if (ctx.getImageData(px, py, 1, 1).data[3] < 16) return null;
    this.triggerReaction();
    return 'body';
  }

  /** Debug/test hook: start a blink immediately. */
  forceBlink(): void {
    this.blinkStart = performance.now();
    this.nextBlinkAt = Number.POSITIVE_INFINITY;
  }

  /** Starts the click reaction (hop + head wiggle) programmatically. */
  triggerReaction(): void {
    this.reactionStart = performance.now();
  }

  getDebugState(): Record<string, unknown> {
    return {
      gaze: { ...this.currentGaze },
      targetGaze: { ...this.targetGaze },
      blinkOpenness: Number(this.blinkOpenness.toFixed(3)),
      blinking: this.blinkStart !== null,
      reactionProgress:
        this.reactionProgress === null ? null : Number(this.reactionProgress.toFixed(3)),
      puppetScale: this.scale
    };
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.canvas?.remove();
    this.canvas = null;
    this.context = null;
    this.headCanvas = null;
    this.headContext = null;
    this.baseImage = null;
    this.headImage = null;
    this.eyes = [];
  }
}

async function loadManifest(url: string, timeoutMs: number): Promise<PuppetManifest> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`2.5D 木偶清单加载失败 (${response.status})：${url}`);
    return (await response.json()) as PuppetManifest;
  } finally {
    window.clearTimeout(timer);
  }
}

function loadImageAsset(src: string, timeoutMs: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = window.setTimeout(() => {
      image.src = '';
      reject(new Error(`木偶图层加载超时：${src}`));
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
        reject(new Error(`木偶图层加载失败：${src}`));
      },
      { once: true }
    );
    image.src = src;
  });
}
