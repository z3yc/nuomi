/**
 * Adapted from Live2D CubismWebSamples Demo (commit b7d5a30...).
 * Copyright(c) Live2D Inc. All rights reserved.
 * Licensed under the Live2D Open Software license.
 *
 * Prototype changes: transparent clear colour, no sample sprites or touch
 * handling; canvas creation stays in PetStage.
 */

import { LAppGlManager } from './lappglmanager';
import { LAppLive2DManager } from './lapplive2dmanager';
import { LAppTextureManager } from './lapptexturemanager';
import { LAppView } from './lappview';

export class LAppSubdelegate {
  private _canvas: HTMLCanvasElement;
  private _view = new LAppView();
  private _textureManager = new LAppTextureManager();
  private _frameBuffer: WebGLFramebuffer;
  private _glManager = new LAppGlManager();
  private _live2dManager = new LAppLive2DManager();
  private _resizeObserver: ResizeObserver;
  private _needResize = false;

  public initialize(canvas: HTMLCanvasElement): boolean {
    if (!this._glManager.initialize(canvas)) {
      return false;
    }
    this._canvas = canvas;
    this.resizeCanvas();
    this._textureManager.setGlManager(this._glManager);

    const gl = this._glManager.getGl();
    this._frameBuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this._view.initialize(this);
    this._live2dManager.setOffscreenSize(canvas.width, canvas.height);
    this._live2dManager.initialize(this);

    this._resizeObserver = new ResizeObserver(() => {
      this._needResize = true;
    });
    this._resizeObserver.observe(canvas);
    return true;
  }

  private resizeCanvas(): void {
    const dpr = window.devicePixelRatio || 1;
    this._canvas.width = Math.max(1, Math.round(this._canvas.clientWidth * dpr));
    this._canvas.height = Math.max(1, Math.round(this._canvas.clientHeight * dpr));
    const gl = this._glManager.getGl();
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  }

  public onResize(): void {
    this.resizeCanvas();
    this._view.initialize(this);
    this._live2dManager.setOffscreenSize(this._canvas.width, this._canvas.height);
  }

  public update(): void {
    const gl = this._glManager.getGl();
    if (gl.isContextLost()) return;
    if (this._needResize) {
      this._needResize = false;
      this.onResize();
    }

    // Fully transparent slate: Tauri's window provides the desktop behind it.
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.clearDepth(1.0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this._view.render();
  }

  public release(): void {
    this._resizeObserver?.disconnect();
    this._live2dManager?.release();
    this._view?.release();
    this._textureManager?.release();
    this._glManager?.release();
  }

  public getTextureManager(): LAppTextureManager {
    return this._textureManager;
  }

  public getFrameBuffer(): WebGLFramebuffer {
    return this._frameBuffer;
  }

  public getCanvas(): HTMLCanvasElement {
    return this._canvas;
  }

  public getGlManager(): LAppGlManager {
    return this._glManager;
  }

  public getGl(): WebGLRenderingContext | WebGL2RenderingContext {
    return this._glManager.getGl();
  }

  public getLive2DManager(): LAppLive2DManager {
    return this._live2dManager;
  }

  public getView(): LAppView {
    return this._view;
  }
}

