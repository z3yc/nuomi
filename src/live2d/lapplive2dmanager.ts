/**
 * Adapted from Live2D CubismWebSamples Demo (commit b7d5a30...).
 * Copyright(c) Live2D Inc. All rights reserved.
 * Licensed under the Live2D Open Software license.
 *
 * Prototype changes: loads one model path supplied by the skin manifest,
 * returns which official hit area was tapped, and exposes readiness.
 */

import { CubismMatrix44 } from '@framework/math/cubismmatrix44';
import { ACubismMotion } from '@framework/motion/acubismmotion';
import { CubismWebGLOffscreenManager } from '@framework/rendering/cubismoffscreenmanager';

import * as LAppDefine from './lappdefine';
import { LAppModel } from './lappmodel';
import { LAppSubdelegate } from './lappsubdelegate';

export type TapArea = 'head' | 'body' | null;

export class LAppLive2DManager {
  private _subdelegate: LAppSubdelegate;
  private _models: LAppModel[] = [];
  private _viewMatrix = new CubismMatrix44();

  public initialize(subdelegate: LAppSubdelegate): void {
    this._subdelegate = subdelegate;
  }

  public loadModel(modelDir: string, modelJson: string): void {
    this.releaseAllModel();
    const instance = new LAppModel();
    instance.setSubdelegate(this._subdelegate);
    instance.loadAssets(modelDir, modelJson);
    this._models.push(instance);
  }

  private releaseAllModel(): void {
    for (const model of this._models) {
      model.release();
    }
    this._models.length = 0;
  }

  public setOffscreenSize(width: number, height: number): void {
    for (const model of this._models) {
      model.setRenderTargetSize(width, height);
    }
  }

  public setLook(x: number, y: number): void {
    this._models[0]?.setDragging(x, y);
  }

  public isReady(): boolean {
    return this._models[0]?.isReady() ?? false;
  }

  public hitAreaAt(viewX: number, viewY: number): TapArea {
    const model = this._models[0];
    if (!model) return null;
    if (model.hitTest(LAppDefine.HitAreaNameHead, viewX, viewY)) return 'head';
    if (model.hitTest(LAppDefine.HitAreaNameBody, viewX, viewY)) return 'body';
    return null;
  }

  public onTap(viewX: number, viewY: number): TapArea {
    const model = this._models[0];
    if (!model) return null;
    const area = this.hitAreaAt(viewX, viewY);
    if (area === 'head') {
      model.setRandomExpression();
    } else if (area === 'body') {
      model.startRandomMotion(LAppDefine.MotionGroupTapBody, LAppDefine.PriorityNormal);
    }
    return area;
  }

  public onUpdate(): void {
    const gl = this._subdelegate.getGl();
    CubismWebGLOffscreenManager.getInstance().beginFrameProcess(gl);

    const { width, height } = this._subdelegate.getCanvas();
    const aspectRatio = width / height;
    const displayRatio = height / width;
    const projection = new CubismMatrix44();
    const model = this._models[0];

    if (model?.getModel()) {
      const canvasRatio = model.getModel().getCanvasHeight() / model.getModel().getCanvasWidth();
      if (canvasRatio < displayRatio) {
        model.getModelMatrix().setWidth(2.0);
        projection.scale(1.0, aspectRatio);
      } else {
        model.getModelMatrix().setHeight(2.0);
        projection.scale(displayRatio, 1.0);
      }
      if (this._viewMatrix != null) {
        projection.multiplyByMatrix(this._viewMatrix);
      }
    }

    model?.update();
    model?.draw(projection);

    CubismWebGLOffscreenManager.getInstance().endFrameProcess(gl);
    CubismWebGLOffscreenManager.getInstance().releaseStaleRenderTextures(gl);
  }

  public setViewMatrix(m: CubismMatrix44): void {
    for (let i = 0; i < 16; i++) {
      this._viewMatrix.getArray()[i] = m.getArray()[i];
    }
  }

  public getModel(): LAppModel | undefined {
    return this._models[0];
  }

  public release(): void {
    this.releaseAllModel();
  }

  // Kept for compatibility with the official model callbacks.
  beganMotion = (_self: ACubismMotion): void => {};
  finishedMotion = (_self: ACubismMotion): void => {};
}

