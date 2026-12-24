import { computePhotoMotion } from './pet-core/photo-motion';
import type { PetRenderer } from './pet-renderer';

/**
 * Static-photo fallback renderer for testing with the user's reference JPGs.
 * It draws the alpha cutout on a 2D canvas with a very subtle breathe/bob and
 * exposes the same surface as PetStage. It does not perform Live2D parameter
 * tracking or expressions.
 */
export class PhotoStage implements PetRenderer {
  private static readonly FRAME_INTERVAL_MS = 1000 / 60;
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private image: HTMLImageElement | null = null;
  private running = false;
  private raf = 0;
  private startedAt = 0;
  private lastFrame = 0;
  private lastRender = 0;
  private currentFps = 0;
  private scale = 1;
  private dpr = 1;
  private onAfterRender:
    | ((frame: { fps: number; deltaSeconds: number }) => void)
    | null = null;
  private resizeObserver: ResizeObserver | null = null;

  async initialize(host: HTMLElement, imagePath: string, timeoutMs = 10000): Promise<void> {
    const image = await loadImage(imagePath, timeoutMs);
    this.image = image;

    const canvas = document.createElement('canvas');
    canvas.className = 'pet-canvas photo-pet-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.replaceChildren(canvas);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法创建 2D 绘图上下文');
    this.canvas = canvas;
    this.context = context;
    this.dpr = window.devicePixelRatio || 1;
    this.resizeCanvas();
    this.resizeObserver = new ResizeObserver(() => {
      this.dpr = window.devicePixelRatio || 1;
      this.resizeCanvas();
    });
    this.resizeObserver.observe(canvas);

    this.startedAt = performance.now();
    this.lastFrame = this.startedAt;
    this.lastRender = this.startedAt;
    this.running = true;
    this.raf = requestAnimationFrame(this.frame);
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;
    // clientWidth/Height are CSS pixels; backing store is device pixels.
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * this.dpr));
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const sinceRender = now - this.lastRender;
    if (sinceRender < PhotoStage.FRAME_INTERVAL_MS - 1) return;
    this.lastRender = now;

    const elapsedSeconds = Math.max(0, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.currentFps =
      elapsedSeconds > 0 ? Math.round((this.currentFps * 4 + 1 / elapsedSeconds) / 5) : this.currentFps;

    const canvas = this.canvas;
    const ctx = this.context;
    const image = this.image;
    if (!canvas || !ctx || !image) return;
    const width = canvas.width;
    const height = canvas.height;
    const motion = computePhotoMotion((now - this.startedAt) / 1000);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    // Anchor at the bottom center so scaling keeps the dog's paws planted.
    ctx.translate(width / 2, height);
    ctx.translate(0, motion.offsetY * this.dpr);
    ctx.scale(this.scale * motion.scaleX, this.scale * motion.scaleY);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, -width / 2, -height, width, height);
    ctx.restore();

    this.onAfterRender?.({ fps: this.currentFps, deltaSeconds: elapsedSeconds });
  };

  get fps(): number {
    return this.currentFps;
  }

  setGaze(_x: number, _y: number): void {
    // The static photo test skin intentionally has no eye tracking.
  }

  setScale(scale: number): void {
    this.scale = Math.max(0.5, Math.min(1, scale));
  }

  setAfterRender(callback: (frame: { fps: number; deltaSeconds: number }) => void): void {
    this.onAfterRender = callback;
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  tapAt(clientX: number, clientY: number): 'head' | 'body' | null {
    const canvas = this.canvas;
    const ctx = this.context;
    if (!canvas || !ctx) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const px = Math.floor(((clientX - rect.left) / rect.width) * canvas.width);
    const py = Math.floor(((clientY - rect.top) / rect.height) * canvas.height);
    if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return null;
    const alpha = ctx.getImageData(px, py, 1, 1).data[3];
    return alpha >= 16 ? 'body' : null;
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.canvas?.remove();
    this.canvas = null;
    this.context = null;
    this.image = null;
  }
}

function loadImage(src: string, timeoutMs: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = window.setTimeout(() => {
      image.src = '';
      reject(new Error(`照片素材加载超时：${src}`));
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
        reject(new Error(`照片素材加载失败：${src}`));
      },
      { once: true }
    );
    image.src = src;
  });
}

