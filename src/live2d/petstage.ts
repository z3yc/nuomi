/**
 * Thin orchestration around the official Cubism sample classes. Original
 * sample code copyright Live2D Inc.; see THIRD_PARTY_NOTICES.md.
 */

import { CubismFramework, LogLevel, Option } from '@framework/live2dcubismframework';

import * as LAppDefine from './lappdefine';
import { LAppPal } from './lapppal';
import { LAppSubdelegate } from './lappsubdelegate';

export interface StageFrame {
  fps: number;
  deltaSeconds: number;
}

export class PetStage {
  /** The pet is a small always-on overlay; 60 fps is smooth and saves GPU. */
  private static readonly FRAME_INTERVAL_MS = 1000 / 60;
  private _subdelegate: LAppSubdelegate | null = null;
  private _running = false;
  private _raf = 0;
  private _lastFrame = 0;
  private _fps = 0;
  private _gazeX = 0;
  private _gazeY = 0;
  private _lastRender = 0;
  private _onAfterRender: ((frame: StageFrame) => void) | null = null;

  public async initialize(
    host: HTMLElement,
    modelDir: string,
    modelJson: string,
    timeoutMs = 20000
  ): Promise<void> {
    const option = new Option();
    option.logFunction = (message: string) => console.warn(message);
    option.loggingLevel = LogLevel.LogLevel_Error;
    CubismFramework.startUp(option);
    CubismFramework.initialize();
    LAppPal.updateTime();

    const canvas = document.createElement('canvas');
    canvas.className = 'pet-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.replaceChildren(canvas);

    const subdelegate = new LAppSubdelegate();
    if (!subdelegate.initialize(canvas)) {
      throw new Error('WebGL2 初始化失败，当前环境可能不支持或已禁用硬件加速。');
    }
    this._subdelegate = subdelegate;
    subdelegate.getLive2DManager().loadModel(modelDir, modelJson);

    const started = performance.now();
    while (!subdelegate.getLive2DManager().isReady()) {
      if (performance.now() - started > timeoutMs) {
        throw new Error(`模型加载超时：${modelDir}${modelJson}`);
      }
      await new Promise<void>(resolve => setTimeout(resolve, 80));
    }

    LAppPal.updateTime();
    this._lastFrame = performance.now();
    this._lastRender = this._lastFrame;
    this._running = true;
    this._raf = requestAnimationFrame(this.frame);
  }

  public setAfterRender(callback: (frame: StageFrame) => void): void {
    this._onAfterRender = callback;
  }

  public setGaze(x: number, y: number): void {
    this._gazeX = x;
    this._gazeY = y;
  }

  public setScale(scale: number): void {
    this._subdelegate?.getView().setScale(scale);
  }

  public getCanvas(): HTMLCanvasElement | null {
    return this._subdelegate?.getCanvas() ?? null;
  }

  public hitAreaAt(clientX: number, clientY: number, dpr = window.devicePixelRatio || 1): 'head' | 'body' | null {
    const sub = this._subdelegate;
    if (!sub) return null;
    const view = sub.getView();
    return sub
      .getLive2DManager()
      .hitAreaAt(view.transformViewX(clientX * dpr), view.transformViewY(clientY * dpr));
  }

  public tapAt(clientX: number, clientY: number, dpr = window.devicePixelRatio || 1): 'head' | 'body' | null {
    const sub = this._subdelegate;
    if (!sub) return null;
    const view = sub.getView();
    return sub
      .getLive2DManager()
      .onTap(view.transformViewX(clientX * dpr), view.transformViewY(clientY * dpr));
  }

  public get fps(): number {
    return this._fps;
  }

  private frame = (now: number): void => {
    if (!this._running || !this._subdelegate) return;
    this._raf = requestAnimationFrame(this.frame);
    const sinceRender = now - this._lastRender;
    if (sinceRender < PetStage.FRAME_INTERVAL_MS - 1.0) return;
    this._lastRender = now;
    const elapsed = Math.max(0, (now - this._lastFrame) / 1000);
    this._lastFrame = now;
    this._fps = elapsed > 0 ? Math.round((this._fps * 4 + 1 / elapsed) / 5) : this._fps;
    LAppPal.updateTime();
    this._subdelegate.getLive2DManager().setLook(this._gazeX, this._gazeY);
    this._subdelegate.update();
    this._onAfterRender?.({ fps: this._fps, deltaSeconds: elapsed });
  };

  public dispose(): void {
    this._running = false;
    cancelAnimationFrame(this._raf);
    this._subdelegate?.release();
    this._subdelegate = null;
    CubismFramework.dispose();
  }
}
